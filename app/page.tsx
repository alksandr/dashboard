"use client";

import { useEffect, useState } from "react";

interface Project {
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

interface ActivityEntry {
  project: string;
  hash: string;
  message: string;
  date: string;
  timestamp: number;
}

interface BacklogTask {
  text: string;
  done: boolean;
  project?: string;
  section: string;
}

interface HeatmapDay {
  date: string;
  count: number;
  projects: Record<string, number>;
}

interface HeatmapStats {
  totalCommits: number;
  activeDays: number;
  maxDay: { date: string; count: number };
  currentStreak: number;
  longestStreak: number;
  avgPerActiveDay: number;
}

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

interface UptimeStat {
  service: string;
  total: number;
  up: number;
  degraded: number;
  down: number;
  uptimePercent: number;
  avgResponseMs: number;
  outages: { start: number; end: number; duration: number }[];
  timeline: { timestamp: number; status: string; responseMs: number | null }[];
}

interface BuildCheck {
  name: string;
  icon: string;
  checks: { name: string; status: "pass" | "fail" | "warn" | "skip"; message?: string; durationMs: number }[];
  overall: "pass" | "fail" | "warn" | "skip";
  durationMs: number;
}

interface HealthData {
  system: {
    hostname: string;
    platform: string;
    arch: string;
    uptime: { display: string };
    nodeVersion: string;
  };
  resources: {
    cpu: { load1: string; load5: string; cores: number; percentUsed: number };
    memory: { total: string; used: string; free: string; percentUsed: number };
    disk: { total: string; used: string; available: string; percentUsed: number } | null;
  };
  git: Record<string, { branch: string; modified: number; ahead: number; behind: number; clean: boolean } | null>;
  network: { activePorts: { port: number; pid?: string }[] };
  timestamp: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-500/20 text-green-400 border-green-500/30",
  stable: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  unknown: "bg-gray-500/20 text-gray-400 border-gray-500/30",
};

const PROJECT_COLORS: Record<string, string> = {
  LesikRSPSSuite: "border-l-amber-500",
  "research-explorer": "border-l-purple-500",
  bidscout: "border-l-cyan-500",
  "research-db": "border-l-emerald-500",
  dashboard: "border-l-pink-500",
};

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [backlog, setBacklog] = useState<BacklogTask[]>([]);
  const [backlogStats, setBacklogStats] = useState({ total: 0, completed: 0, remaining: 0 });
  const [health, setHealth] = useState<HealthData | null>(null);
  const [heatmapDays, setHeatmapDays] = useState<HeatmapDay[]>([]);
  const [heatmapStats, setHeatmapStats] = useState<HeatmapStats | null>(null);
  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [builds, setBuilds] = useState<BuildCheck[]>([]);
  const [uptimeStats, setUptimeStats] = useState<UptimeStat[]>([]);
  const [buildsLoading, setBuildsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [projRes, actRes, blRes, healthRes, heatRes, svcRes, uptimeRes] = await Promise.all([
          fetch("/api/projects"),
          fetch("/api/activity"),
          fetch("/api/backlog"),
          fetch("/api/health"),
          fetch("/api/heatmap"),
          fetch("/api/services"),
          fetch("/api/services/history?hours=24"),
        ]);
        const projData = await projRes.json();
        const actData = await actRes.json();
        const blData = await blRes.json();
        const healthData = await healthRes.json();
        const heatData = await heatRes.json();
        const svcData = await svcRes.json();
        const uptimeData = await uptimeRes.json();
        setProjects(projData.projects);
        setActivity(actData.activity);
        setBacklog(blData.tasks || []);
        setBacklogStats({ total: blData.total || 0, completed: blData.completed || 0, remaining: blData.remaining || 0 });
        setHealth(healthData);
        setHeatmapDays(heatData.days || []);
        setHeatmapStats(heatData.stats || null);
        setServices(svcData.services || []);
        setUptimeStats(uptimeData.stats || []);
        setLastUpdated(new Date().toLocaleTimeString());
      } catch (e) {
        console.error("Failed to load:", e);
      } finally {
        setLoading(false);
      }
    }
    load();
    const interval = setInterval(load, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  const totalFiles = projects.reduce((s, p) => s + p.stats.files, 0);
  const totalLines = projects.reduce((s, p) => s + p.stats.lines, 0);
  const totalCommits = activity.length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-2xl text-gray-400 animate-pulse">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <header className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          Dev Dashboard
        </h1>
        <p className="text-gray-500 mt-1">
          Last updated: {lastUpdated} • {projects.length} projects
        </p>
      </header>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Projects" value={projects.length} icon="📁" />
        <StatCard label="Source Files" value={totalFiles} icon="📄" />
        <StatCard label="Lines of Code" value={totalLines} icon="💻" />
        <StatCard label="Recent Commits" value={totalCommits} icon="🔄" />
      </div>

      {/* Contribution Heatmap */}
      {heatmapDays.length > 0 && <ContributionHeatmap days={heatmapDays} stats={heatmapStats} />}

      {/* Service Monitor */}
      {services.length > 0 && <ServiceMonitor services={services} />}

      {/* Uptime History */}
      {uptimeStats.length > 0 && <UptimeHistory stats={uptimeStats} />}

      {/* Build Status */}
      <BuildStatusPanel builds={builds} loading={buildsLoading} onRefresh={async () => {
        setBuildsLoading(true);
        try {
          const res = await fetch("/api/build-status");
          const data = await res.json();
          setBuilds(data.builds || []);
        } catch {} finally { setBuildsLoading(false); }
      }} />

      {/* System Health */}
      {health && <HealthPanel health={health} />}

      {/* Backlog */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold text-gray-300">Backlog</h2>
          <div className="flex items-center gap-4 text-sm text-gray-500">
            <span className="text-green-400">{backlogStats.completed} done</span>
            <span className="text-yellow-400">{backlogStats.remaining} remaining</span>
            <div className="w-32 h-2 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-green-500 to-emerald-400 rounded-full transition-all"
                style={{ width: backlogStats.total ? `${(backlogStats.completed / backlogStats.total) * 100}%` : "0%" }}
              />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {backlog.filter(t => !t.done).map((task, i) => (
            <div key={i} className="bg-gray-900 rounded-lg border border-gray-800 px-4 py-3 flex items-start gap-3 hover:border-gray-700 transition-colors">
              <span className="text-yellow-500 mt-0.5">○</span>
              <div className="min-w-0 flex-1">
                <p className="text-gray-300 text-sm">{task.text}</p>
                <p className="text-xs text-gray-600 mt-1">{task.section}{task.project ? ` · ${task.project}` : ""}</p>
              </div>
            </div>
          ))}
          {backlog.filter(t => t.done).slice(0, 4).map((task, i) => (
            <div key={`done-${i}`} className="bg-gray-900/50 rounded-lg border border-gray-800/50 px-4 py-3 flex items-start gap-3 opacity-60">
              <span className="text-green-500 mt-0.5">✓</span>
              <div className="min-w-0 flex-1">
                <p className="text-gray-500 text-sm line-through">{task.text}</p>
                <p className="text-xs text-gray-700 mt-1">{task.section}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Project cards - 2 columns */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-semibold text-gray-300 mb-2">Projects</h2>
          {projects.map((project) => (
            <ProjectCard key={project.name} project={project} />
          ))}
        </div>

        {/* Activity feed - 1 column */}
        <div>
          <h2 className="text-xl font-semibold text-gray-300 mb-2">Recent Activity</h2>
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-3 max-h-[800px] overflow-y-auto">
            {activity.slice(0, 30).map((entry, i) => (
              <ActivityItem key={`${entry.hash}-${i}`} entry={entry} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ContributionHeatmap({ days, stats }: { days: HeatmapDay[]; stats: HeatmapStats | null }) {
  // Build weeks grid (columns = weeks, rows = days of week)
  // Start from the first Sunday before the earliest date
  const firstDate = new Date(days[0]?.date || new Date());
  const startDay = firstDate.getDay(); // 0=Sunday
  
  // Pad with empty days at the start to align to Sunday
  const paddedDays: (HeatmapDay | null)[] = Array(startDay).fill(null).concat(days);
  
  // Split into weeks (columns of 7)
  const weeks: (HeatmapDay | null)[][] = [];
  for (let i = 0; i < paddedDays.length; i += 7) {
    weeks.push(paddedDays.slice(i, i + 7));
  }
  // Pad last week
  const lastWeek = weeks[weeks.length - 1];
  while (lastWeek && lastWeek.length < 7) lastWeek.push(null);

  const maxCount = Math.max(1, ...days.map(d => d.count));
  
  function getColor(count: number): string {
    if (count === 0) return "bg-gray-800";
    const intensity = count / maxCount;
    if (intensity > 0.75) return "bg-green-400";
    if (intensity > 0.5) return "bg-green-500";
    if (intensity > 0.25) return "bg-green-600";
    return "bg-green-700/80";
  }

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];
  const months: { label: string; col: number }[] = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    const day = week.find(d => d !== null);
    if (day) {
      const m = new Date(day.date).getMonth();
      if (m !== lastMonth) {
        months.push({ label: new Date(day.date).toLocaleString("en", { month: "short" }), col: wi });
        lastMonth = m;
      }
    }
  });

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold text-gray-300">Contributions</h2>
        {stats && (
          <div className="flex gap-4 text-sm text-gray-500">
            <span><strong className="text-gray-300">{stats.totalCommits}</strong> commits</span>
            <span><strong className="text-gray-300">{stats.activeDays}</strong> active days</span>
            <span>🔥 <strong className="text-orange-400">{stats.currentStreak}</strong> day streak</span>
            <span>Best: <strong className="text-gray-300">{stats.longestStreak}</strong> days</span>
          </div>
        )}
      </div>
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 overflow-x-auto">
        {/* Month labels */}
        <div className="flex ml-8 mb-1">
          {months.map((m, i) => (
            <span
              key={i}
              className="text-xs text-gray-600"
              style={{ position: "relative", left: `${m.col * 14}px`, marginRight: i < months.length - 1 ? "0" : "0" }}
            >
              {m.label}
            </span>
          ))}
        </div>
        <div className="flex gap-0.5">
          {/* Day labels */}
          <div className="flex flex-col gap-0.5 mr-1">
            {dayLabels.map((label, i) => (
              <div key={i} className="w-6 h-[12px] flex items-center justify-end">
                <span className="text-[10px] text-gray-600">{label}</span>
              </div>
            ))}
          </div>
          {/* Weeks grid */}
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-0.5">
              {week.map((day, di) => (
                <div
                  key={di}
                  className={`w-[12px] h-[12px] rounded-sm ${day ? getColor(day.count) : "bg-transparent"} transition-colors`}
                  title={day ? `${day.date}: ${day.count} commit${day.count !== 1 ? "s" : ""}${day.count > 0 ? "\n" + Object.entries(day.projects).map(([p, c]) => `  ${p}: ${c}`).join("\n") : ""}` : ""}
                />
              ))}
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center gap-1 mt-2 ml-8">
          <span className="text-[10px] text-gray-600 mr-1">Less</span>
          <div className="w-[12px] h-[12px] rounded-sm bg-gray-800" />
          <div className="w-[12px] h-[12px] rounded-sm bg-green-700/80" />
          <div className="w-[12px] h-[12px] rounded-sm bg-green-600" />
          <div className="w-[12px] h-[12px] rounded-sm bg-green-500" />
          <div className="w-[12px] h-[12px] rounded-sm bg-green-400" />
          <span className="text-[10px] text-gray-600 ml-1">More</span>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: string }) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 hover:border-gray-700 transition-colors">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-2xl font-bold text-gray-100">{value.toLocaleString()}</p>
        </div>
        <span className="text-3xl">{icon}</span>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const borderColor = PROJECT_COLORS[project.name] || "border-l-gray-500";
  const statusStyle = STATUS_COLORS[project.status] || STATUS_COLORS.unknown;

  return (
    <div
      className={`bg-gray-900 rounded-xl border border-gray-800 border-l-4 ${borderColor} p-5 hover:border-gray-700 transition-all hover:shadow-lg hover:shadow-black/20`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{project.icon}</span>
          <div>
            <h3 className="text-lg font-semibold text-gray-100">{project.name}</h3>
            <p className="text-sm text-gray-400">{project.description}</p>
          </div>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full border ${statusStyle}`}>
          {project.status}
        </span>
      </div>

      {/* Tech tags */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {project.tech.map((t) => (
          <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700">
            {t}
          </span>
        ))}
      </div>

      {/* Stats */}
      <div className="flex gap-6 text-sm text-gray-500 mb-3">
        <span>{project.stats.files} files</span>
        <span>{project.stats.lines.toLocaleString()} lines</span>
        <span>Last commit: {project.stats.lastCommit}</span>
      </div>

      {/* Recent commits */}
      {project.recentCommits.length > 0 && (
        <div className="border-t border-gray-800 pt-3 mt-3">
          <p className="text-xs text-gray-600 mb-1.5">Recent commits</p>
          <div className="space-y-1">
            {project.recentCommits.slice(0, 3).map((c) => (
              <div key={c.hash} className="flex items-center gap-2 text-sm">
                <code className="text-xs text-gray-600 font-mono">{c.hash}</code>
                <span className="text-gray-400 truncate flex-1">{c.message}</span>
                <span className="text-xs text-gray-600 whitespace-nowrap">{c.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick link */}
      {project.port && (
        <div className="mt-3 pt-3 border-t border-gray-800">
          <a
            href={`http://localhost:${project.port}`}
            target="_blank"
            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            → localhost:{project.port}
          </a>
        </div>
      )}
    </div>
  );
}

function BuildStatusPanel({ builds, loading, onRefresh }: { builds: BuildCheck[]; loading: boolean; onRefresh: () => void }) {
  const statusIcon = { pass: "✅", fail: "❌", warn: "⚠️", skip: "⏭️" };
  const statusColor = { pass: "text-green-400", fail: "text-red-400", warn: "text-yellow-400", skip: "text-gray-400" };

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold text-gray-300">Build Status</h2>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="text-sm px-4 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 hover:border-gray-600 transition-colors disabled:opacity-50"
        >
          {loading ? "Running checks..." : "Run Checks"}
        </button>
      </div>
      {builds.length === 0 && !loading ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 text-center text-gray-500 text-sm">
          Click &quot;Run Checks&quot; to verify builds across all projects
        </div>
      ) : loading && builds.length === 0 ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 text-center text-gray-400 animate-pulse">
          Running compilation &amp; lint checks...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {builds.map((build) => (
            <div key={build.name} className={`bg-gray-900 rounded-xl border ${build.overall === "fail" ? "border-red-800" : "border-gray-800"} p-4`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{build.icon}</span>
                  <span className="font-medium text-gray-200">{build.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">{(build.durationMs / 1000).toFixed(1)}s</span>
                  <span>{statusIcon[build.overall]}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                {build.checks.map((check, i) => (
                  <div key={i}>
                    <div className="flex items-center justify-between text-sm">
                      <span className={statusColor[check.status]}>
                        {statusIcon[check.status]} {check.name}
                      </span>
                      <span className="text-xs text-gray-600">{(check.durationMs / 1000).toFixed(1)}s</span>
                    </div>
                    {check.message && (
                      <p className="text-xs text-red-400/70 mt-0.5 pl-6 truncate">{check.message}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ServiceMonitor({ services }: { services: ServiceStatus[] }) {
  const upCount = services.filter(s => s.status === "up").length;
  const allUp = upCount === services.length;

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold text-gray-300">Services</h2>
        <span className={`text-sm px-3 py-1 rounded-full border ${allUp ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-yellow-500/10 text-yellow-400 border-yellow-500/30"}`}>
          {allUp ? "All operational" : `${upCount}/${services.length} up`}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {services.map((svc) => {
          const statusConfig = {
            up: { color: "bg-green-500", ring: "ring-green-500/20", text: "text-green-400", label: "Operational" },
            degraded: { color: "bg-yellow-500", ring: "ring-yellow-500/20", text: "text-yellow-400", label: "Degraded" },
            down: { color: "bg-red-500", ring: "ring-red-500/20", text: "text-red-400", label: "Down" },
          }[svc.status];

          return (
            <div key={svc.name} className="bg-gray-900 rounded-xl border border-gray-800 p-4 hover:border-gray-700 transition-colors">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{svc.icon}</span>
                  <span className="font-medium text-gray-200">{svc.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${statusConfig.color} ring-4 ${statusConfig.ring} animate-pulse`} />
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className={statusConfig.text}>{statusConfig.label}</span>
                <div className="flex items-center gap-3 text-gray-500">
                  {svc.responseMs !== null && (
                    <span className={svc.responseMs > 1000 ? "text-yellow-400" : "text-gray-500"}>
                      {svc.responseMs}ms
                    </span>
                  )}
                  <a href={svc.url} target="_blank" className="text-blue-400 hover:text-blue-300 text-xs">
                    :{svc.port}
                  </a>
                </div>
              </div>
              {svc.error && (
                <p className="text-xs text-red-400/70 mt-2 truncate">{svc.error}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ResourceBar({ label, percent, color, detail }: { label: string; percent: number; color: string; detail: string }) {
  const barColor = percent > 90 ? "bg-red-500" : percent > 70 ? "bg-yellow-500" : color;
  return (
    <div className="flex-1">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-400">{label}</span>
        <span className="text-xs text-gray-500">{detail}</span>
      </div>
      <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
        <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className="text-xs text-gray-600 mt-0.5">{percent}%</p>
    </div>
  );
}

function HealthPanel({ health }: { health: HealthData }) {
  const { system, resources, git, network } = health;
  
  return (
    <div className="mb-8">
      <h2 className="text-xl font-semibold text-gray-300 mb-3">System Health</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Resources */}
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-300">📊 Resources</h3>
            <span className="text-xs text-gray-600">{system.hostname} • {system.uptime.display} uptime</span>
          </div>
          <div className="flex gap-6">
            <ResourceBar
              label="CPU"
              percent={resources.cpu.percentUsed}
              color="bg-blue-500"
              detail={`${resources.cpu.load1} / ${resources.cpu.cores} cores`}
            />
            <ResourceBar
              label="Memory"
              percent={resources.memory.percentUsed}
              color="bg-purple-500"
              detail={`${resources.memory.used} / ${resources.memory.total}`}
            />
            {resources.disk && (
              <ResourceBar
                label="Disk"
                percent={resources.disk.percentUsed}
                color="bg-emerald-500"
                detail={`${resources.disk.used} / ${resources.disk.total}`}
              />
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-800 flex gap-4 text-xs text-gray-500">
            <span>{system.platform}</span>
            <span>{system.arch}</span>
            <span>Node {system.nodeVersion}</span>
          </div>
        </div>

        {/* Git Status */}
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-300">🔀 Git Status</h3>
            {network.activePorts.length > 0 && (
              <span className="text-xs text-gray-600">
                Ports: {network.activePorts.map(p => p.port).join(", ")}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {Object.entries(git).map(([name, status]) => {
              if (!status) return null;
              return (
                <div key={name} className="flex items-center gap-3 text-sm">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${status.clean ? "bg-green-500" : "bg-yellow-500"}`} />
                  <span className="text-gray-300 font-medium w-40 truncate">{name}</span>
                  <code className="text-xs text-gray-600">{status.branch}</code>
                  {status.modified > 0 && (
                    <span className="text-xs text-yellow-400">{status.modified} changed</span>
                  )}
                  {status.ahead > 0 && (
                    <span className="text-xs text-blue-400">↑{status.ahead}</span>
                  )}
                  {status.behind > 0 && (
                    <span className="text-xs text-orange-400">↓{status.behind}</span>
                  )}
                  {status.clean && status.ahead === 0 && status.behind === 0 && (
                    <span className="text-xs text-green-600">✓ clean</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function UptimeHistory({ stats }: { stats: UptimeStat[] }) {
  function formatDuration(ms: number): string {
    if (ms < 60000) return `${Math.round(ms / 1000)}s`;
    if (ms < 3600000) return `${Math.round(ms / 60000)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  }

  function getUptimeColor(pct: number): string {
    if (pct >= 99.9) return "text-green-400";
    if (pct >= 99) return "text-green-500";
    if (pct >= 95) return "text-yellow-400";
    return "text-red-400";
  }

  // Build a 24-slot bar (one per hour) for each service
  function buildHourlyBar(stat: UptimeStat) {
    const now = Date.now();
    const slots: { hour: number; status: "up" | "down" | "degraded" | "unknown" }[] = [];

    for (let i = 23; i >= 0; i--) {
      const slotStart = now - (i + 1) * 3600000;
      const slotEnd = now - i * 3600000;

      // Find timeline entries in this window
      const relevant = stat.timeline.filter(
        (t) => t.timestamp >= slotStart && t.timestamp < slotEnd
      );

      if (relevant.length === 0) {
        // Use the last known status before this slot
        const before = stat.timeline
          .filter((t) => t.timestamp < slotStart)
          .sort((a, b) => b.timestamp - a.timestamp)[0];
        slots.push({
          hour: 23 - i,
          status: before ? (before.status as "up" | "down" | "degraded") : "unknown",
        });
      } else {
        // If any down in this hour, mark down; any degraded, mark degraded; else up
        const hasDown = relevant.some((r) => r.status === "down");
        const hasDegraded = relevant.some((r) => r.status === "degraded");
        slots.push({
          hour: 23 - i,
          status: hasDown ? "down" : hasDegraded ? "degraded" : "up",
        });
      }
    }
    return slots;
  }

  const slotColors = {
    up: "bg-green-500",
    degraded: "bg-yellow-500",
    down: "bg-red-500",
    unknown: "bg-gray-700",
  };

  return (
    <div className="mb-8">
      <h2 className="text-xl font-semibold text-gray-300 mb-3">Uptime — Last 24 Hours</h2>
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-4">
        {stats.map((stat) => {
          const slots = buildHourlyBar(stat);
          return (
            <div key={stat.service}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium text-gray-300">{stat.service}</span>
                <div className="flex items-center gap-4 text-xs">
                  <span className={getUptimeColor(stat.uptimePercent)}>
                    {stat.uptimePercent}% uptime
                  </span>
                  <span className="text-gray-500">avg {stat.avgResponseMs}ms</span>
                  {stat.outages.length > 0 && (
                    <span className="text-red-400">
                      {stat.outages.length} outage{stat.outages.length !== 1 ? "s" : ""} (
                      {formatDuration(stat.outages.reduce((s, o) => s + o.duration, 0))} total)
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-0.5">
                {slots.map((slot, i) => (
                  <div
                    key={i}
                    className={`flex-1 h-6 rounded-sm ${slotColors[slot.status]} opacity-80 hover:opacity-100 transition-opacity`}
                    title={`${slot.hour}h ago — ${slot.status}`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
                <span>24h ago</span>
                <span>Now</span>
              </div>
            </div>
          );
        })}
        {/* Legend */}
        <div className="flex items-center gap-3 pt-2 border-t border-gray-800">
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-green-500" /><span className="text-[10px] text-gray-500">Up</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-yellow-500" /><span className="text-[10px] text-gray-500">Degraded</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-red-500" /><span className="text-[10px] text-gray-500">Down</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-gray-700" /><span className="text-[10px] text-gray-500">No data</span></div>
        </div>
      </div>
    </div>
  );
}

function ActivityItem({ entry }: { entry: ActivityEntry }) {
  const color = PROJECT_COLORS[entry.project]?.replace("border-l-", "text-") || "text-gray-400";

  return (
    <div className="flex gap-3 text-sm">
      <div className="flex-shrink-0 w-2 h-2 mt-2 rounded-full bg-gray-700" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-medium ${color}`}>{entry.project}</span>
          <code className="text-xs text-gray-600 font-mono">{entry.hash}</code>
          <span className="text-xs text-gray-600 ml-auto whitespace-nowrap">{entry.date}</span>
        </div>
        <p className="text-gray-400 truncate">{entry.message}</p>
      </div>
    </div>
  );
}
