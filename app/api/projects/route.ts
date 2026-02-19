import { NextResponse } from "next/server";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const WORKSPACE = process.env.WORKSPACE || path.resolve(process.cwd(), "..");

interface ProjectInfo {
  name: string;
  path: string;
  description: string;
  tech: string[];
  status: string;
  icon: string;
  port?: number;
  recentCommits: { hash: string; message: string; date: string; author: string }[];
  stats: { files: number; lines: number; lastCommit: string };
}

function getGitInfo(dir: string) {
  try {
    const gitDir = path.join(dir, ".git");
    if (!fs.existsSync(gitDir)) return { commits: [], lastCommit: "N/A" };

    const log = execSync(
      `git -C "${dir}" log --oneline --format="%H|||%s|||%ar|||%an" -10 2>/dev/null`,
      { encoding: "utf-8", timeout: 5000 }
    ).trim();

    const commits = log
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [hash, message, date, author] = line.split("|||");
        return { hash: hash?.slice(0, 7) || "", message: message || "", date: date || "", author: author || "" };
      });

    const lastCommit = commits[0]?.date || "N/A";
    return { commits, lastCommit };
  } catch {
    return { commits: [], lastCommit: "N/A" };
  }
}

function countFiles(dir: string): { files: number; lines: number } {
  try {
    const result = execSync(
      `find "${dir}" -type f \\( -name "*.java" -o -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" -o -name "*.py" -o -name "*.prisma" \\) ! -path "*/node_modules/*" ! -path "*/.next/*" ! -path "*/build/*" ! -path "*/.git/*" 2>/dev/null | head -2000`,
      { encoding: "utf-8", timeout: 10000 }
    ).trim();
    const files = result.split("\n").filter(Boolean);
    let lines = 0;
    try {
      if (files.length > 0) {
        const wc = execSync(
          `find "${dir}" -type f \\( -name "*.java" -o -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" -o -name "*.py" \\) ! -path "*/node_modules/*" ! -path "*/.next/*" ! -path "*/build/*" ! -path "*/.git/*" -exec cat {} + 2>/dev/null | wc -l`,
          { encoding: "utf-8", timeout: 10000 }
        ).trim();
        lines = parseInt(wc) || 0;
      }
    } catch { lines = 0; }
    return { files: files.length, lines };
  } catch {
    return { files: 0, lines: 0 };
  }
}

const PROJECT_DEFS: Record<string, Partial<ProjectInfo>> = {
  "LesikRSPSSuite": {
    description: "JavaFX RSPS cache editor with 18+ tools",
    tech: ["Java", "JavaFX", "Gradle", "RuneLite"],
    status: "active",
    icon: "⚔️",
  },
  "research-explorer": {
    description: "Web interface for research database",
    tech: ["Next.js 16", "Prisma 5", "SQLite", "D3.js"],
    status: "active",
    icon: "🔬",
    port: 3000,
  },
  "bidscout": {
    description: "Vehicle auction aggregator",
    tech: ["Next.js", "Prisma", "PostgreSQL"],
    status: "active",
    icon: "🚗",
    port: 3001,
  },
  "research-db": {
    description: "Research findings database & schemas",
    tech: ["Prisma", "SQLite"],
    status: "stable",
    icon: "🗄️",
  },
  "dashboard": {
    description: "This unified project dashboard",
    tech: ["Next.js 16", "Tailwind"],
    status: "active",
    icon: "📊",
    port: 3002,
  },
};

export async function GET() {
  const projects: ProjectInfo[] = [];

  for (const [name, def] of Object.entries(PROJECT_DEFS)) {
    const dir = path.join(WORKSPACE, name);
    if (!fs.existsSync(dir)) continue;

    const git = getGitInfo(dir);
    const stats = countFiles(dir);

    projects.push({
      name,
      path: dir,
      description: def.description || "",
      tech: def.tech || [],
      status: def.status || "unknown",
      icon: def.icon || "📁",
      port: def.port,
      recentCommits: git.commits,
      stats: { ...stats, lastCommit: git.lastCommit },
    });
  }

  // Sort: active first, then by last commit
  projects.sort((a, b) => {
    if (a.status === "active" && b.status !== "active") return -1;
    if (b.status === "active" && a.status !== "active") return 1;
    return 0;
  });

  return NextResponse.json({ projects, timestamp: new Date().toISOString() });
}
