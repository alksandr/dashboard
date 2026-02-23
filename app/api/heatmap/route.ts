import { NextResponse } from "next/server";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";

const WORKSPACE = process.env.WORKSPACE || path.resolve(process.cwd(), "..");
const PROJECT_DIRS = ["LesikRSPSSuite", "research-explorer", "bidscout", "research-db", "dashboard"];

export async function GET() {
  // Get commits per day for the last 365 days across all projects
  const dayMap: Record<string, { total: number; projects: Record<string, number> }> = {};

  for (const name of PROJECT_DIRS) {
    const dir = path.join(WORKSPACE, name);
    if (!fs.existsSync(path.join(dir, ".git"))) continue;

    try {
      const log = execSync(
        `git -C "${dir}" log --format="%ad" --date=short --since="365 days ago" 2>/dev/null`,
        { encoding: "utf-8", timeout: 5000 }
      ).trim();

      for (const date of log.split("\n").filter(Boolean)) {
        if (!dayMap[date]) dayMap[date] = { total: 0, projects: {} };
        dayMap[date].total++;
        dayMap[date].projects[name] = (dayMap[date].projects[name] || 0) + 1;
      }
    } catch {
      // skip
    }
  }

  // Build array of last 365 days
  const days: { date: string; count: number; projects: Record<string, number> }[] = [];
  const now = new Date();
  for (let i = 364; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const entry = dayMap[dateStr];
    days.push({
      date: dateStr,
      count: entry?.total || 0,
      projects: entry?.projects || {},
    });
  }

  // Summary stats
  const totalCommits = days.reduce((s, d) => s + d.count, 0);
  const activeDays = days.filter(d => d.count > 0).length;
  const maxDay = days.reduce((m, d) => d.count > m.count ? d : m, days[0]);
  const currentStreak = (() => {
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].count > 0) streak++;
      else break;
    }
    return streak;
  })();
  const longestStreak = (() => {
    let max = 0, cur = 0;
    for (const d of days) {
      if (d.count > 0) { cur++; max = Math.max(max, cur); }
      else cur = 0;
    }
    return max;
  })();

  return NextResponse.json({
    days,
    stats: {
      totalCommits,
      activeDays,
      maxDay: { date: maxDay.date, count: maxDay.count },
      currentStreak,
      longestStreak,
      avgPerActiveDay: activeDays > 0 ? +(totalCommits / activeDays).toFixed(1) : 0,
    },
  });
}
