import stagingBoard from "../../staging-board.json" with { type: "json" };

export const SAMPLE_DATA_PORT = 5173;
export const STAGING_PORT = 5174;
export const SAMPLE_DATA_URL = `http://localhost:${SAMPLE_DATA_PORT}`;
export const STAGING_URL = `http://localhost:${STAGING_PORT}`;

export const SAMPLE_DATA_ENV = { VITE_GITBACK_KEY: "", VITE_GITBACK_BASE_URL: "" };
export const STAGING_ENV = { VITE_GITBACK_KEY: stagingBoard.key, VITE_GITBACK_BASE_URL: stagingBoard.baseUrl };
