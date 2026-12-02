// Writes ready instruction files and examples into ai-bridge/ (for people who take them from GitHub).
// The builders make the same files on the fly, with the editor's glossary and chosen style.
// Run after changing bridge/types/*: node tools/build-ai-files.mjs   (tests check that they are up to date)
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { aiTypes } from "../bridge/registry.js";
import { buildInstructions, exampleJson } from "../bridge/instructions.js";
import { findStyle } from "../spoiler/js/templates.js";

export function staticFiles() {
  const files = {};
  for (const type of aiTypes()) {
    const style = type.id === "spoiler" ? findStyle("classic") : null;
    files[type.instructionsFile] = buildInstructions(type, { style });
    files[`${type.id}.example.pkxdp.json`] = exampleJson(type) + "\n";
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL("../ai-bridge/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(staticFiles())) {
    writeFileSync(new URL(name, dir), text);
    console.log("written ai-bridge/" + name);
  }
}
