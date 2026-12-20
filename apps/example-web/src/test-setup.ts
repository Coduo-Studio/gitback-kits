import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

let objectUrlCount = 0;
URL.createObjectURL = (blob: Blob) => `blob:test/${++objectUrlCount}-${blob.size}`;
URL.revokeObjectURL = () => undefined;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
