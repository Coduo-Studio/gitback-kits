import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "..");
const mapRow = /^\|\s*([A-Z]+-\d{2})\s*\|/;
const leadingId = /^([A-Z]+-\d{2})(?=\s|$)/;
const testName = /(?:\b(?:it|test|journey|serverProvedOnStaging)|@Test)(?:\.(?:only|skip|todo|each\([^)]*\)|skipIf\([^)]*\)|if\([^)]*\)))?\(\s*(['"`])(.*?)\1/g;
const testFile = /\.test\.(?:ts|tsx|mjs)$|^apps\/example-swift\/(?:Core|Snapshot)Tests\/.*\.swift$|^apps\/example-web\/browser-tests\/.*\.spec\.ts$/;
const testProof = /test: `([^`]+)` › `([^`]+)`/g;
const planned = /^planned:/;
const self = "scripts/feature-map.test.mjs";

export function readRows(map) {
  return map.split("\n").flatMap((line) => {
    const id = mapRow.exec(line)?.[1];
    if (!id) return [];
    const proofCell = line.split("|").map((cell) => cell.trim())[3] ?? "";
    const proofs = [...proofCell.matchAll(testProof)].map(([, file, name]) => ({ file, name }));
    return [{ id, planned: planned.test(proofCell), proofs }];
  });
}

export function rowsWithTextAfterLastPipe(map) {
  return map
    .split("\n")
    .filter((line) => mapRow.test(line) && !line.trimEnd().endsWith("|"))
    .map((line) => mapRow.exec(line)[1]);
}

export function testNamesIn(source) {
  return [...source.matchAll(testName)].map(([, , name]) => name);
}

export function coverageGaps(rows, testsByFile) {
  const names = [...testsByFile.values()].flat();
  const ids = rows.map((row) => row.id);
  return [
    ...rows
      .filter((row) => !row.planned && !names.some((name) => leadingId.exec(name)?.[1] === row.id))
      .map((row) => `${row.id}: no test name starts with ${row.id}`),
    ...rows.flatMap((row) =>
      row.proofs
        .filter((proof) => !testsByFile.get(proof.file)?.includes(proof.name))
        .map((proof) => `${row.id}: no test "${proof.name}" in ${proof.file}`),
    ),
    ...[...testsByFile].flatMap(([file, fileNames]) =>
      fileNames.flatMap((name) => {
        const id = leadingId.exec(name)?.[1];
        return id && !ids.includes(id) ? [`${file}: "${name}" starts with ${id}, not in docs/feature-map.md`] : [];
      }),
    ),
  ];
}

const map = readFileSync(join(root, "docs/feature-map.md"), "utf8");
const rows = readRows(map);
const testFiles = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" })
  .split("\n")
  .filter((file) => testFile.test(file) && !file.includes("node_modules") && file !== self && existsSync(join(root, file)));
const testsByFile = new Map(testFiles.map((file) => [file, testNamesIn(readFileSync(join(root, file), "utf8"))]));

test("the feature map lists each journey once", () => {
  const ids = rows.map((row) => row.id);
  expect(ids.length).toBeGreaterThan(0);
  expect(ids).toEqual([...new Set(ids)]);
});

test("no row in the feature map has text after its last pipe", () => {
  expect(rowsWithTextAfterLastPipe(map)).toEqual([]);
});

test("a row with text after its last pipe is caught", () => {
  expect(rowsWithTextAfterLastPipe("| AB-01 | x | test: y | a |\n| AB-02 | x | test: y | a |, b\n| AB-03 | x | test: y | a |  ")).toEqual(["AB-02"]);
});

test("every journey in the feature map that is not planned has a test named with its ID, and every proof exists", () => {
  expect(coverageGaps(rows, testsByFile)).toEqual([]);
});

test("a test.each name is read like any other test name", () => {
  expect(testNamesIn('test.each(cases)("AB-01 when %s", () => {}); it.each([1])(`AB-02 x`, () => {});')).toEqual(["AB-01 when %s", "AB-02 x"]);
});

test("a Swift test's display name is read like any other test name", () => {
  expect(testNamesIn('@Test("AB-01 I send") func sends() {} @Test func plain() {}')).toEqual(["AB-01 I send"]);
});

test("a row with no test fails unless it is planned", () => {
  const rows = readRows("| AB-01 | x | test: `a.test.ts` › `AB-01 x` | — |\n| AB-02 | y | test: `a.test.ts` › `AB-02 y` | — |\n| AB-03 | z | planned: #9 | — |");
  const tests = new Map([["a.test.ts", testNamesIn('test("AB-01 x", () => {}); test("ZZ-01 stray", () => {});')]]);
  expect(coverageGaps(rows, tests)).toEqual([
    "AB-02: no test name starts with AB-02",
    'AB-02: no test "AB-02 y" in a.test.ts',
    'a.test.ts: "ZZ-01 stray" starts with ZZ-01, not in docs/feature-map.md',
  ]);
});
