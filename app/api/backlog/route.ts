import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const WORKSPACE = process.env.WORKSPACE || path.resolve(process.cwd(), "..");

interface BacklogTask {
  text: string;
  done: boolean;
  project?: string;
  section: string;
}

export async function GET() {
  const backlogPath = path.join(WORKSPACE, "BACKLOG.md");
  
  if (!fs.existsSync(backlogPath)) {
    return NextResponse.json({ tasks: [], raw: "" });
  }

  const content = fs.readFileSync(backlogPath, "utf-8");
  const tasks: BacklogTask[] = [];
  let currentSection = "";

  for (const line of content.split("\n")) {
    // Track sections
    if (line.startsWith("### ") || line.startsWith("## ")) {
      currentSection = line.replace(/^#+\s*/, "").trim();
      continue;
    }

    // Skip archive
    if (currentSection.toLowerCase().startsWith("archive") || currentSection.toLowerCase().startsWith("how this")) continue;

    // Parse task lines
    const taskMatch = line.match(/^-\s*\[([ xX])\]\s*(.*)/);
    if (taskMatch) {
      const done = taskMatch[1] !== " ";
      let text = taskMatch[2].replace(/\*\*/g, "").trim();
      
      // Extract project hint
      let project: string | undefined;
      if (currentSection.includes("Research Explorer")) project = "research-explorer";
      else if (currentSection.includes("BidScout")) project = "bidscout";
      else if (currentSection.includes("LesikRSPSSuite")) project = "LesikRSPSSuite";
      
      // Clean up shipped markers for display
      const shipped = text.includes("✅ SHIPPED");
      if (shipped) {
        text = text.replace(/—\s*✅ SHIPPED.*$/, "").trim();
      }
      
      tasks.push({ text, done, project, section: currentSection });
    }
  }

  // Count stats
  const total = tasks.length;
  const completed = tasks.filter(t => t.done).length;
  const remaining = total - completed;

  return NextResponse.json({ tasks, total, completed, remaining });
}
