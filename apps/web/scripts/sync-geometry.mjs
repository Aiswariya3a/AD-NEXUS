// Copies the versioned AD Space geometry (assets/geometry, outside the app) into public/ so the browser can load it.
// The geometry stays versioned separately from the code (SPEC 8.8); public/geometry is generated and ignored by git.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "../../../assets/geometry/ad-space.geometry.json");
const dest = resolve(here, "../public/geometry/ad-space.geometry.json");
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log(`geometry: ${src} -> ${dest}`);
