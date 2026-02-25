/**
 * GET /api/services/history
 * 
 * Returns uptime history for all tracked services.
 * Query params:
 *   hours - how many hours of history to return (default: 24, max: 168)
 */

import { NextRequest, NextResponse } from "next/server";
import { readFileSync, existsSync } from "fs";
import { HISTORY_FILE, type UptimeRecord } from "../uptime-store";

export async function GET(request: NextRequest) {
  const hoursParam = request.nextUrl.searchParams.get("hours");
  const hours = Math.min(Math.max(parseInt(hoursParam || "24") || 24, 1), 168);
  const since = Date.now() - hours * 60 * 60 * 1000;

  let records: UptimeRecord[] = [];
  if (existsSync(HISTORY_FILE)) {
    try {
      records = JSON.parse(readFileSync(HISTORY_FILE, "utf-8"));
    } catch {
      records = [];
    }
  }

  // Filter to requested time range
  const filtered = records.filter((r) => r.timestamp >= since);

  // Group by service
  const byService: Record<string, UptimeRecord[]> = {};
  for (const r of filtered) {
    if (!byService[r.service]) byService[r.service] = [];
    byService[r.service].push(r);
  }

  // Calculate uptime stats per service
  const stats = Object.entries(byService).map(([service, checks]) => {
    const total = checks.length;
    const up = checks.filter((c) => c.status === "up").length;
    const degraded = checks.filter((c) => c.status === "degraded").length;
    const down = checks.filter((c) => c.status === "down").length;
    const uptimePercent = total > 0 ? ((up + degraded) / total) * 100 : 0;
    const avgResponseMs =
      checks.filter((c) => c.responseMs !== null).reduce((s, c) => s + (c.responseMs || 0), 0) /
        (checks.filter((c) => c.responseMs !== null).length || 1);

    // Find outage windows (consecutive down checks)
    const outages: { start: number; end: number; duration: number }[] = [];
    let outageStart: number | null = null;
    for (const check of checks.sort((a, b) => a.timestamp - b.timestamp)) {
      if (check.status === "down") {
        if (outageStart === null) outageStart = check.timestamp;
      } else {
        if (outageStart !== null) {
          outages.push({
            start: outageStart,
            end: check.timestamp,
            duration: check.timestamp - outageStart,
          });
          outageStart = null;
        }
      }
    }
    // If still in outage
    if (outageStart !== null) {
      outages.push({
        start: outageStart,
        end: Date.now(),
        duration: Date.now() - outageStart,
      });
    }

    return {
      service,
      total,
      up,
      degraded,
      down,
      uptimePercent: Math.round(uptimePercent * 100) / 100,
      avgResponseMs: Math.round(avgResponseMs),
      outages,
      // Sparse timeline: one entry per status change (for rendering)
      timeline: buildTimeline(checks),
    };
  });

  return NextResponse.json({ hours, stats, totalRecords: filtered.length });
}

function buildTimeline(checks: UptimeRecord[]): { timestamp: number; status: string; responseMs: number | null }[] {
  const sorted = checks.sort((a, b) => a.timestamp - b.timestamp);
  const timeline: { timestamp: number; status: string; responseMs: number | null }[] = [];
  let lastStatus = "";

  for (const check of sorted) {
    if (check.status !== lastStatus) {
      timeline.push({
        timestamp: check.timestamp,
        status: check.status,
        responseMs: check.responseMs,
      });
      lastStatus = check.status;
    }
  }

  // Also include latest
  if (sorted.length > 0) {
    const last = sorted[sorted.length - 1];
    if (timeline.length === 0 || timeline[timeline.length - 1].timestamp !== last.timestamp) {
      timeline.push({ timestamp: last.timestamp, status: last.status, responseMs: last.responseMs });
    }
  }

  return timeline;
}
