import { NextResponse } from "next/server";
import { appendChecks, type UptimeRecord } from "./uptime-store";

interface ServiceConfig {
  name: string;
  url: string;
  port: number;
  icon: string;
  healthPath?: string;
}

const SERVICES: ServiceConfig[] = [
  { name: "Dashboard", url: "http://localhost:3002", port: 3002, icon: "📊", healthPath: "/api/health" },
  { name: "BidScout", url: "http://localhost:3001", port: 3001, icon: "🚗", healthPath: "/api/vehicles" },
  { name: "Research Explorer", url: "http://localhost:3003", port: 3003, icon: "🔬" },
];

interface ServiceStatus {
  name: string;
  url: string;
  port: number;
  icon: string;
  status: "up" | "down" | "degraded";
  responseMs: number | null;
  statusCode: number | null;
  error: string | null;
  checkedAt: string;
}

async function checkService(svc: ServiceConfig): Promise<ServiceStatus> {
  const checkUrl = svc.healthPath ? `${svc.url}${svc.healthPath}` : svc.url;
  const start = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(checkUrl, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);

    const responseMs = Date.now() - start;
    const status: ServiceStatus["status"] =
      res.ok ? (responseMs > 3000 ? "degraded" : "up") : "degraded";

    return {
      name: svc.name,
      url: svc.url,
      port: svc.port,
      icon: svc.icon,
      status,
      responseMs,
      statusCode: res.status,
      error: null,
      checkedAt: new Date().toISOString(),
    };
  } catch (e) {
    return {
      name: svc.name,
      url: svc.url,
      port: svc.port,
      icon: svc.icon,
      status: "down",
      responseMs: null,
      statusCode: null,
      error: e instanceof Error ? e.message : "Unknown error",
      checkedAt: new Date().toISOString(),
    };
  }
}

export async function GET() {
  const results = await Promise.all(SERVICES.map(checkService));

  // Record to uptime history
  const now = Date.now();
  const uptimeRecords: UptimeRecord[] = results.map((r) => ({
    service: r.name,
    status: r.status,
    responseMs: r.responseMs,
    statusCode: r.statusCode,
    timestamp: now,
  }));
  try {
    appendChecks(uptimeRecords);
  } catch (e) {
    console.error("[services] Failed to record uptime history:", e);
  }

  const summary = {
    total: results.length,
    up: results.filter((r) => r.status === "up").length,
    degraded: results.filter((r) => r.status === "degraded").length,
    down: results.filter((r) => r.status === "down").length,
  };

  return NextResponse.json({ services: results, summary });
}
