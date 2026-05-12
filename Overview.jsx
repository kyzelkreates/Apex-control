import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function Overview() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    repos: 0,
    deployments: 0,
    stale: 0,
    failed: 0,
  });
  const [ghConnected, setGhConnected] = useState(false);
  const [vcConnected, setVcConnected] = useState(false);
  const [recentLogs, setRecentLogs] = useState([]);
  const [aiRecs, setAiRecs] = useState([]);

  useEffect(() => {
    const gh = window.__apexRuntime?.github;
    const vc = window.__apexRuntime?.vercel;
    setGhConnected(!!gh?.connected);
    setVcConnected(!!vc?.connected);

    const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
    setRecentLogs(logs.slice(-5).reverse());

    const memory = JSON.parse(localStorage.getItem("apex_ai_memory") || "{}");
    setAiRecs(memory.recommendations || []);

    if (gh?.repos) setStats(s => ({ ...s, repos: gh.repos.length, stale: gh.repos.filter(r => isStale(r.updated_at)).length }));
    if (vc?.deployments) setStats(s => ({ ...s, deployments: vc.deployments.length, failed: vc.deployments.filter(d => d.state === "ERROR").length }));
  }, []);

  function isStale(dateStr) {
    if (!dateStr) return false;
    const diff = Date.now() - new Date(dateStr).getTime();
    return diff > 90 * 24 * 60 * 60 * 1000;
  }

  const statCards = [
    { label: "Repositories", value: stats.repos, icon: "🗂️", color: "from-blue-500/20 to-blue-600/10", border: "border-blue-500/30" },
    { label: "Deployments", value: stats.deployments, icon: "🚀", color: "from-purple-500/20 to-purple-600/10", border: "border-purple-500/30" },
    { label: "Stale Repos", value: stats.stale, icon: "🕸️", color: "from-yellow-500/20 to-yellow-600/10", border: "border-yellow-500/30" },
    { label: "Failed Deploys", value: stats.failed, icon: "⚠️", color: "from-red-500/20 to-red-600/10", border: "border-red-500/30" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Overview</h1>
        <p className="text-gray-400 text-sm mt-1">Infrastructure health at a glance</p>
      </div>

      {/* Connection Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={`rounded-xl border p-4 flex items-center gap-3 bg-gradient-to-br ${ghConnected ? "from-green-500/10 to-green-600/5 border-green-500/30" : "from-gray-800/50 to-gray-900/30 border-gray-700/40"}`}>
          <div className={`w-3 h-3 rounded-full ${ghConnected ? "bg-green-400 shadow-lg shadow-green-400/50" : "bg-gray-600"} animate-pulse`} />
          <div>
            <p className="text-sm font-semibold text-white">GitHub</p>
            <p className={`text-xs ${ghConnected ? "text-green-400" : "text-gray-500"}`}>{ghConnected ? "Connected this session" : "Not connected"}</p>
          </div>
          {!ghConnected && (
            <button onClick={() => navigate("/Integrations")} className="ml-auto text-xs bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg transition-all">Connect</button>
          )}
        </div>
        <div className={`rounded-xl border p-4 flex items-center gap-3 bg-gradient-to-br ${vcConnected ? "from-green-500/10 to-green-600/5 border-green-500/30" : "from-gray-800/50 to-gray-900/30 border-gray-700/40"}`}>
          <div className={`w-3 h-3 rounded-full ${vcConnected ? "bg-green-400 shadow-lg shadow-green-400/50" : "bg-gray-600"} animate-pulse`} />
          <div>
            <p className="text-sm font-semibold text-white">Vercel</p>
            <p className={`text-xs ${vcConnected ? "text-green-400" : "text-gray-500"}`}>{vcConnected ? "Connected this session" : "Not connected"}</p>
          </div>
          {!vcConnected && (
            <button onClick={() => navigate("/Integrations")} className="ml-auto text-xs bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg transition-all">Connect</button>
          )}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className={`rounded-xl border ${card.border} bg-gradient-to-br ${card.color} p-4`}>
            <div className="text-2xl mb-2">{card.icon}</div>
            <div className="text-3xl font-bold text-white">{card.value}</div>
            <div className="text-xs text-gray-400 mt-1">{card.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Recommendations */}
        <div className="rounded-xl border border-gray-700/40 bg-gray-900/50 p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-purple-400 text-lg">🤖</span>
            <h2 className="text-sm font-semibold text-white">AI Recommendations</h2>
          </div>
          {aiRecs.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-gray-500 text-sm">No recommendations yet.</p>
              <button onClick={() => navigate("/AICommandCenter")} className="mt-3 text-xs text-purple-400 hover:text-purple-300 underline">Ask the AI to analyze your infra →</button>
            </div>
          ) : (
            <ul className="space-y-2">
              {aiRecs.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                  <span className="text-purple-400 mt-0.5">•</span> {rec}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rounded-xl border border-gray-700/40 bg-gray-900/50 p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-blue-400 text-lg">📋</span>
            <h2 className="text-sm font-semibold text-white">Recent Activity</h2>
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-6">No activity yet.</p>
          ) : (
            <ul className="space-y-2">
              {recentLogs.map((log, i) => (
                <li key={i} className="flex items-center gap-3 text-xs">
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${log.status === "success" ? "bg-green-400" : log.status === "error" ? "bg-red-400" : "bg-yellow-400"}`} />
                  <span className="text-gray-300 flex-1 truncate">{log.action}</span>
                  <span className="text-gray-600">{new Date(log.timestamp).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
