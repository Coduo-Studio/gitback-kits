import { createGitbackClient, INSTALL_ID_STORAGE_KEY } from "@gitback/core";
import { expect, test } from "vitest";
import { localStorageGitbackStorage } from "./storage.ts";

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
