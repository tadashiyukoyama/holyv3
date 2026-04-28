import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { HOLYWATER_PUBLIC_APP_ORIGIN } from "../../shared/runtimeUrls";

const MENU_MEDIA_PUBLIC_PREFIX = "/menu-real/telegram";
const MENU_MEDIA_ROOT_DIR =
  process.env.HOLYWATER_MENU_MEDIA_DIR?.trim()
    ? path.resolve(process.env.HOLYWATER_MENU_MEDIA_DIR.trim())
    : path.resolve(process.cwd(), "storage", "menu-real", "telegram");

function ensureDirectory(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeExtensionFromMimeType(mimeType?: string | null) {
  const normalized = mimeType?.trim().toLowerCase() ?? "";
  if (normalized === "image/jpeg" || normalized === "image/jpg") return ".jpg";
  if (normalized === "image/png") return ".png";
  if (normalized === "image/webp") return ".webp";
  if (normalized === "image/gif") return ".gif";
  if (normalized === "image/heic") return ".heic";
  if (normalized === "image/heif") return ".heif";
  if (normalized === "video/mp4") return ".mp4";
  if (normalized === "application/pdf") return ".pdf";
  return "";
}

function safeExtensionFromName(name?: string | null) {
  const extension = path.extname(name?.trim() ?? "").toLowerCase();
  if (!extension) return "";
  if (/^\.[a-z0-9]{1,5}$/.test(extension)) return extension;
  return "";
}

export function getMenuMediaRootDir() {
  return ensureDirectory(MENU_MEDIA_ROOT_DIR);
}

export function getMenuMediaPublicPrefix() {
  return MENU_MEDIA_PUBLIC_PREFIX;
}

export function buildMenuMediaPublicUrl(relPath: string) {
  const normalized = relPath.replace(/^\/+/, "");
  return `${MENU_MEDIA_PUBLIC_PREFIX}/${normalized}`;
}

export function buildMenuMediaAbsoluteUrl(relPath: string) {
  const publicBaseUrl =
    process.env.HOLYWATER_PUBLIC_APP_URL?.trim() ||
    (process.env.NODE_ENV === "production" ? HOLYWATER_PUBLIC_APP_ORIGIN : "http://127.0.0.1:3000");
  return new URL(relPath.replace(/^\/+/, ""), `${publicBaseUrl.replace(/\/+$/, "")}/`).toString();
}

export async function saveMenuMediaFile(input: {
  data: Buffer | Uint8Array;
  fileName?: string | null;
  mimeType?: string | null;
  folder?: string | null;
}) {
  const baseDir = getMenuMediaRootDir();
  const folder = input.folder?.trim() || new Date().toISOString().slice(0, 10);
  const relativeDir = folder.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const targetDir = ensureDirectory(path.join(baseDir, relativeDir));
  const extension = safeExtensionFromMimeType(input.mimeType) || safeExtensionFromName(input.fileName);
  const baseName =
    input.fileName?.trim()
      ? path.basename(input.fileName.trim(), path.extname(input.fileName.trim())).replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "")
      : "telegram-media";
  const safeBaseName = baseName || "telegram-media";
  const finalFileName = `${Date.now()}-${randomUUID().slice(0, 8)}-${safeBaseName}${extension}`;
  const finalPath = path.join(targetDir, finalFileName);

  await fs.promises.writeFile(finalPath, Buffer.from(input.data));

  const publicPath = buildMenuMediaPublicUrl(`${relativeDir}/${finalFileName}`);
  return {
    fileName: finalFileName,
    publicPath,
    filePath: finalPath,
  };
}

export function mountMenuMediaRoutes(app: express.Express) {
  const rootDir = getMenuMediaRootDir();
  app.use(MENU_MEDIA_PUBLIC_PREFIX, express.static(rootDir, { maxAge: "7d", index: false, redirect: false }));
}
