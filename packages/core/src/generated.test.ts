import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { GENERATED_URL, generateV1Types } from "../scripts/v1-types.ts";

test("src/generated/v1.ts is openapi-typescript's output for the pinned spec; run pnpm --filter @gitback/core generate", async () => {
  expect(await readFile(GENERATED_URL, "utf8")).toBe(await generateV1Types());
});
