import { readFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";

export const SPEC_URL = new URL("../spec/openapi.json", import.meta.url);
export const GENERATED_URL = new URL("../src/generated/v1.ts", import.meta.url);

const REF_WITH_SECOND_HASH = /("\$ref":\s*"#[^"#]*)#\//g;

export async function generateV1Types(): Promise<string> {
  const specText = await readFile(SPEC_URL, "utf8");
  const resolvableSpec = JSON.parse(specText.replace(REF_WITH_SECOND_HASH, "$1/"));
  const ast = await openapiTS(resolvableSpec, { defaultNonNullable: false });
  return astToString(ast, { formatOptions: { removeComments: true } });
}
