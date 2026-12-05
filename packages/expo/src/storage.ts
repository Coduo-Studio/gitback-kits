import { INSTALL_ID_STORAGE_KEY, type GitbackStorage } from "@gitback/core";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";

export const secureStoreStorage: GitbackStorage = {
  async get(key) {
    const stored = await getItemAsync(key);
    if (stored !== null || key !== INSTALL_ID_STORAGE_KEY) return stored;
    const installId = randomUUID();
    await setItemAsync(key, installId);
    return installId;
  },
  set: (key, value) => setItemAsync(key, value),
};
