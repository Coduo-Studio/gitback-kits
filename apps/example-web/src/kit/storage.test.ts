import { createGitbackClient, INSTALL_ID_STORAGE_KEY } from "@gitback/core";
import { afterEach, expect, test, vi } from "vitest";
import { localStorageGitbackStorage } from "./storage";

test("WEB-07 two clients on the localStorage adapter keep one install id", async () => {
  const first = createGitbackClient({ key: "pk_test", storage: localStorageGitbackStorage });
  const second = createGitbackClient({ key: "pk_test", storage: localStorageGitbackStorage });
  const id = await first.installId();
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(window.localStorage.getItem(INSTALL_ID_STORAGE_KEY)).toBe(id);
  expect(await second.installId()).toBe(id);
});

test("WEB-07 the localStorage adapter reads what it set and null for a missing key", async () => {
  expect(await localStorageGitbackStorage.get("missing")).toBeNull();
  await localStorageGitbackStorage.set("k", "v");
  expect(await localStorageGitbackStorage.get("k")).toBe("v");
});

afterEach(() => vi.restoreAllMocks());

test("WEB-07 when the browser refuses localStorage the client keeps one install id for the page and still sends", async () => {
  const refusal = new DOMException("The operation is insecure.", "SecurityError");
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw refusal;
  });
  const sent: unknown[] = [];
  const fetch = async (request: Request) => {
    sent.push(await request.json());
    return Response.json({ id: "D_1", status: "written" }, { status: 201 });
  };
  const gitback = createGitbackClient({ key: "pk_test", storage: localStorageGitbackStorage, fetch });

  const answer = await gitback.feedback({ kind: "feature", title: "Hi" });
  const id = await createGitbackClient({ key: "pk_test", storage: localStorageGitbackStorage, fetch }).installId();

  expect(answer).toMatchObject({ ok: true });
  expect(sent).toEqual([{ kind: "feature", title: "Hi", installId: id }]);
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
});
