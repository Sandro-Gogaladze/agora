// Project paths, independent of the current directory (some MCP clients start
// servers from "/", so process.cwd() can't be trusted).

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const DATA = join(ROOT, "data");
export const CACHE = join(ROOT, ".cache");
