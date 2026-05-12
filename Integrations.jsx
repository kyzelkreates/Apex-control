import { useState, useEffect } from "react";

function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

export default function Integrations() {
  const [ghForm, setGhForm] = useState({ username: "", token: "" });
  const [vcForm, setVcForm] = useState({ email: "", token: "" });
  const [ghStatus, setGhStatus] = useState({ connected: false, loading: false, error: "", user: null });
  const [vcStatus, setVcStatus] = useState({ connected: false, loading: false, error: "", user: null });
  const [showGhToken, setShowGhToken] = useState(false);
  const [showVcToken, setShowVcToken] = useState(false);

  useEffect(() => {
    if (!window.__apexRuntime) window.__apexRuntime = {};
    const gh = window.__apexRuntime.github;
    const vc = window.__apexRuntime.vercel;
    if (gh?.connected) setGhStatus(s => ({ ...s, connected: true, user: gh.user }));
    if (vc?.connected) setVcStatus(s => ({ ...s, connected: true, user: vc.user }));
  }, []);

  async function connectGitHub() {
    if (!ghForm.username || !ghForm.token) return;
    setGhStatus(s => ({ ...s, loading: true, error: "" }));
    try {
      const res = await fetch("https://api.github.com/user", {
        headers: { Authorization: `token ${ghForm.token}`, "User-Agent": "ApexControl" }
      });
      if (!res.ok) throw new Error("Invalid credentials");
      const user = await res.json();
      if (!window.__apexRuntime) window.__apexRuntime = {};
      window.__apexRuntime.github = { connected: true, token: ghForm.token, username: ghForm.username, user, repos: [] };
      setGhStatus({ connected: true, loading: false, error: "", user });
      logActivity("GitHub Connected", "success", ghForm.username);
      setGhForm({ username: "", token: "" });
    } catch (e) {
      setGhStatus(s => ({ ...s, loading: false, error: e.message }));
      logActivity("GitHub Connect Failed", "error", ghForm.username);
    }
  }

  function disconnectGitHub() {
    if (window.__apexRuntime) window.__apexRuntime.github = null;
    setGhStatus({ connected: false, loading: false, error: "", user: null });
    logActivity("GitHub Disconnected", "info");
  }

  async function connectVercel() {
    if (!vcForm.token) return;
    setVcStatus(s => ({ ...s, loading: true, error: "" }));
    try {
      const res = await fetch("https://api.vercel.com/v2/user", {
        headers: { Authorization: `Bearer ${vcForm.token}` }
      });
      if (!res.ok) throw new Error("Invalid Vercel token");
      const data = await res.json();
      const user = data.user;
      if (!window.__apexRuntime) window.__apexRuntime = {};
      window.__apexRuntime.vercel = { connected: true, token: vcForm.token, email: vcForm.email, user, deployments: [] };
      setVcStatus({ connected: true, loading: false, error: "", user });
      logActivity("Vercel Connected", "success", vcForm.email);
      setVcForm({ email: "", token: "" });
    } catch (e) {
      setVcStatus(s => ({ ...s, loading: false, error: e.message }));
      logActivity("Vercel Connect Failed", "error", vcForm.email);
    }
  }

  function disconnectVercel() {
    if (window.__apexRuntime) window.__apexRuntime.vercel = null;
    setVcStatus({ connected: false, loading: false, error: "", user: null });
    logActivity("Vercel Disconnected", "info");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Integrations</h1>
        <p className="text-gray-400 text-sm mt-1">Credentials are stored in runtime memory only — never persisted.</p>
      </div>

      <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4 flex items-start gap-3">
        <span className="text-yellow-400 text-lg flex-shrink-0">🔒</span>
        <div>
          <p className="text-yellow-300 text-sm font-semibold">Security Notice</p>
          <p className="text-yellow-200/70 text-xs mt-0.5">All tokens exist only in memory and are automatically cleared on page refresh. Nothing is written to disk or any external service.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GitHub */}
        <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gray-800 border border-gray-700/50 flex items-center justify-center text-xl">🐙</div>
              <div>
                <h2 className="text-white font-semibold">GitHub</h2>
                <p className="text-xs text-gray-500">Personal Access Token</p>
              </div>
            </div>
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${ghStatus.connected ? "bg-green-500/15 text-green-400 border border-green-500/20" : "bg-gray-800 text-gray-500 border border-gray-700/40"}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${ghStatus.connected ? "bg-green-400" : "bg-gray-600"}`} />
              {ghStatus.connected ? "Connected" : "Disconnected"}
            </div>
          </div>

          {ghStatus.connected ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-gray-800/60 border border-gray-700/30 p-3 flex items-center gap-3">
                <img src={ghStatus.user?.avatar_url} alt="avatar" className="w-8 h-8 rounded-full" />
                <div>
                  <p className="text-white text-sm font-medium">{ghStatus.user?.name || ghStatus.user?.login}</p>
                  <p className="text-gray-500 text-xs">@{ghStatus.user?.login}</p>
                </div>
              </div>
              <button onClick={disconnectGitHub} className="w-full py-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm hover:bg-red-500/20 transition-all">Disconnect GitHub</button>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="GitHub Username"
                value={ghForm.username}
                onChange={e => setGhForm(f => ({ ...f, username: e.target.value }))}
                className="w-full bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50"
              />
              <div className="relative">
                <input
                  type={showGhToken ? "text" : "password"}
                  placeholder="GitHub Personal Access Token"
                  value={ghForm.token}
                  onChange={e => setGhForm(f => ({ ...f, token: e.target.value }))}
                  className="w-full bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 pr-10"
                />
                <button onClick={() => setShowGhToken(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">{showGhToken ? "Hide" : "Show"}</button>
              </div>
              {ghStatus.error && <p className="text-red-400 text-xs">{ghStatus.error}</p>}
              <button onClick={connectGitHub} disabled={ghStatus.loading || !ghForm.username || !ghForm.token} className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all">
                {ghStatus.loading ? "Connecting…" : "Connect GitHub"}
              </button>
              <p className="text-xs text-gray-600 text-center">Token needs <code className="bg-gray-800 px-1 rounded">repo</code> scope minimum</p>
            </div>
          )}
        </div>

        {/* Vercel */}
        <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gray-800 border border-gray-700/50 flex items-center justify-center text-xl">▲</div>
              <div>
                <h2 className="text-white font-semibold">Vercel</h2>
                <p className="text-xs text-gray-500">API Token</p>
              </div>
            </div>
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${vcStatus.connected ? "bg-green-500/15 text-green-400 border border-green-500/20" : "bg-gray-800 text-gray-500 border border-gray-700/40"}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${vcStatus.connected ? "bg-green-400" : "bg-gray-600"}`} />
              {vcStatus.connected ? "Connected" : "Disconnected"}
            </div>
          </div>

          {vcStatus.connected ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-gray-800/60 border border-gray-700/30 p-3">
                <p className="text-white text-sm font-medium">{vcStatus.user?.name || vcStatus.user?.username}</p>
                <p className="text-gray-500 text-xs">{vcStatus.user?.email}</p>
              </div>
              <button onClick={disconnectVercel} className="w-full py-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm hover:bg-red-500/20 transition-all">Disconnect Vercel</button>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="email"
                placeholder="Vercel Account Email (optional)"
                value={vcForm.email}
                onChange={e => setVcForm(f => ({ ...f, email: e.target.value }))}
                className="w-full bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50"
              />
              <div className="relative">
                <input
                  type={showVcToken ? "text" : "password"}
                  placeholder="Vercel API Token"
                  value={vcForm.token}
                  onChange={e => setVcForm(f => ({ ...f, token: e.target.value }))}
                  className="w-full bg-gray-800/60 border border-gray-700/40 rounded-lg px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 pr-10"
                />
                <button onClick={() => setShowVcToken(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">{showVcToken ? "Hide" : "Show"}</button>
              </div>
              {vcStatus.error && <p className="text-red-400 text-xs">{vcStatus.error}</p>}
              <button onClick={connectVercel} disabled={vcStatus.loading || !vcForm.token} className="w-full py-2.5 rounded-lg bg-black hover:bg-gray-900 border border-gray-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all">
                {vcStatus.loading ? "Connecting…" : "Connect Vercel"}
              </button>
              <p className="text-xs text-gray-600 text-center">Create at <span className="text-gray-400">vercel.com/account/tokens</span></p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
