import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { loadManifest } from "@keybr/assets";
import { renderSite } from "./render.tsx";

// The first argument is the directory where webpack has put the assets.
const dir = process.argv[2];
if (!dir) {
  throw new Error("Usage: main.js <dir>");
}

const files = await renderSite(
  await loadManifest(join(dir, "assets", "manifest.json")),
);
for (const { path, content } of files) {
  const file = join(dir, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}
console.log(`Wrote ${files.length} pages to ${dir}`);
