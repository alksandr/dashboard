import { NextResponse } from "next/server";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";

const WORKSPACE = process.env.WORKSPACE || path.resolve(process.cwd(), "..");

const PROJECT_DIRS = ["LesikRSPSSuite", "research-explorer", "bidscout", "research-db", "dashboard"];

interface ActivityEntry {
  project: string;
  hash: string;
  message: string;
  date: string;
  timestamp: number;
  author: string;
}

export async function GET() {
  const activity: ActivityEntry[] = [];

  for (const name of PROJECT_DIRS) {
    const dir = path.join(WORKSPACE, name);
    if (!fs.existsSync(path.join(dir, ".git"))) continue;

    try {
      const log = execSync(
        `git -C "${dir}" log --format="%H|||%s|||%ar|||%at|||%an" -20 2>/dev/null`,
        { encoding: "utf-8", timeout: 5000 }
      ).trim();

      for (const line of log.split("\n").filter(Boolean)) {
        const [hash, message, date, timestamp, author] = line.split("|||");
        activity.push({
          project: name,
          hash: hash?.slice(0, 7) || "",
          message: message || "",
          date: date || "",
          timestamp: parseInt(timestamp || "0"),
          author: author || "",
        });
      }
    } catch {
      // skip
    }
  }

  // Sort by timestamp descending
  activity.sort((a, b) => b.timestamp - a.timestamp);

  return NextResponse.json({ activity: activity.slice(0, 50) });
}
