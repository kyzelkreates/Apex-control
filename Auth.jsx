import { useState, useEffect } from "react";

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

function logActivity(action, status, target = "") {
  const logs = JSON.parse(localStorage.getItem("apex_activity_logs") || "[]");
  logs.push({ timestamp: new Date().toISOString(), action, status, target });
  localStorage.setItem("apex_activity_logs", JSON.stringify(logs.slice(-200)));
}

export default function Auth({ onAuthenticated }) {
  const [mode, setMode] = useState("loading"); // loading | setup | login
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    // Check for existing session
    const session = localStorage.getItem("apex_session");
    const owner = localStorage.getItem("apex_owner");

    if (session && owner) {
      try {
        const sess = JSON.parse(session);
        const now = Date.now();
        // Session valid for 7 days
        if (sess.expires > now) {
          onAuthenticated();
          return;
        } else {
          localStorage.removeItem("apex_session");
        }
      } catch {}
    }

    if (owner) {
      setMode("login");
    } else {
      setMode("setup");
    }
  }, []);

  async function handleSetup(e) {
    e.preventDefault();
    setError("");
    if (!form.username.trim()) { setError("Username is required."); return; }
    if (!form.password || form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (form.password !== form.confirm) { setError("Passwords don't match."); return; }
    setLoading(true);
    try {
      const hash = await hashPassword(form.password);
      const owner = { username: form.username.trim(), email: form.email.trim(), passwordHash: hash, createdAt: new Date().toISOString() };
      localStorage.setItem("apex_owner", JSON.stringify(owner));
      const session = { userId: form.username, expires: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: new Date().toISOString() };
      localStorage.setItem("apex_session", JSON.stringify(session));
      logActivity("Owner account created", "success", form.username);
      logActivity("Login", "success", form.username);
      onAuthenticated();
    } catch (e) {
      setError("Setup failed: " + e.message);
    }
    setLoading(false);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    if (!form.username.trim() || !form.password) { setError("Enter your username and password."); return; }
    setLoading(true);
    try {
      const owner = JSON.parse(localStorage.getItem("apex_owner") || "{}");
      const inputHash = await hashPassword(form.password);
      const usernameMatch = form.username.trim() === owner.username || form.username.trim() === owner.email;
      if (!usernameMatch || inputHash !== owner.passwordHash) {
        setError("Invalid credentials.");
        logActivity("Login failed", "error", form.username);
        setLoading(false);
        return;
      }
      const session = { userId: owner.username, expires: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: new Date().toISOString() };
      localStorage.setItem("apex_session", JSON.stringify(session));
      logActivity("Login", "success", owner.username);
      onAuthenticated();
    } catch (e) {
      setError("Login failed: " + e.message);
    }
    setLoading(false);
  }

  if (mode === "loading") {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex gap-1.5">
          {[0,1,2].map(i => <div key={i} className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4" style={{
      background: "radial-gradient(ellipse at 20% 50%, rgba(120,40,200,0.08) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(30,80,200,0.06) 0%, transparent 50%), #030712"
    }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-xl font-bold text-white shadow-lg shadow-purple-500/20">⚡</div>
            <span className="text-white font-bold text-xl tracking-tight">ApexControl</span>
          </div>
          <p className="text-gray-500 text-sm">{mode === "setup" ? "Create your private owner account" : "Sign in to your workspace"}</p>
        </div>

        <div className="rounded-2xl border border-gray-800 bg-gray-900/80 backdrop-blur-xl p-6 shadow-2xl">
          <h2 className="text-white font-semibold text-base mb-5">
            {mode === "setup" ? "Initial Setup" : "Owner Login"}
          </h2>

          <form onSubmit={mode === "setup" ? handleSetup : handleLogin} className="space-y-3">
            <div>
              <label className="text-xs text-gray-500 block mb-1.5">Username{mode === "login" ? " or Email" : ""}</label>
              <input
                type="text"
                autoComplete="username"
                placeholder={mode === "login" ? "Username or email" : "Choose a username"}
                value={form.username}
                onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                className="w-full bg-gray-800/60 border border-gray-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/60 transition-colors"
              />
            </div>

            {mode === "setup" && (
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Email <span className="text-gray-700">(optional)</span></label>
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full bg-gray-800/60 border border-gray-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/60 transition-colors"
                />
              </div>
            )}

            <div>
              <label className="text-xs text-gray-500 block mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete={mode === "setup" ? "new-password" : "current-password"}
                  placeholder={mode === "setup" ? "Min. 6 characters" : "Your password"}
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full bg-gray-800/60 border border-gray-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/60 transition-colors pr-16"
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {mode === "setup" && (
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={form.confirm}
                  onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
                  className="w-full bg-gray-800/60 border border-gray-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/60 transition-colors"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-4 py-3 text-xs text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-all shadow-lg shadow-purple-500/20 mt-2"
            >
              {loading ? "…" : mode === "setup" ? "Create Account & Enter" : "Sign In"}
            </button>
          </form>

          {mode === "setup" && (
            <div className="mt-4 rounded-xl bg-gray-800/40 border border-gray-700/30 p-3 text-xs text-gray-500">
              🔒 Your password is hashed with SHA-256 before being stored. Credentials are never sent to any server.
            </div>
          )}
        </div>

        <p className="text-center text-gray-700 text-xs mt-4">ApexControl AI · Private Local-First DevOps OS</p>
      </div>
    </div>
  );
}
