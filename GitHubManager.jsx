import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

function isStale(dateStr) {
  if (!dateStr) return false;
  return Date.now() - new Date(dateStr).getTime() > 90 * 24 * 60 * 60 * 1000;
}

function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

export default function GitHubManager() {
  const navigate = useNavigate();
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [connected, setConnected] = useState(false);
  const [branches, setBranches] = useState([]);
  const [loadingBranches, setLoadingBranches] = useState(false);

  useEffect(() => {
    const gh = window.__apexRuntime?.github;
    if (gh?.connected) {
      setConnected(true);
      if (gh.repos?.length) setRepos(gh.repos);
    }
  }, []);

  async function fetchRepos() {
    const gh = window.__apexRuntime?.github;
    if (!gh?.token) return;
    setLoading(true);
    try {
      let page = 1, all = [];
      while (true) {
        const res = await fetch(`https://api.github.com/user/repos?per_page=100&page=${page}`, {
          headers: { Authorization: `token ${gh.token}`, "User-Agent": "ApexControl" }
        });
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) break;
        all = [...all, ...data];
        if (data.length < 100) break;
        page++;
      }
      setRepos(all);
      window.__apexRuntime.github.repos = all;
      logActivity("Fetched GitHub repos", "success", `${all.length} repos`);
    } catch (e) {
      logActivity("Fetch repos failed", "error", e.message);
    }
    setLoading(false);
  }

  async function fetchBranches(repo) {
    const gh = window.__apexRuntime?.github;
    if (!gh?.token) return;
    setLoadingBranches(true);
    setBranches([]);
    try {
      const res = await fetch(`https://api.github.com/repos/${repo.full_name}/branches?per_page=100`, {
        headers: { Authorization: `token ${gh.token}`, "User-Agent": "ApexControl" }
      });
      const data = await res.json();
      setBranches(Array.isArray(data) ? data : []);
    } catch (e) {}
    setLoadingBranches(false);
  }

  function selectRepo(repo) {
    setSelected(repo);
    fetchBranches(repo);
  }

  const filtered = repos.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase());
    if (filter === "stale") return matchSearch && isStale(r.updated_at);
    if (filter === "public") return matchSearch && !r.private;
    if (filter === "private") return matchSearch && r.private;
    return matchSearch;
  });

  if (!connected) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="text-5xl">🐙</div>
        <h2 className="text-white font-semibold text-lg">GitHub Not Connected</h2>
        <p className="text-gray-500 text-sm">Connect your GitHub account to manage repositories.</p>
        <button onClick={() => navigate("/Integrations")} className="mt-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-all">Go to Integrations</button>
      </div>
    );
  }

  return (
    <div className="flex gap-6 h-full">
      {/* Left Panel */}
      <div className="flex-1 space-y-4 min-w-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">GitHub Manager</h1>
            <p className="text-gray-400 text-sm mt-0.5">{repos.length} repositories</p>
          </div>
          <button onClick={fetchRepos} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700/50 text-white text-sm rounded-lg transition-all disabled:opacity-50">
            {loading ? <span className="animate-spin">⟳</span> : "⟳"} {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        <div className="flex gap-3">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search repositories…"
            className="flex-1 bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50"
          />
          <select value={filter} onChange={e => setFilter(e.target.value)} className="bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none">
            <option value="all">All</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
            <option value="stale">Stale (&gt;90d)</option>
          </select>
        </div>

        {repos.length === 0 && !loading && (
          <div className="text-center py-16">
            <p className="text-gray-500 text-sm mb-3">No repositories loaded yet.</p>
            <button onClick={fetchRepos} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg">Fetch Repositories</button>
          </div>
        )}

        <div className="space-y-2">
          {filtered.map(repo => (
            <div
              key={repo.id}
              onClick={() => selectRepo(repo)}
              className={`cursor-pointer rounded-xl border p-4 transition-all hover:border-blue-500/40 ${selected?.id === repo.id ? "border-blue-500/50 bg-blue-500/5" : "border-gray-700/40 bg-gray-900/50"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-white font-medium text-sm truncate">{repo.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${repo.private ? "border-yellow-500/30 bg-yellow-500/10 text-yellow-400" : "border-blue-500/30 bg-blue-500/10 text-blue-400"}`}>
                      {repo.private ? "Private" : "Public"}
                    </span>
                    {isStale(repo.updated_at) && (
                      <span className="text-xs px-2 py-0.5 rounded-full border border-orange-500/30 bg-orange-500/10 text-orange-400">Stale</span>
                    )}
                  </div>
                  {repo.description && <p className="text-gray-500 text-xs mt-1 truncate">{repo.description}</p>}
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="text-xs text-gray-600">{new Date(repo.updated_at).toLocaleDateString()}</p>
                  <p className="text-xs text-gray-500 mt-0.5">⭐ {repo.stargazers_count}</p>
                </div>
              </div>
              <div className="flex gap-4 mt-3">
                {repo.language && <span className="text-xs text-gray-500">● {repo.language}</span>}
                <span className="text-xs text-gray-600">🍴 {repo.forks_count}</span>
                <span className="text-xs text-gray-600">👁 {repo.watchers_count}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detail Panel */}
      {selected && (
        <div className="w-80 flex-shrink-0 space-y-4">
          <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-5 space-y-4 sticky top-0">
            <div className="flex items-start justify-between">
              <h3 className="text-white font-semibold">{selected.name}</h3>
              <button onClick={() => setSelected(null)} className="text-gray-600 hover:text-gray-400 text-xs">✕</button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Visibility</span>
                <span className="text-white">{selected.private ? "Private" : "Public"}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Default Branch</span>
                <span className="text-white">{selected.default_branch}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Language</span>
                <span className="text-white">{selected.language || "—"}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Stars</span>
                <span className="text-white">{selected.stargazers_count}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Open Issues</span>
                <span className="text-white">{selected.open_issues_count}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Updated</span>
                <span className={isStale(selected.updated_at) ? "text-orange-400" : "text-white"}>{new Date(selected.updated_at).toLocaleDateString()}</span>
              </div>
              {isStale(selected.updated_at) && (
                <div className="rounded-lg bg-orange-500/10 border border-orange-500/20 p-2 text-xs text-orange-400">⚠️ Stale — no updates in 90+ days</div>
              )}
            </div>

            <a href={selected.html_url} target="_blank" rel="noreferrer" className="block w-full text-center py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-xs border border-gray-700/50 transition-all">Open on GitHub ↗</a>

            {/* Branches */}
            <div>
              <p className="text-xs text-gray-500 font-medium mb-2">Branches ({branches.length})</p>
              {loadingBranches ? (
                <div className="space-y-1.5">
                  {[1,2,3].map(i => <div key={i} className="h-6 bg-gray-800 rounded animate-pulse" />)}
                </div>
              ) : (
                <div className="space-y-1 max-h-40 overflow-y-auto custom-scroll">
                  {branches.map(b => (
                    <div key={b.name} className="flex items-center justify-between px-2 py-1.5 rounded bg-gray-800/60 text-xs">
                      <span className="text-gray-300 truncate">{b.name}</span>
                      {b.name === selected.default_branch && <span className="text-blue-400 text-xs ml-2 flex-shrink-0">default</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
