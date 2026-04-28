#!/usr/bin/env node
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const EXCLUDED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  "out",
  "test-results",
  ".playwright-cli",
  "Temp",
  "temp",
  ".turbo",
  "Artifacts",
  "Backups",
  "Logs",
]);

const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".md",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".txt",
  ".sql",
  ".sh",
  ".toml",
  ".env",
  ".xml",
  ".ini",
  ".csv",
]);

const TEXT_FILENAMES = new Set([
  ".gitignore",
  ".prettierignore",
  ".prettierrc",
  "Dockerfile",
  "Makefile",
  "README",
  "LICENSE",
  "CODEOWNERS",
]);

const cp = (...codes) => String.fromCharCode(...codes);

const MOJIBAKE_PATTERNS = [
  cp(0x00C3, 0x00A1),
  cp(0x00C3, 0x00A2),
  cp(0x00C3, 0x00A3),
  cp(0x00C3, 0x00A4),
  cp(0x00C3, 0x00A7),
  cp(0x00C3, 0x00A9),
  cp(0x00C3, 0x00AA),
  cp(0x00C3, 0x00AD),
  cp(0x00C3, 0x00B3),
  cp(0x00C3, 0x00B4),
  cp(0x00C3, 0x00B5),
  cp(0x00C3, 0x00BA),
  cp(0x00C3, 0x0192),
  cp(0x00C2, 0x00A0),
  cp(0x00C2, 0x00A7),
  cp(0x00C2, 0x00B7),
  cp(0x00C2, 0x00AA),
  cp(0x00C2, 0x00BA),
  cp(0x00E2, 0x02C6, 0x017E),
  cp(0x00E2, 0x20AC, 0x2013),
  cp(0x00E2, 0x20AC, 0x2014),
  cp(0x00E2, 0x20AC, 0x2018),
  cp(0x00E2, 0x20AC, 0x2019),
  cp(0x00E2, 0x20AC, 0x0153),
  cp(0x00E2, 0x20AC, 0x201C),
  cp(0x00E2, 0x20AC, 0x201D),
  cp(0x00E2, 0x20AC, 0x2026),
  "\uFFFD",
];

const decoder = new TextDecoder("utf-8", { fatal: true });
const cwd = process.cwd();
const roots = process.argv.slice(2).length ? process.argv.slice(2) : ["."];

const visited = new Set();
const issues = [];
let scannedFiles = 0;

function isExcludedDir(name) {
  return EXCLUDED_DIRS.has(name);
}

function isTextFile(filePath) {
  const base = path.basename(filePath);
  if (TEXT_FILENAMES.has(base)) return true;
  const ext = path.extname(base).toLowerCase();
  return TEXT_EXTENSIONS.has(ext);
}

function location(text, index) {
  const head = text.slice(0, index);
  const lines = head.split("\n");
  return {
    line: lines.length,
    column: lines[lines.length - 1].length + 1,
  };
}

function snippet(text, index, radius = 48) {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return text.slice(start, end).replace(/\n/g, " ");
}

async function walk(dir) {
  const absDir = path.resolve(cwd, dir);
  if (visited.has(absDir)) return;
  visited.add(absDir);

  let entries;
  try {
    entries = await readdir(absDir, { withFileTypes: true });
  } catch (error) {
    issues.push({
      file: absDir,
      kind: "UNREADABLE_DIR",
      message: String(error?.message || error),
    });
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      if (isExcludedDir(entry.name)) continue;
      await walk(fullPath);
      continue;
    }

    if (!entry.isFile() || !isTextFile(fullPath)) continue;
    scannedFiles += 1;

    let text;
    try {
      const bytes = await readFile(fullPath);
      text = decoder.decode(bytes);
    } catch (error) {
      issues.push({
        file: fullPath,
        kind: "UTF8_DECODE_FAIL",
        message: String(error?.message || error),
      });
      continue;
    }

    for (const pattern of MOJIBAKE_PATTERNS) {
      const index = text.indexOf(pattern);
      if (index === -1) continue;

      const { line, column } = location(text, index);
      issues.push({
        file: fullPath,
        kind: "MOJIBAKE_PATTERN",
        line,
        column,
        pattern,
        excerpt: snippet(text, index),
      });
      break;
    }
  }
}

for (const root of roots) {
  await walk(root);
}

if (issues.length > 0) {
  console.error(`Encoding check failed: ${issues.length} issue(s) found.`);
  for (const issue of issues.slice(0, 50)) {
    if (issue.kind === "MOJIBAKE_PATTERN") {
      console.error(
        `${issue.kind} ${issue.file}:${issue.line}:${issue.column} pattern=${JSON.stringify(issue.pattern)}`
      );
      console.error(`  ${issue.excerpt}`);
    } else {
      console.error(`${issue.kind} ${issue.file}`);
      if (issue.message) console.error(`  ${issue.message}`);
    }
  }
  process.exitCode = 1;
} else {
  console.log(`Encoding check passed: ${scannedFiles} text file(s) scanned.`);
}
