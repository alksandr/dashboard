/**
 * Uptime Store — simple JSON file persistence for service check history.
 * 
 * Stores checks in data/uptime-history.json.
 * Auto-prunes records older than 7 days.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const DATA_DIR = join(process.cwd(), "data");
export const HISTORY_FILE = join(DATA_DIR, "uptime-history.json");

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface UptimeRecord {
  service: string;
  status: "up" | "down" | "degraded";
  responseMs: number | null;
  statusCode: number | null;
  timestamp: number;
}

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadRecords(): UptimeRecord[] {
  ensureDataDir();
  if (!existsSync(HISTORY_FILE)) return [];
  try {
    return JSON.parse(readFileSync(HISTORY_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function saveRecords(records: UptimeRecord[]) {
  ensureDataDir();
  writeFileSync(HISTORY_FILE, JSON.stringify(records));
}

export function appendChecks(checks: UptimeRecord[]) {
  const records = loadRecords();
  records.push(...checks);

  // Prune old records
  const cutoff = Date.now() - MAX_AGE_MS;
  const pruned = records.filter((r) => r.timestamp >= cutoff);

  saveRecords(pruned);
}
