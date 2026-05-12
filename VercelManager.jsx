import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

const STATUS_STYLES = {
  READY: "bg-green-500/10 text-green-400 border-green-500/20",
  ERROR: "bg-red-500/10 text-red-400 border-red-500/20",
  BUILDING: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  CANCELED: "bg-gray-700 text-gray-400 border-gray-600/30",
  QUEUED: "bg-blue-500/10 text-blue-400 border-blue-500/20",
};

export default function VercelManager() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("projects");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [logs, setLogs] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [connected, setConnected] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const vc = window.__apexRuntime?.vercel;
    if (vc?.connected) {
      setConnected(true);
      if (vc.projects?.length) setProjects(vc.projects);
      if (vc.deployments?.length) setDeployments(vc.deployments);
    }
  }, []);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function fetchProjects() {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoading(true);
    try {
      const res = await fetch("https://api.vercel.com/v9/projects?limit=100", {
        headers: { Authorization: `Bearer ${vc.token}` }
      });
      const data = await res.json();
      const list = data.projects || [];
      setProjects(list);
      window.__apexRuntime.vercel.projects = list;
      logActivity("Fetched Vercel projects", "success", `${list.length} projects`);
    } catch (e) {
      logActivity("Fetch Vercel projects failed", "error", e.message);
    }
    setLoading(false);
  }

  async function fetchDeployments() {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoading(true);
    try {
      const res = await fetch("https://api.vercel.com/v6/deployments?limit=100", {
        headers: { Authorization: `Bearer ${vc.token}` }
      });
      const data = await res.json();
      const list = data.deployments || [];
      setDeployments(list);
      window.__apexRuntime.vercel.deployments = list;
      logActivity("Fetched Vercel deployments", "success", `${list.length} deployments`);
    } catch (e) {
      logActivity("Fetch deployments failed", "error", e.message);
    }
    setLoading(false);
  }

  async function fetchLogs(deployment) {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    setLoadingLogs(true);
    setLogs("");
    try {
      const res = await fetch(`https://api.vercel.com/v2/deployments/${deployment.uid}/events`, {
        headers: { Authorization: `Bearer ${vc.token}` }
      });
      const text = await res.text();
      const lines = text.split("\n").filter(Boolean).map(l => {
        try { return JSON.parse(l)?.text || l; } catch { return l; }
      });
      setLogs(lines.join("\n"));
    } catch (e) {
      setLogs("Failed to fetch logs: " + e.message);
    }
    setLoadingLogs(false);
  }

  async function deleteDeployment(deployment) {
    const vc = window.__apexRuntime?.vercel;
    if (!vc?.token) return;
    try {
      await fetch(`https://api.vercel.com/v13/deployments/${deployment.uid}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${vc.token}` }
      });
      setDeployments(d => d.filter(x => x.uid !== deployment.uid));
      setSelected(null);
      logActivity("Deleted deployment", "success", deployment.url);
      showToast("Deployment deleted successfully");
    } catch (e) {
      logActivity("Delete deployment failed", "error", e.message);
      showToast("Delete failed: " + e.message, "error");
    }
    setConfirmModal(null);
  }

  function isPreview(d) { return d.target !== "production"; }

  const filteredDeployments = deployments.filter(d => {
    const matchSearch = (d.name || d.url || "").toLowerCase().includes(search.toLowerCase());
    if (filter === "failed") return matchSearch && d.state === "ERROR";
    if (filter === "preview") return matchSearch && isPreview(d);
    if (filter === "production") return matchSearch && !isPreview(d);
    return matchSearch;
  });

  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  if (!connected) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="text-6xl">▲</div>
        <h2 className="text-white font-semibold text-lg">Vercel Not Connected</h2>
        <p className="text-gray-500 text-sm">Connect your Vercel account to manage deployments.</p>
        <button onClick={() => navigate("/Integrations")} className="mt-2 px-5 py-2.5 bg-white hover:bg-gray-100 text-black text-sm font-medium rounded-lg transition-all">
          Go to Integrations
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-xl border transition-all ${toast.type === "error" ? "bg-red-900/80 border-red-500/30 text-red-300" : "bg-green-900/80 border-green-500/30 text-green-300"}`}>
          {toast.msg}
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700/50 rounded-2xl p-6 max-w-sm w-full space-y-4">
            <h3 className="text-white font-semibold">{confirmModal.title}</h3>
            <p className="text-gray-400 text-sm">{confirmModal.message}</p>
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-400">
              ⚠️ This action cannot be undone. There is no rollback.
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmModal(null)} className="flex-1 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm">Cancel</button>
              <button onClick={confirmModal.onConfirm} className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium">Confirm</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Vercel Manager</h1>
          <p className="text-gray-400 text-sm mt-0.5">{projects.length} projects · {deployments.length} deployments</p>
        </div>
        <button onClick={tab === "projects" ? fetchProjects : fetchDeployments} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700/50 text-white text-sm rounded-lg transition-all disabled:opacity-50">
          {loading ? "Loading…" : "⟳ Refresh"}
        </button>
      </div>

      <div className="flex gap-1 bg-gray-900/60 border border-gray-700/40 rounded-xl p-1 w-fit">
        {["projects", "deployments"].map(t => (
          <button key={t} onClick={() => { setTab(t); setSelected(null); setSearch(""); setFilter("all"); }}
            className={`px-4 py-1.5 rounded-lg text-sm capitalize transition-all ${tab === t ? "bg-white/10 text-white font-medium" : "text-gray-500 hover:text-gray-300"}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder={`Search ${tab}…`}
          className="flex-1 bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50" />
        {tab === "deployments" && (
          <select value={filter} onChange={e => setFilter(e.target.value)}
            className="bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
            <option value="all">All</option>
            <option value="failed">Failed</option>
            <option value="preview">Preview</option>
            <option value="production">Production</option>
          </select>
        )}
      </div>

      <div className="flex gap-6">
        <div className="flex-1 space-y-2 min-w-0">
          {tab === "projects" ? (
            <>
              {filteredProjects.length === 0 && !loading && (
                <div className="text-center py-16">
                  <p className="text-gray-500 text-sm mb-3">No projects loaded yet.</p>
                  <button onClick={fetchProjects} className="px-4 py-2 bg-white hover:bg-gray-100 text-black text-sm rounded-lg">Fetch Projects</button>
                </div>
              )}
              {filteredProjects.map(p => (
                <div key={p.id} onClick={() => setSelected(p)}
                  className={`cursor-pointer rounded-xl border p-4 transition-all hover:border-gray-600 ${selected?.id === p.id ? "border-blue-500/50 bg-blue-500/5" : "border-gray-700/40 bg-gray-900/50"}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-white font-medium text-sm">{p.name}</p>
                      {p.framework && <p className="text-gray-500 text-xs mt-0.5">{p.framework}</p>}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_STYLES[p.targets?.production?.readyState] || "bg-gray-800 text-gray-500 border-gray-700"}`}>
                      {p.targets?.production?.readyState || "—"}
                    </span>
                  </div>
                  <p className="text-gray-600 text-xs mt-2">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : "—"}</p>
                </div>
              ))}
            </>
          ) : (
            <>
              {filteredDeployments.length === 0 && !loading && (
                <div className="text-center py-16">
                  <p className="text-gray-500 text-sm mb-3">No deployments loaded yet.</p>
                  <button onClick={fetchDeployments} className="px-4 py-2 bg-white hover:bg-gray-100 text-black text-sm rounded-lg">Fetch Deployments</button>
                </div>
              )}
              {filteredDeployments.map(d => (
                <div key={d.uid} onClick={() => { setSelected(d); fetchLogs(d); }}
                  className={`cursor-pointer rounded-xl border p-4 transition-all hover:border-gray-600 ${selected?.uid === d.uid ? "border-blue-500/50 bg-blue-500/5" : "border-gray-700/40 bg-gray-900/50"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-white font-medium text-sm truncate">{d.name}</p>
                      <p className="text-gray-500 text-xs mt-0.5 truncate">{d.url}</p>
                    </div>
                    <div className="flex-shrink-0 flex flex-col items-end gap-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_STYLES[d.state] || STATUS_STYLES.READY}`}>{d.state}</span>
                      {isPreview(d) && <span className="text-xs text-gray-500">preview</span>}
                    </div>
                  </div>
                  <p className="text-gray-600 text-xs mt-2">{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "—"}</p>
                </div>
              ))}
            </>
          )}
        </div>

        {selected && tab === "deployments" && (
          <div className="w-80 flex-shrink-0">
            <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-5 space-y-4 sticky top-0">
              <div className="flex items-start justify-between">
                <h3 className="text-white font-semibold text-sm truncate pr-2">{selected.name}</h3>
                <button onClick={() => setSelected(null)} className="text-gray-600 hover:text-gray-400 text-xs flex-shrink-0">✕</button>
              </div>
              <div className="space-y-2 text-xs">
                {[["Status", <span className={`px-2 py-0.5 rounded-full border ${STATUS_STYLES[selected.state]}`}>{selected.state}</span>],
                  ["Environment", selected.target || "preview"],
                  ["Created", selected.createdAt ? new Date(selected.createdAt).toLocaleString() : "—"],
                  ["URL", selected.url || "—"]
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center">
                    <span className="text-gray-500">{k}</span>
                    <span className="text-white text-right max-w-[160px] truncate">{v}</span>
                  </div>
                ))}
              </div>
              {selected.state === "ERROR" && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300">
                  ⚠️ Deployment failed. Review build logs below for error details.
                </div>
              )}
              <div>
                <p className="text-xs text-gray-500 font-medium mb-2">Build Logs</p>
                <div className="rounded-lg bg-black/60 border border-gray-800 p-3 h-36 overflow-y-auto font-mono text-xs text-gray-400 whitespace-pre-wrap">
                  {loadingLogs ? <span className="animate-pulse text-gray-600">Fetching logs…</span> : logs || <span className="text-gray-600">No logs available</span>}
                </div>
              </div>
              <div className="space-y-2">
                {selected.url && (
                  <a href={`https://${selected.url}`} target="_blank" rel="noreferrer"
                    className="block w-full text-center py-2 rounded-lg bg-white hover:bg-gray-100 text-black text-xs font-medium transition-all">
                    View Deployment ↗
                  </a>
                )}
                {isPreview(selected) && (
                  <button onClick={() => setConfirmModal({
                    title: "Delete Preview Deployment",
                    message: `Delete "${selected.url}"?`,
                    onConfirm: () => deleteDeployment(selected)
                  })} className="w-full py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-all">
                    Delete Deployment
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
