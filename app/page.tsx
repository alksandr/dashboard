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
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [projRes, actRes, blRes] = await Promise.all([
          fetch("/api/projects"),
          fetch("/api/activity"),
          fetch("/api/backlog"),
        ]);
        const projData = await projRes.json();
        const actData = await actRes.json();
        const blData = await blRes.json();
        setProjects(projData.projects);
        setActivity(actData.activity);
        setBacklog(blData.tasks || []);
        setBacklogStats({ total: blData.total || 0, completed: blData.completed || 0, remaining: blData.remaining || 0 });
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
