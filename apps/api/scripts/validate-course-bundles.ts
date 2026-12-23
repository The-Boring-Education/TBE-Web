import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { validateCourseBundle } from "@tbe/utils/courseBundle";

const folder = resolve(process.cwd(), "../../content/shiksha");
const files = readdirSync(folder).filter((file) => file.endsWith(".json"));
if (!files.length) throw new Error("No Shiksha course bundles found");

for (const file of files) {
  const raw = readFileSync(resolve(folder, file), "utf8");
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch (error) {
    console.error(`${file}: ${error}`);
    process.exitCode = 1;
    continue;
  }
  const result = validateCourseBundle(input);
  if (!result.valid) {
    for (const { field, message } of result.errors) {
      console.error(`${file}: ${field}: ${message}`);
    }
    process.exitCode = 1;
  } else {
    process.stdout.write(`${file}: valid\n`);
  }
}
