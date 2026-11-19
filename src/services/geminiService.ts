export interface AskPresentiMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface PresentiAttendanceSummary {
  memberName: string;
  department: string;
  status: string;
  punchedAt: string;
  verificationMethod: string;
  signedOutAt?: string;
}

export interface PresentiAIContext {
  organizationName: string;
  branchName?: string;
  dateLabel: string;
  totalCheckedIn: number;
  onTimeCount: number;
  lateCount: number;
  signedOutCount: number;
  totalWorkforceCount?: number;
  departments: string[];
  records: PresentiAttendanceSummary[];
}

const GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
];

function getGeminiApiKey(): string {
  return (import.meta.env.VITE_GEMINI_API_KEY || "").trim();
}

function buildContextSnapshot(ctx: PresentiAIContext): string {
  const deptCounts: Record<string, { total: number; onTime: number; late: number }> = {};
  for (const r of ctx.records) {
    const d = r.department || "General";
    if (!deptCounts[d]) deptCounts[d] = { total: 0, onTime: 0, late: 0 };
    deptCounts[d].total += 1;
    if (r.status === "LATE") deptCounts[d].late += 1;
    else deptCounts[d].onTime += 1;
  }

  const punctualityPct =
    ctx.totalCheckedIn > 0
      ? Math.round((ctx.onTimeCount / ctx.totalCheckedIn) * 100)
      : 100;

  const recentList = ctx.records.slice(0, 60).map((r) => ({
    name: r.memberName,
    dept: r.department,
    status: r.status || "ON_TIME",
    time: r.punchedAt ? new Date(r.punchedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "N/A",
    method: r.verificationMethod,
    signedOut: Boolean(r.signedOutAt),
  }));

  return JSON.stringify({
    organization: ctx.organizationName,
    branch: ctx.branchName || "Main Campus",
    date: ctx.dateLabel,
    hasAnyPunchesToday: ctx.totalCheckedIn > 0,
    metrics: {
      totalCheckedIn: ctx.totalCheckedIn,
      onTime: ctx.onTimeCount,
      late: ctx.lateCount,
      signedOut: ctx.signedOutCount,
      punctualityRatePercent: punctualityPct,
      registeredWorkforce: ctx.totalWorkforceCount ?? "Unknown",
    },
    configuredDepartments: ctx.departments,
    departmentBreakdown: deptCounts,
    attendanceRecords: recentList,
  });
}

function buildLocalWebFallback(question: string, ctx: PresentiAIContext): string {
  const q = question.toLowerCase();
  const org = ctx.organizationName || "your organization";

  if (
    /\b(who|what)\s+(are|can)\s+(you|u)\b/i.test(q) ||
    /\b(what\s+do\s+you\s+do|what\s+is\s+presenti|tell\s+me\s+about\s+yourself)\b/i.test(q)
  ) {
    return `I'm Presenti AI, your workforce intelligence assistant for ${org}.`;
  }

  if (/^(hi+|hello+|he+y+|good morning|good afternoon|good evening)\b/.test(q.trim())) {
    return `Hello! How can I help you today?`;
  }

  if (q.includes("brief") || q.includes("summary") || q.includes("report")) {
    if (ctx.totalCheckedIn === 0) {
      return `Daily Briefing — ${org} (${ctx.dateLabel})\n• 0 check-ins recorded today.\n• Attendance feed is live and waiting for the first clock-in.`;
    }
    const rate = Math.round((ctx.onTimeCount / ctx.totalCheckedIn) * 100);
    return `Daily Briefing — ${org} (${ctx.dateLabel})\n• Checked In: ${ctx.totalCheckedIn} (${rate}% on time)\n• On Time: ${ctx.onTimeCount} | Late: ${ctx.lateCount} | Signed Out: ${ctx.signedOutCount}`;
  }

  if (q.includes("late")) {
    if (ctx.totalCheckedIn === 0) {
      return `0 employees have checked in today for ${org}, so there is no attendance data yet.`;
    }
    const lateList = ctx.records.filter((r) => r.status === "LATE");
    if (lateList.length === 0) {
      return `All ${ctx.totalCheckedIn} checked-in employees arrived on time today!`;
    }
    return `Late arrivals today (${lateList.length}):\n` +
      lateList.slice(0, 20).map((r) => `• ${r.memberName} (${r.department || "General"})`).join("\n");
  }

  if (q.includes("department") || q.includes("turnout")) {
    if (ctx.totalCheckedIn === 0) {
      return `0 employees have checked in today for ${org} across ${ctx.departments.length} configured departments.`;
    }
    const counts: Record<string, number> = {};
    for (const r of ctx.records) {
      const d = r.department || "General";
      counts[d] = (counts[d] || 0) + 1;
    }
    return `Department turnout today:\n` +
      Object.entries(counts).map(([d, c]) => `• ${d}: ${c} checked in`).join("\n");
  }

  if (/\b(registered|worker|workers|staff|member|members|employee|employees|person|persons|people|workforce|headcount|enrolled)\b/i.test(q)) {
    const count = ctx.totalWorkforceCount ?? 0;
    if (count === 0) {
      return `**${org}** currently has **0 registered workers**. Workers can join using your organization code.`;
    }
    return `**${org}** has **${count} registered worker${count === 1 ? "" : "s"}** (${ctx.totalCheckedIn} checked in today).`;
  }

  if (/\b(how many|checked in|check-in|present|on time|punctual|today|attendance|status|stats)\b/i.test(q)) {
    const count = ctx.totalWorkforceCount ?? 0;
    if (ctx.totalCheckedIn === 0) {
      return `**0 check-ins** recorded today for **${org}** out of **${count} registered staff**.`;
    }
    const rate = Math.round((ctx.onTimeCount / ctx.totalCheckedIn) * 100);
    return `**${org}** today:\n• Checked In: **${ctx.totalCheckedIn}** of **${count}** (${rate}% on time)\n• On Time: **${ctx.onTimeCount}** | Late: **${ctx.lateCount}**`;
  }

  return `I can help with ${org}'s attendance, punctuality, department turnout, or general leadership questions. Could you rephrase that or tap one of the quick chips above?`;
}

async function callGemini(
  systemInstruction: string,
  prompt: string,
  fallbackText: string
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return fallbackText;
  }

  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const isGemma = model.startsWith("gemma-");
    const payload = isGemma
      ? {
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemInstruction}\n\n${prompt}` }],
            },
          ],
          generationConfig: { temperature: 0.3, maxOutputTokens: 600 },
        }
      : {
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 600 },
        };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        continue;
      }

      const text =
        data?.candidates?.[0]?.content?.parts
          ?.filter((p: { thought?: boolean; text?: string }) => !p.thought && Boolean(p.text))
          .map((p: { text?: string }) => p.text || "")
          .join("")
          .trim() || "";

      if (text) {
        return text;
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return fallbackText;
}

export async function askPresentiAI(
  question: string,
  context: PresentiAIContext,
  history: AskPresentiMessage[] = []
): Promise<string> {
  const cleanQ = question.trim().toLowerCase();

  // Instant 0ms fast-path for simple greetings, identity questions, or empty-day quick checks
  if (
    /^(hi+|hello+|he+y+|good morning|good afternoon|good evening)[!.\s]*$/i.test(cleanQ) ||
    /\b(who|what)\s+are\s+you\b/i.test(cleanQ) ||
    (context.totalCheckedIn === 0 &&
      /\b(late|department|turnout|hasn't|not checked|absent|missing)\b/i.test(cleanQ))
  ) {
    return buildLocalWebFallback(question, context);
  }

  const systemInstruction = `You are Presenti AI, an intelligent, friendly, all-round assistant for "${context.organizationName}".
- Do NOT introduce yourself (do not say "I am Presenti AI for...") unless the user specifically asks who or what you are. Just answer their question or greeting directly.
- You can answer ANY question naturally: greetings, general advice, HR/leadership tips, how Presenti works (Wi-Fi BSSID anchors, GPS geofencing, biometrics, executive reports), or live attendance analytics.
- When asked about attendance, late arrivals, departments, or staff, use the live telemetry below accurately.
- If "hasAnyPunchesToday" is false (0 check-ins today), state clearly that 0 check-ins have been recorded today for ${context.organizationName} yet.
- Never invent employee names or punch counts. Keep responses crisp and scannable.`;

  const recentHistory = history
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Admin" : "Presenti AI"}: ${m.content}`)
    .join("\n");

  const prompt = `LIVE ATTENDANCE TELEMETRY:
${buildContextSnapshot(context)}

${recentHistory ? `RECENT CONVERSATION:\n${recentHistory}\n\n` : ""}USER MESSAGE:
${question}`;

  return callGemini(systemInstruction, prompt, buildLocalWebFallback(question, context));
}

export async function generateExecutiveBriefing(context: PresentiAIContext): Promise<string> {
  const systemInstruction = `You are Presenti AI, an executive workforce intelligence analyst.
Generate a crisp, high-impact daily attendance briefing for "${context.organizationName}" formatted cleanly for leadership and WhatsApp.
If 0 check-ins are recorded today, state that clearly. Strictly use ONLY the numbers and names from the telemetry.`;

  const prompt = `Generate today's Executive Attendance Briefing from this live data:\n${buildContextSnapshot(
    context
  )}`;

  return callGemini(systemInstruction, prompt, buildLocalWebFallback("briefing", context));
}
