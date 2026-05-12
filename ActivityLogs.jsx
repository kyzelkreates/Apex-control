import { useState, useEffect } from "react";

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadLogs();
  }, []);

  function loadLogs() {
    const raw = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
    setLogs(raw.reverse());
  }

  function clearLogs() {
    localStorage.setItem("apex_activity_logs", "[]");
    setLogs([]);
  }

  const STATUS_COLORS = {
    success: "bg-green-500/10 text-green-400 border-green-500/20",
    error: "bg-red-500/10 text-red-400 border-red-500/20",
    info: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  };

  const filtered = logs.filter(l => {
    const matchFilter = filter === "all" || l.status === filter;
    const matchSearch = !search || l.action.toLowerCase().includes(search.toLowerCase()) || (l.target || "").toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const counts = {
    all: logs.length,
    success: logs.filter(l => l.status === "success").length,
    error: logs.filter(l => l.status === "error").length,
    info: logs.filter(l => l.status === "info").length,
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Activity Logs</h1>
          <p className="text-gray-400 text-sm mt-0.5">{logs.length} events stored locally</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadLogs} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700/40 text-white text-xs rounded-lg">⟳ Refresh</button>
          {logs.length > 0 && (
            <button onClick={clearLogs} className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs rounded-lg transition-all">Clear All</button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(counts).map(([k, v]) => (
          <div key={k}
            onClick={() => setFilter(k)}
            className={`cursor-pointer rounded-xl border p-3 transition-all ${filter === k ? "border-purple-500/40 bg-purple-500/5" : "border-gray-700/40 bg-gray-900/50 hover:border-gray-600"}`}>
            <div className="text-2xl font-bold text-white">{v}</div>
            <div className="text-xs text-gray-500 capitalize mt-0.5">{k}</div>
          </div>
        ))}
      </div>

      <input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search actions…"
        className="w-full bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50"
      />

      <div className="rounded-xl border border-gray-700/40 bg-gray-900/40 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-500 text-sm">No activity logged yet.</p>
            <p className="text-gray-600 text-xs mt-1">Actions will appear here as you use ApexControl.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800/60">
            {/* Header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 text-xs text-gray-600 font-medium uppercase tracking-wide">
              <div className="col-span-1">Status</div>
              <div className="col-span-5">Action</div>
              <div className="col-span-4">Target</div>
              <div className="col-span-2 text-right">Time</div>
            </div>
            {filtered.map((log, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 px-4 py-3 hover:bg-white/2 transition-colors text-sm items-center">
                <div className="col-span-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[log.status] || STATUS_COLORS.info}`}>
                    {log.status}
                  </span>
                </div>
                <div className="col-span-5 text-gray-200 text-xs truncate">{log.action}</div>
                <div className="col-span-4 text-gray-500 text-xs truncate">{log.target || "—"}</div>
                <div className="col-span-2 text-right text-gray-600 text-xs">
                  <div>{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : "—"}</div>
                  <div className="text-gray-700">{log.timestamp ? new Date(log.timestamp).toLocaleDateString() : ""}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
