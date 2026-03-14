import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import CleanCSS from "clean-css";
import { minify as minifyHtml } from "html-minifier-terser";
import { minify as minifyJs } from "terser";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const sourceDir = path.join(repoRoot, "services", "dashboard", "static");
const outputDir = path.join(repoRoot, "services", "dashboard", "static-dist");

async function ensureDir(dir) {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
      continue;
    }
    files.push(fullPath);
  }

  return files;
}

function shouldSkip(relPath) {
  const filename = path.basename(relPath);
  return filename.includes(".bak_");
}

function prettyBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function minifyContent(filePath, content) {
  if (filePath.endsWith(".js")) {
    const result = await minifyJs(content, {
      compress: true,
      mangle: true,
      format: { comments: false },
    });
    if (!result.code) throw new Error(`terser failed: ${filePath}`);
    return result.code;
  }

  if (filePath.endsWith(".css")) {
    const result = new CleanCSS({ level: 2 }).minify(content);
    if (result.errors.length > 0) {
      throw new Error(`clean-css failed: ${filePath} :: ${result.errors.join("; ")}`);
    }
    return result.styles;
  }

  if (filePath.endsWith(".html")) {
    return minifyHtml(content, {
      collapseWhitespace: true,
      removeComments: true,
      removeRedundantAttributes: true,
      removeScriptTypeAttributes: true,
      removeStyleLinkTypeAttributes: true,
      minifyCSS: true,
      minifyJS: false,
    });
  }

  return content;
}

async function run() {
  await rm(outputDir, { recursive: true, force: true });
  await ensureDir(outputDir);
  const files = await walk(sourceDir);
  let totalBefore = 0;
  let totalAfter = 0;

  for (const srcPath of files) {
    const relPath = path.relative(sourceDir, srcPath);
    if (shouldSkip(relPath)) continue;
    const outPath = path.join(outputDir, relPath);
    await ensureDir(path.dirname(outPath));

    const input = await readFile(srcPath, "utf8");
    const output = await minifyContent(srcPath, input);

    await writeFile(outPath, output, "utf8");

    const inSize = (await stat(srcPath)).size;
    const outSize = (await stat(outPath)).size;
    totalBefore += inSize;
    totalAfter += outSize;
    const deltaPct = inSize > 0 ? (((inSize - outSize) / inSize) * 100).toFixed(1) : "0.0";
    console.log(`${relPath}: ${prettyBytes(inSize)} -> ${prettyBytes(outSize)} (${deltaPct}% smaller)`);
  }

  const totalPct = totalBefore > 0 ? (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1) : "0.0";
  console.log(`\nTotal: ${prettyBytes(totalBefore)} -> ${prettyBytes(totalAfter)} (${totalPct}% smaller)`);
  console.log(`Output written to: ${outputDir}`);
}

run().catch((error) => {
  console.error("Minification failed:", error.message);
  process.exitCode = 1;
});
