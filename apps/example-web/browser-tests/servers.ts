export const SAMPLE_DATA_PORT = 5173;
export const STAGING_PORT = 5174;
export const SAMPLE_DATA_URL = `http://localhost:${SAMPLE_DATA_PORT}`;
export const STAGING_URL = `http://localhost:${STAGING_PORT}`;
export const STAGING_SERVER = "https://staging.gitback.us";
export const STAGING_KEY = process.env.GITBACK_STAGING_KEY ?? "";
const KEY_FOR_REQUESTS_HELD_IN_THE_BROWSER = "gb_pk_requests_held_in_the_browser";

export const SAMPLE_DATA_ENV = { VITE_GITBACK_KEY: "", VITE_GITBACK_BASE_URL: "" };
export const STAGING_ENV = {
  VITE_GITBACK_KEY: STAGING_KEY || KEY_FOR_REQUESTS_HELD_IN_THE_BROWSER,
  VITE_GITBACK_BASE_URL: STAGING_SERVER,
};
