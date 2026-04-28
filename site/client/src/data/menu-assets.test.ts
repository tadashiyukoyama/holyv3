import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { breweryMenuPdfPages, houseMenuPdfPages } from "./menu-pdf";
import { realMenuCategories } from "./menu-real";
import { scsPremiumCategories } from "./scs-premium-menu";

const publicRoot = path.resolve(process.cwd(), "client/public");

function resolvePublicAsset(assetPath: string) {
  return path.join(publicRoot, assetPath.replace(/^\//, ""));
}

function expectHouseAsset(assetPath: string) {
  expect(assetPath.startsWith("/menu-real-hd/")).toBe(true);
  const fullPath = resolvePublicAsset(assetPath);
  expect(fs.existsSync(fullPath)).toBe(true);
  return fullPath;
}

function expectLocalAsset(assetPath: string) {
  expect(assetPath.startsWith("/menu-real/") || assetPath.startsWith("/wp-content/uploads/")).toBe(true);
  const fullPath = resolvePublicAsset(assetPath);
  expect(fs.existsSync(fullPath)).toBe(true);
  return fullPath;
}

function expectPdfAsset(assetPath: string) {
  expect(assetPath.startsWith("/menu-pdf/")).toBe(true);
  const fullPath = resolvePublicAsset(assetPath);
  expect(fs.existsSync(fullPath)).toBe(true);
  return fullPath;
}

describe("menu assets", () => {
  it("keeps the house menu on local high-resolution assets", () => {
    for (const category of realMenuCategories) {
      for (const item of category.items) {
        if (!item.image || !item.sourceImage) continue;

        const imagePath = expectHouseAsset(item.image);
        const sourceImagePath = expectHouseAsset(item.sourceImage);

        expect(fs.statSync(imagePath).size).toBeGreaterThan(50_000);
        expect(fs.statSync(sourceImagePath).size).toBeGreaterThan(50_000);
      }
    }
  });

  it("keeps SCS assets local and always starts each category with a real cover", () => {
    for (const category of scsPremiumCategories) {
      const featured = category.items[0];
      expect(featured?.image).toBeDefined();

      if (featured?.image) {
        expectLocalAsset(featured.image);
      }

      for (const item of category.items) {
        if (!item.image) continue;
        expectLocalAsset(item.image);
      }
    }
  });

  it("keeps the house PDF menu pages available in public", () => {
    expect(houseMenuPdfPages).toHaveLength(22);

    for (const assetPath of houseMenuPdfPages) {
      const fullPath = expectPdfAsset(assetPath);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(100_000);
    }
  });

  it("keeps the brewery PDF menu pages available in public", () => {
    expect(breweryMenuPdfPages).toHaveLength(24);

    for (const assetPath of breweryMenuPdfPages) {
      const fullPath = expectPdfAsset(assetPath);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(50_000);
    }
  });
});

