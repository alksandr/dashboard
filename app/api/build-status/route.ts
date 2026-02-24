import { NextResponse } from "next/server";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const WORKSPACE = process.env.WORKSPACE || path.resolve(process.cwd(), "..");

interface BuildCheck {
  name: string;
  icon: string;
  checks: CheckResult[];
  overall: "pass" | "fail" | "warn" | "skip";
  durationMs: number;
}

interface CheckResult {
  name: string;
  status: "pass" | "fail" | "warn" | "skip";
  message?: string;
  durationMs: number;
}

function runCheck(name: string, cmd: string, cwd: string, timeoutMs = 30000): CheckResult {
  const start = Date.now();
  try {
    execSync(cmd, { cwd, timeout: timeoutMs, encoding: "utf-8", stdio: "pipe" });
    return { name, status: "pass", durationMs: Date.now() - start };
  } catch (e: any) {
    const duration = Date.now() - start;
    const stderr = e?.stderr?.toString()?.split("\n").filter(Boolean).slice(-3).join(" ") || "";
    return { name, status: "fail", message: stderr.slice(0, 200) || "Check failed", durationMs: duration };
  }
}

function checkProject(projectName: string): BuildCheck | null {
  const dir = path.join(WORKSPACE, projectName);
  if (!fs.existsSync(dir)) return null;

  const start = Date.now();
  const checks: CheckResult[] = [];

  if (projectName === "LesikRSPSSuite") {
    // Java project — check compilation
    if (fs.existsSync(path.join(dir, "pom.xml"))) {
      checks.push(runCheck("Maven compile", "mvn compile -q -DskipTests 2>&1", dir, 60000));
    }
  } else if (fs.existsSync(path.join(dir, "package.json"))) {
    // Node/Next.js project
    const pkgJson = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf-8"));

    // TypeScript check
    if (fs.existsSync(path.join(dir, "tsconfig.json"))) {
      checks.push(runCheck("TypeScript", "npx tsc --noEmit 2>&1", dir, 30000));
    }

    // Lint check
    if (pkgJson.scripts?.lint || fs.existsSync(path.join(dir, ".eslintrc.json")) || pkgJson.devDependencies?.eslint) {
      checks.push(runCheck("Lint", "npx next lint --quiet 2>&1", dir, 20000));
    }

    // Prisma validation
    if (fs.existsSync(path.join(dir, "prisma", "schema.prisma"))) {
      checks.push(runCheck("Prisma schema", "npx prisma validate 2>&1", dir, 10000));
    }
  }

  if (checks.length === 0) {
    return null;
  }

  const icons: Record<string, string> = {
    LesikRSPSSuite: "⚔️",
    bidscout: "🚗",
    dashboard: "📊",
    "research-explorer": "🔬",
  };

  const hasFail = checks.some(c => c.status === "fail");
  const hasWarn = checks.some(c => c.status === "warn");

  return {
    name: projectName,
    icon: icons[projectName] || "📁",
    checks,
    overall: hasFail ? "fail" : hasWarn ? "warn" : "pass",
    durationMs: Date.now() - start,
  };
}

export async function GET() {
  const projects = ["LesikRSPSSuite", "bidscout", "dashboard", "research-explorer"];

  // Run checks in parallel
  const results = await Promise.all(
    projects.map(p => Promise.resolve(checkProject(p)))
  );

  const builds = results.filter((r): r is BuildCheck => r !== null);

  const summary = {
    total: builds.length,
    passing: builds.filter(b => b.overall === "pass").length,
    failing: builds.filter(b => b.overall === "fail").length,
    warnings: builds.filter(b => b.overall === "warn").length,
  };

  return NextResponse.json({
    builds,
    summary,
    checkedAt: new Date().toISOString(),
  });
}
