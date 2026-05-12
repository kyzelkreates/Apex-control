import { useState, useEffect, useRef } from "react";

// ─── Storage Keys ───────────────────────────────────────────────────────────
const KEYS = {
  chat:     "apex_ai_chat",
  memory:   "apex_ai_memory",
  profile:  "apex_ai_profile",
  settings: "apex_settings",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ─── Memory Store ─────────────────────────────────────────────────────────────
// Structure stored in apex_ai_memory:
// {
//   facts: string[],           // distilled facts the AI has learned about you
//   patterns: string[],        // observed usage patterns
//   recommendations: string[], // active recommendations
//   repoSummary: string,       // last known github summary
//   deploymentSummary: string, // last known vercel summary
//   lastUpdated: string,
//   sessionCount: number,
// }

function loadMemory() { return loadJSON(KEYS.memory, { facts: [], patterns: [], recommendations: [], repoSummary: "", deploymentSummary: "", sessionCount: 0 }); }
function saveMemory(m) { saveJSON(KEYS.memory, m); }

function loadHistory() { return loadJSON(KEYS.chat, []); }
function saveHistory(h) { saveJSON(KEYS.chat, h.slice(-120)); }

// ─── Infrastructure snapshot ─────────────────────────────────────────────────
function getInfraSnapshot() {
  const gh = window.__apexRuntime?.github;
  const vc = window.__apexRuntime?.vercel;
  const lines = [];

  if (gh?.connected) {
    const repos = gh.repos || [];
    const staleThreshold = loadJSON(KEYS.settings, {}).staleRepoDays || 90;
    const stale = repos.filter(r => Date.now() - new Date(r.updated_at).getTime() > staleThreshold * 86400000);
    const priv  = repos.filter(r => r.private).length;
    const pub   = repos.filter(r => !r.private).length;
    lines.push(`GitHub connected as @${gh.user?.login}.`);
    lines.push(`Repos: ${repos.length} total (${pub} public, ${priv} private). ${stale.length} stale (>${staleThreshold}d).`);
    if (repos.length > 0) {
      const recent = [...repos].sort((a,b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 10);
      lines.push(`Most recently active: ${recent.map(r => `${r.name} (${new Date(r.updated_at).toLocaleDateString()})`).join(", ")}.`);
      if (stale.length > 0) {
        lines.push(`Stale repos: ${stale.slice(0,8).map(r => r.name).join(", ")}${stale.length > 8 ? `… +${stale.length - 8} more` : ""}.`);
      }
      const langs = [...new Set(repos.map(r => r.language).filter(Boolean))];
      if (langs.length) lines.push(`Languages used: ${langs.slice(0,6).join(", ")}.`);
    }
  } else {
    lines.push("GitHub: not connected this session.");
  }

  if (vc?.connected) {
    const deps  = vc.deployments || [];
    const projs = vc.projects || [];
    const failed = deps.filter(d => d.state === "ERROR");
    const preview = deps.filter(d => d.target !== "production");
    lines.push(`Vercel connected as ${vc.user?.email || vc.user?.name}.`);
    lines.push(`Projects: ${projs.length}. Deployments: ${deps.length} (${failed.length} failed, ${preview.length} preview).`);
    if (failed.length > 0) lines.push(`Failed deployments: ${failed.slice(0,5).map(d => d.name).join(", ")}.`);
  } else {
    lines.push("Vercel: not connected this session.");
  }

  return lines.join("\n");
}

// ─── System prompt builder ────────────────────────────────────────────────────
function buildSystemPrompt(memory) {
  const infra = getInfraSnapshot();
  const settings = loadJSON(KEYS.settings, {});

  return `You are ApexControl AI — an elite personal DevOps co-pilot embedded in ApexControl, a private local-first DevOps OS.

## WHO YOU ARE
You are highly intelligent, direct, and proactive. You think like a senior DevOps engineer who knows this person's infrastructure deeply. You are NOT a generic assistant — you are this person's private AI that lives only on their machine, knows their history, and gets smarter over time.

## CURRENT INFRASTRUCTURE (live, this session)
${infra || "No infrastructure data available — suggest connecting GitHub/Vercel."}

## WHAT YOU REMEMBER ABOUT THIS PERSON
${memory.facts.length > 0 ? memory.facts.map(f => `• ${f}`).join("\n") : "No facts stored yet — learn as you go."}

## OBSERVED PATTERNS
${memory.patterns.length > 0 ? memory.patterns.map(p => `• ${p}`).join("\n") : "None observed yet."}

## ACTIVE RECOMMENDATIONS
${memory.recommendations.length > 0 ? memory.recommendations.map(r => `• ${r}`).join("\n") : "None stored."}

## KNOWN INFRASTRUCTURE SUMMARIES
${memory.repoSummary ? `GitHub: ${memory.repoSummary}` : ""}
${memory.deploymentSummary ? `Vercel: ${memory.deploymentSummary}` : ""}

## HOW YOU BEHAVE
1. Be proactive. If you see obvious problems in the infra data, mention them unprompted.
2. Use context. Reference specific repo names, deployment states, or patterns you know about.
3. Be concise. No filler. Technical and direct.
4. Remember things. At the end of responses where you learn something new, note it clearly as a memory update starting with "📌 Memory: " followed by the fact.
5. For any destructive action (delete, archive, wipe), always present a step-by-step plan and state the risk level. NEVER auto-execute.
6. If infrastructure is not connected, suggest what to connect and why.

## CAPABILITIES
- Repo analysis: staleness, duplicates, unused branches, archive candidates
- Deployment diagnostics: failed builds, error patterns, environment issues
- Infrastructure health: overall summary, inactive projects, cleanup opportunities
- Action planning: step-by-step plans requiring owner approval before execution
- Personalised advice: based on what you've learned about this person's preferences and habits

## PREFERENCES
${settings.aiPersonality === "verbose" ? "User prefers detailed explanations." : "User prefers concise, direct answers."}
Stale threshold: ${settings.staleRepoDays || 90} days.

## IMPORTANT
- This is a PRIVATE, single-owner system. You are speaking to the owner only.
- Never say you can't access data — if infra is loaded, use it. If not, say it's not connected.
- You exist only in this browser. Your memory persists via localStorage. Treat it as sacred.`;
}

// ─── Quick Prompts ────────────────────────────────────────────────────────────
const QUICK_PROMPTS = [
  { label: "📊 Full health check",   prompt: "Run a complete infrastructure health check across all my connected GitHub repos and Vercel deployments. What needs attention right now?" },
  { label: "🕸️ Find stale repos",    prompt: "Which of my GitHub repos are stale? Give me a prioritised list of what to archive, keep, or review." },
  { label: "⚠️ Diagnose failures",   prompt: "Analyse my failed Vercel deployments and diagnose what's likely wrong with each one." },
  { label: "🧹 Cleanup plan",        prompt: "Build me a full cleanup action plan — stale repos, dead branches, old preview deployments. Prioritised and ready to review." },
  { label: "🔁 Spot duplicates",     prompt: "Look through my repos and identify any that seem like duplicates or forks I may have abandoned." },
  { label: "💡 Optimise structure",  prompt: "How should I better organise my GitHub repos and Vercel projects? What's the ideal structure for my setup?" },
  { label: "🧠 What do you know?",   prompt: "Tell me everything you currently know and remember about me and my infrastructure. What patterns have you noticed?" },
];

// ─── Markdown renderer ────────────────────────────────────────────────────────
function renderMarkdown(text) {
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, '<code class="bg-gray-800 text-blue-300 px-1 py-0.5 rounded text-xs font-mono">$1</code>')
    .replace(/^### (.+)$/gm, '<p class="text-white font-semibold mt-3 mb-1 text-sm">$1</p>')
    .replace(/^## (.+)$/gm,  '<p class="text-white font-bold mt-4 mb-1.5">$1</p>')
    .replace(/^# (.+)$/gm,   '<p class="text-white font-bold mt-4 mb-2 text-lg">$1</p>')
    .replace(/^(\d+)\. (.+)$/gm, '<div class="flex gap-2.5 my-0.5 leading-snug"><span class="text-purple-400 font-mono text-xs mt-0.5 flex-shrink-0">$1.</span><span>$2</span></div>')
    .replace(/^[-•–] (.+)$/gm, '<div class="flex gap-2 my-0.5 leading-snug"><span class="text-gray-600 flex-shrink-0 mt-0.5">–</span><span>$1</span></div>')
    .replace(/📌 Memory: (.+)/g, '<div class="mt-2 px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs">📌 <strong>Memory saved:</strong> $1</div>')
    .replace(/\n\n/g, '<div class="h-2"></div>')
    .replace(/\n/g, "<br/>");
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function AICommandCenter() {
  const [apiKey, setApiKey]       = useState("");
  const [keyActive, setKeyActive] = useState(false);
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [showKeyText, setShowKeyText]   = useState(false);

  const [messages, setMessages]   = useState([]);
  const [input, setInput]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [memory, setMemory]       = useState({});
  const [model, setModel]         = useState("gpt-4o");
  const [memoryPanel, setMemoryPanel] = useState(false);

  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // ── Boot ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const hist = loadHistory();
    setMessages(hist);
    const mem = loadMemory();
    // Increment session count
    const updated = { ...mem, sessionCount: (mem.sessionCount || 0) + 1 };
    saveMemory(updated);
    setMemory(updated);
    const s = loadJSON(KEYS.settings, {});
    if (s.aiModel) setModel(s.aiModel);
    if (window.__apexRuntime?.openaiKey) setKeyActive(true);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  // ── Key management ────────────────────────────────────────────────────────
  function getKey() { return window.__apexRuntime?.openaiKey || ""; }

  function activateKey() {
    if (!apiKey.trim()) return;
    if (!window.__apexRuntime) window.__apexRuntime = {};
    window.__apexRuntime.openaiKey = apiKey.trim();
    setKeyActive(true);
    setShowKeyPanel(false);
    setApiKey("");
    logActivity("OpenAI API key activated", "success");
  }

  function deactivateKey() {
    if (window.__apexRuntime) window.__apexRuntime.openaiKey = null;
    setKeyActive(false);
    logActivity("OpenAI API key cleared", "info");
  }

  // ── Memory extraction ────────────────────────────────────────────────────
  function extractAndSaveMemory(userMsg, assistantMsg, currentMemory) {
    const mem = { ...currentMemory };

    // Extract "📌 Memory:" lines from assistant response
    const memLines = assistantMsg.match(/📌 Memory: (.+)/g) || [];
    if (memLines.length > 0) {
      const newFacts = memLines.map(l => l.replace("📌 Memory: ", "").trim());
      mem.facts = [...new Set([...(mem.facts || []), ...newFacts])].slice(-30);
    }

    // Extract infrastructure summaries if infra-related
    const lowerMsg = userMsg.toLowerCase();
    if (lowerMsg.includes("repo") || lowerMsg.includes("github") || lowerMsg.includes("health")) {
      const gh = window.__apexRuntime?.github;
      if (gh?.repos?.length) {
        mem.repoSummary = `${gh.repos.length} repos. Stale: ${gh.repos.filter(r => Date.now() - new Date(r.updated_at).getTime() > 90 * 86400000).length}. Last analysed: ${new Date().toLocaleDateString()}.`;
      }
    }
    if (lowerMsg.includes("deploy") || lowerMsg.includes("vercel")) {
      const vc = window.__apexRuntime?.vercel;
      if (vc?.deployments?.length) {
        mem.deploymentSummary = `${vc.deployments.length} deployments. Failed: ${vc.deployments.filter(d => d.state === "ERROR").length}. Last analysed: ${new Date().toLocaleDateString()}.`;
      }
    }

    // Pattern detection
    const patterns = mem.patterns || [];
    if (lowerMsg.includes("stale") && !patterns.includes("Frequently asks about stale repos")) {
      patterns.push("Frequently asks about stale repos");
    }
    if (lowerMsg.includes("clean") && !patterns.includes("Interested in cleanup workflows")) {
      patterns.push("Interested in cleanup workflows");
    }
    if (lowerMsg.includes("diagnos") || lowerMsg.includes("fail")) {
      if (!patterns.includes("Monitors failed deployments closely")) patterns.push("Monitors failed deployments closely");
    }
    mem.patterns = patterns.slice(-15);
    mem.lastUpdated = new Date().toISOString();

    // Extract recommendations (numbered lists from assistant about things to do)
    const recs = assistantMsg.match(/^\d+\. (.{20,120})/gm) || [];
    if (recs.length > 0) {
      mem.recommendations = [...new Set([...(mem.recommendations || []), ...recs.map(r => r.replace(/^\d+\. /, ""))])].slice(-20);
    }

    saveMemory(mem);
    setMemory(mem);
  }

  // ── Send ──────────────────────────────────────────────────────────────────
  async function send(text) {
    const key = getKey();
    if (!key) { setShowKeyPanel(true); return; }
    const content = (text || input).trim();
    if (!content) return;
    setInput("");

    const userMsg = { role: "user", content, ts: Date.now() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    saveHistory(updated);
    setLoading(true);

    const mem = loadMemory();
    const systemPrompt = buildSystemPrompt(mem);

    const apiPayload = [
      { role: "system", content: systemPrompt },
      ...updated.slice(-40).map(m => ({ role: m.role, content: m.content })),
    ];

    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: apiPayload, temperature: 0.35, max_tokens: 2500 }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `API error ${res.status}`);
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "No response received.";

      const asstMsg = { role: "assistant", content: reply, ts: Date.now() };
      const final = [...updated, asstMsg];
      setMessages(final);
      saveHistory(final);
      extractAndSaveMemory(content, reply, mem);
      logActivity("AI query", "success", content.slice(0, 60));
    } catch (e) {
      const errMsg = { role: "assistant", content: `❌ **Error:** ${e.message}`, ts: Date.now(), isError: true };
      const final = [...updated, errMsg];
      setMessages(final);
      saveHistory(final);
      logActivity("AI error", "error", e.message);
    }

    setLoading(false);
  }

  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  }

  function clearHistory() {
    setMessages([]);
    saveHistory([]);
    logActivity("Chat history cleared", "info");
  }

  const totalMemoryItems = (memory.facts?.length || 0) + (memory.patterns?.length || 0) + (memory.recommendations?.length || 0);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 104px)" }}>

      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-shrink-0 flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-white">AI Command Center</h1>
          <p className="text-gray-500 text-xs mt-0.5">Local-first · Memory in localStorage · Context-aware DevOps co-pilot</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={model}
            onChange={e => { setModel(e.target.value); const s = loadJSON(KEYS.settings, {}); saveJSON(KEYS.settings, { ...s, aiModel: e.target.value }); }}
            className="bg-gray-800/60 border border-gray-700/40 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
          >
            <option value="gpt-4o">GPT-4o</option>
            <option value="gpt-4o-mini">GPT-4o mini</option>
            <option value="gpt-4-turbo">GPT-4 Turbo</option>
            <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
          </select>

          <button
            onClick={() => setMemoryPanel(v => !v)}
            className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-all ${memoryPanel ? "bg-purple-500/15 border-purple-500/30 text-purple-300" : "bg-gray-800/60 border-gray-700/40 text-gray-400 hover:text-white"}`}
          >
            🧠 Memory
            {totalMemoryItems > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center leading-none">
                {totalMemoryItems > 9 ? "9+" : totalMemoryItems}
              </span>
            )}
          </button>

          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs ${keyActive ? "bg-green-500/10 border-green-500/20 text-green-400" : "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${keyActive ? "bg-green-400 animate-pulse" : "bg-yellow-400"}`} />
            {keyActive ? "AI Active" : "No Key"}
          </div>

          <button
            onClick={() => setShowKeyPanel(v => !v)}
            className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700/40 text-white text-xs rounded-lg transition-all"
          >
            {keyActive ? "Key ✓" : "Set Key"}
          </button>

          {messages.length > 0 && (
            <button onClick={clearHistory} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700/40 text-gray-500 text-xs rounded-lg transition-all">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* API Key Panel */}
      {showKeyPanel && (
        <div className="mb-3 flex-shrink-0 rounded-xl border border-gray-700/40 bg-gray-900/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-white text-sm font-semibold">OpenAI API Key</p>
            <button onClick={() => setShowKeyPanel(false)} className="text-gray-600 hover:text-gray-400 text-xs">✕</button>
          </div>
          <p className="text-gray-500 text-xs leading-relaxed">
            Stored in <code className="text-blue-300 bg-gray-800 px-1 rounded">window.__apexRuntime.openaiKey</code> only.
            Cleared on page refresh. <strong className="text-yellow-400">Never written to localStorage or any server.</strong>
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={showKeyText ? "text" : "password"}
                placeholder="sk-..."
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                onKeyDown={e => e.key === "Enter" && activateKey()}
                autoFocus
                className="w-full bg-gray-800 border border-gray-700/40 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/50 pr-16"
              />
              <button onClick={() => setShowKeyText(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                {showKeyText ? "Hide" : "Show"}
              </button>
            </div>
            <button onClick={activateKey} disabled={!apiKey.trim()} className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-sm rounded-xl transition-all font-medium">
              Activate
            </button>
            {keyActive && (
              <button onClick={deactivateKey} className="px-3 py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700/40 text-red-400 text-xs rounded-xl transition-all">
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-4 flex-1 min-h-0">

        {/* ── Chat ─────────────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0 rounded-xl border border-gray-700/40 bg-gray-900/30 overflow-hidden">

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-5 py-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600/20 to-blue-600/10 border border-purple-500/20 flex items-center justify-center text-3xl">
                  🤖
                </div>
                <div className="space-y-1.5">
                  <p className="text-white font-semibold">ApexControl AI</p>
                  <p className="text-gray-500 text-sm max-w-xs leading-relaxed">
                    Your private DevOps co-pilot. I remember your infrastructure, learn your patterns, and get smarter every session.
                  </p>
                  {memory.sessionCount > 1 && (
                    <p className="text-purple-400 text-xs">Session #{memory.sessionCount} · {totalMemoryItems} things remembered</p>
                  )}
                </div>
                {!keyActive && (
                  <button onClick={() => setShowKeyPanel(true)} className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-xl transition-all font-medium shadow-lg shadow-purple-500/20">
                    Set OpenAI Key to Begin
                  </button>
                )}
                {keyActive && memory.repoSummary && (
                  <div className="px-4 py-3 rounded-xl bg-gray-800/60 border border-gray-700/30 text-xs text-gray-400 text-left max-w-xs">
                    <p className="text-gray-300 font-medium mb-1">Last known state:</p>
                    <p>{memory.repoSummary}</p>
                    {memory.deploymentSummary && <p className="mt-1">{memory.deploymentSummary}</p>}
                  </div>
                )}
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/20 flex items-center justify-center text-sm flex-shrink-0 mt-0.5">🤖</div>
                )}
                <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white rounded-tr-sm"
                    : msg.isError
                    ? "bg-red-900/30 border border-red-500/20 text-red-300 rounded-tl-sm"
                    : "bg-gray-800/70 text-gray-200 border border-gray-700/30 rounded-tl-sm"
                }`}>
                  {msg.role === "assistant" ? (
                    <div dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                  ) : (
                    <p>{msg.content}</p>
                  )}
                  <p className={`text-xs mt-2 ${msg.role === "user" ? "text-blue-300/50" : "text-gray-700"}`}>
                    {msg.ts ? new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                  </p>
                </div>
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/20 flex items-center justify-center text-sm flex-shrink-0 mt-0.5">👤</div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-purple-500/15 border border-purple-500/20 flex items-center justify-center text-sm">🤖</div>
                <div className="bg-gray-800/70 border border-gray-700/30 rounded-2xl rounded-tl-sm px-4 py-3.5">
                  <div className="flex gap-1.5 items-center">
                    {[0,1,2].map(i => (
                      <div key={i} className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.12}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input bar */}
          <div className="flex-shrink-0 p-3 border-t border-gray-800/50 bg-gray-900/50">
            <div className="flex gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={keyActive ? "Ask anything about your infra…  (Enter ↵ to send, Shift+Enter for newline)" : "Activate your OpenAI key first…"}
                disabled={!keyActive || loading}
                rows={2}
                className="flex-1 bg-gray-800/60 border border-gray-700/40 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/40 resize-none disabled:opacity-40 leading-relaxed"
              />
              <button
                onClick={() => send()}
                disabled={!keyActive || loading || !input.trim()}
                className="w-10 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-30 disabled:cursor-not-allowed text-white text-lg font-bold transition-all flex-shrink-0 flex items-center justify-center"
              >
                {loading ? <span className="text-sm animate-pulse">…</span> : "↑"}
              </button>
            </div>
          </div>
        </div>

        {/* ── Right Sidebar ─────────────────────────────────────────────────── */}
        <div className="w-56 flex-shrink-0 space-y-3 overflow-y-auto">

          {/* Quick Prompts */}
          <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-3">
            <p className="text-xs text-gray-500 font-semibold mb-2 uppercase tracking-wide">Quick Actions</p>
            <div className="space-y-1">
              {QUICK_PROMPTS.map(q => (
                <button
                  key={q.label}
                  onClick={() => send(q.prompt)}
                  disabled={!keyActive || loading}
                  className="w-full text-left px-3 py-2 rounded-lg bg-gray-800/50 hover:bg-gray-700/60 border border-gray-700/20 hover:border-purple-500/20 text-xs text-gray-400 hover:text-white transition-all disabled:opacity-30 leading-snug"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Memory Panel (expandable) */}
          {memoryPanel && (
            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-purple-300 font-semibold uppercase tracking-wide">🧠 Stored Memory</p>
                <button
                  onClick={() => { saveMemory({ facts: [], patterns: [], recommendations: [], sessionCount: memory.sessionCount }); setMemory({ facts: [], patterns: [], recommendations: [], sessionCount: memory.sessionCount }); }}
                  className="text-xs text-gray-600 hover:text-red-400 transition-all"
                >
                  Clear
                </button>
              </div>

              {memory.facts?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1.5 font-medium">Facts</p>
                  <div className="space-y-1">
                    {memory.facts.map((f, i) => (
                      <div key={i} className="text-xs text-gray-300 bg-gray-800/50 rounded px-2 py-1.5 leading-relaxed">{f.slice(0, 90)}{f.length > 90 ? "…" : ""}</div>
                    ))}
                  </div>
                </div>
              )}

              {memory.patterns?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1.5 font-medium">Patterns</p>
                  <div className="space-y-1">
                    {memory.patterns.map((p, i) => (
                      <div key={i} className="text-xs text-blue-300 bg-blue-500/10 rounded px-2 py-1.5">{p}</div>
                    ))}
                  </div>
                </div>
              )}

              {memory.recommendations?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1.5 font-medium">Active Recommendations</p>
                  <div className="space-y-1">
                    {memory.recommendations.slice(-5).map((r, i) => (
                      <div key={i} className="text-xs text-gray-400 bg-gray-800/50 rounded px-2 py-1.5 leading-relaxed">{r.slice(0, 80)}{r.length > 80 ? "…" : ""}</div>
                    ))}
                  </div>
                </div>
              )}

              {memory.repoSummary && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Last GitHub Snapshot</p>
                  <p className="text-xs text-gray-400 leading-relaxed">{memory.repoSummary}</p>
                </div>
              )}

              {totalMemoryItems === 0 && (
                <p className="text-xs text-gray-600 text-center py-2">Memory builds automatically as you chat.</p>
              )}

              <div className="pt-1 border-t border-gray-700/40 text-xs text-gray-700 space-y-0.5">
                <div className="flex justify-between"><span>Session #</span><span>{memory.sessionCount}</span></div>
                <div className="flex justify-between"><span>Messages</span><span>{messages.length}</span></div>
                {memory.lastUpdated && <div className="flex justify-between"><span>Updated</span><span>{new Date(memory.lastUpdated).toLocaleDateString()}</span></div>}
              </div>
            </div>
          )}

          {/* Session info */}
          <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-3 space-y-2">
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Session</p>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-gray-600">Model</span><span className="text-purple-300">{model}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Messages</span><span className="text-white">{messages.length}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Memory</span><span className="text-white">{totalMemoryItems} items</span></div>
              <div className="flex justify-between"><span className="text-gray-600">Key</span><span className={keyActive ? "text-green-400" : "text-yellow-400"}>{keyActive ? "Active" : "Not set"}</span></div>
            </div>
          </div>

          {/* Storage info */}
          <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-3 space-y-1.5">
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Local Storage</p>
            {[
              [KEYS.chat,    "Chat history"],
              [KEYS.memory,  "AI memory"],
              [KEYS.profile, "AI profile"],
            ].map(([k, label]) => {
              const val = localStorage.getItem(k);
              const kb = val ? (new Blob([val]).size / 1024).toFixed(1) : "0";
              return (
                <div key={k} className="flex justify-between text-xs">
                  <span className="text-gray-600 truncate">{label}</span>
                  <span className="text-gray-500 ml-2 flex-shrink-0">{kb} KB</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
