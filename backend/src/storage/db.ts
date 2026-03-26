import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { DB } from "./types";
import { seedDB } from "./seed";

const DB_PATH = path.resolve(__dirname, "../../data/db.json");

function readDBFromDisk(): DB | null {
  if (!fs.existsSync(DB_PATH)) return null;
  const raw = fs.readFileSync(DB_PATH, "utf-8");
  if (!raw.trim()) return null;
  return JSON.parse(raw) as DB;
}

function writeDBToDisk(db: DB) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmpPath = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  fs.renameSync(tmpPath, DB_PATH);
}

let dbCache: DB | null = null;

export function getDB(): DB {
  if (dbCache) return dbCache;

  const disk = readDBFromDisk();
  if (disk && disk.users?.length) {
    dbCache = disk;
    return dbCache;
  }

  // First run: seed demo data.
  dbCache = seedDB();
  writeDBToDisk(dbCache);
  return dbCache;
}

export function commitDB(mutator: (draft: DB) => void) {
  const current = getDB();
  mutator(current);
  writeDBToDisk(current);
}

