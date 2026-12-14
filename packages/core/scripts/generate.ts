import { writeFile } from "node:fs/promises";
import { GENERATED_URL, generateV1Types } from "./v1-types.ts";

await writeFile(GENERATED_URL, await generateV1Types());
