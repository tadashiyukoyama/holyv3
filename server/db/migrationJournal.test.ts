import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type JournalEntry = {
  idx: number;
  tag: string;
};

type JournalFile = {
  entries: JournalEntry[];
};

function loadSqlMigrationTags() {
  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  return fs
    .readdirSync(drizzleDir)
    .filter(file => /^\d+_.+\.sql$/.test(file))
    .map(file => file.replace(/\.sql$/, ""));
}

function loadJournalTags() {
  const journalPath = path.resolve(process.cwd(), "drizzle", "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as JournalFile;
  return journal.entries
    .slice()
    .sort((a, b) => a.idx - b.idx)
    .map(entry => entry.tag);
}

describe("drizzle migration journal", () => {
  it("tracks every numbered SQL migration file", () => {
    const sqlTags = loadSqlMigrationTags();
    const journalTags = loadJournalTags();

    expect(journalTags).toEqual(sqlTags);
  });
});
