import { NextResponse } from "next/server";
import { execSync } from "child_process";
import * as os from "os";
import * as path from "path";

const WORKSPACE = path.resolve(process.cwd(), "..");

function exec(cmd: string, cwd?: string): string {
  try {
    return execSync(cmd, { cwd: cwd || WORKSPACE, timeout: 5000, encoding: "utf-8" }).trim();
  } catch {
    return "";
  }
}

function getUptime() {
  const secs = os.uptime();
  const days = Math.floor(secs / 86400);
  const hours = Math.floor((secs % 86400) / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  return { seconds: secs, display: `${days}d ${hours}h ${mins}m` };
}

function getDisk() {
  const df = exec("df -BG --output=size,used,avail,pcent / 2>/dev/null || df -g / 2>/dev/null");
  const lines = df.split("\n").filter(l => l.trim() && !l.startsWith("Filesystem") && !l.startsWith("Size"));
  if (lines.length === 0) return null;
  const parts = lines[0].trim().split(/\s+/);
  return {
    total: parts[0],
    used: parts[1],
    available: parts[2],
    percentUsed: parseInt(parts[3]) || 0,
  };
}

function getMemory() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  return {
    total: formatBytes(total),
    used: formatBytes(used),
    free: formatBytes(free),
    percentUsed: Math.round((used / total) * 100),
  };
}

function formatBytes(bytes: number) {
  const gb = bytes / (1024 * 1024 * 1024);
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

function getCpuLoad() {
  const load = os.loadavg();
  const cpus = os.cpus().length;
  return {
    load1: load[0].toFixed(2),
    load5: load[1].toFixed(2),
    load15: load[2].toFixed(2),
    cores: cpus,
    percentUsed: Math.round((load[0] / cpus) * 100),
  };
}

function getGitStatus(projectDir: string) {
  const fullPath = path.join(WORKSPACE, projectDir);
  const branch = exec("git branch --show-current", fullPath);
  if (!branch) return null;
  
  const status = exec("git status --porcelain", fullPath);
  const modified = status.split("\n").filter(l => l.trim()).length;
  const ahead = exec("git rev-list --count @{u}..HEAD 2>/dev/null", fullPath);
  const behind = exec("git rev-list --count HEAD..@{u} 2>/dev/null", fullPath);
  
  return {
    branch,
    modified,
    ahead: parseInt(ahead) || 0,
    behind: parseInt(behind) || 0,
    clean: modified === 0,
  };
}

function getRunningPorts() {
  // Check common dev server ports
  const ports = [3000, 3001, 3002, 3003, 4000, 5173, 8080];
  const running: { port: number; pid?: string }[] = [];
  
  for (const port of ports) {
    const result = exec(`lsof -i :${port} -t 2>/dev/null || ss -tlnp 2>/dev/null | grep :${port} | head -1`);
    if (result) {
      running.push({ port, pid: result.split("\n")[0] });
    }
  }
  return running;
}

function getNodeProcesses() {
  const result = exec("pgrep -a node 2>/dev/null | grep -v pgrep | head -10");
  if (!result) return [];
  return result.split("\n").filter(Boolean).map(line => {
    const parts = line.split(/\s+/);
    return { pid: parts[0], command: parts.slice(1).join(" ").substring(0, 80) };
  });
}

export async function GET() {
  const projects = ["LesikRSPSSuite", "research-explorer", "bidscout", "dashboard", "research-db"];
  
  const gitStatuses: Record<string, ReturnType<typeof getGitStatus>> = {};
  for (const p of projects) {
    gitStatuses[p] = getGitStatus(p);
  }

  return NextResponse.json({
    system: {
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
      arch: os.arch(),
      uptime: getUptime(),
      nodeVersion: process.version,
    },
    resources: {
      cpu: getCpuLoad(),
      memory: getMemory(),
      disk: getDisk(),
    },
    git: gitStatuses,
    network: {
      activePorts: getRunningPorts(),
    },
    nodeProcesses: getNodeProcesses(),
    timestamp: new Date().toISOString(),
  });
}
