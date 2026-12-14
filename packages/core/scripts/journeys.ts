import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const TARGETS = ["staging"];
const REQUIRED_ENV = ["GITBACK_BASE_URL", "GITBACK_KEY"];
const LIVE_JOURNEY_TIMEOUT_MS = 30_000;

const { values } = parseArgs({ options: { target: { type: "string" } } });
if (!values.target || !TARGETS.includes(values.target)) {
  console.error(`Usage: pnpm --filter @gitback/core journeys --target ${TARGETS.join("|")}`);
  process.exit(2);
}
const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Set ${REQUIRED_ENV.join(" and ")} to run the journeys against ${values.target}; missing: ${missing.join(", ")}`);
  process.exit(1);
}
const vitest = spawnSync("vitest", ["run", "src/journeys.test.ts", `--testTimeout=${LIVE_JOURNEY_TIMEOUT_MS}`], {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  env: { ...process.env, GITBACK_TARGET: values.target },
  stdio: "inherit",
});
process.exit(vitest.status ?? 1);
