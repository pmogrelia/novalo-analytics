import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function parseValue(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function loadServiceEnv() {
  const serviceDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(serviceDir, "..", "..");
  const candidates = [".env.local", ".env"];

  for (const filename of candidates) {
    const target = path.join(repoRoot, filename);
    if (!existsSync(target)) continue;

    const contents = readFileSync(target, "utf8");
    const lines = contents.split(/\r?\n/);

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;

      const key = trimmed.slice(0, idx).trim();
      if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
      process.env[key] = parseValue(trimmed.slice(idx + 1));
    }

    break;
  }
}
