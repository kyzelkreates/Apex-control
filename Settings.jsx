import { useState, useEffect } from "react";

export default function Settings() {
  const [owner, setOwner] = useState({});
  const [settings, setSettings] = useState({});
  const [editField, setEditField] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [toast, setToast] = useState(null);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    const o = JSON.parse(localStorage.getItem("apex_owner") || "{}");
    const s = JSON.parse(localStorage.getItem("apex_settings") || "{}");
    setOwner(o);
    setSettings(s);
  }, []);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  function saveSettings(updated) {
    const merged = { ...settings, ...updated };
    setSettings(merged);
    localStorage.setItem("apex_settings", JSON.stringify(merged));
    showToast("Settings saved");
  }

  async function changePassword() {
    setPasswordError("");
    if (!newPassword || newPassword.length < 6) { setPasswordError("Password must be at least 6 characters."); return; }
    if (newPassword !== confirmPassword) { setPasswordError("Passwords don't match."); return; }
    const hash = await hashPassword(newPassword);
    const updated = { ...owner, passwordHash: hash };
    localStorage.setItem("apex_owner", JSON.stringify(updated));
    setOwner(updated);
    setNewPassword("");
    setConfirmPassword("");
    setEditField(null);
    showToast("Password updated");
  }

  async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function clearAllData() {
    if (!confirm("This will delete ALL locally stored data including your owner account, AI memory, and logs. You will need to set up again. Continue?")) return;
    ["apex_owner", "apex_session", "apex_ai_chat", "apex_ai_memory", "apex_ai_actions", "apex_activity_logs", "apex_settings"].forEach(k => localStorage.removeItem(k));
    window.location.reload();
  }

  const SECTION = ({ title, children }) => (
    <div className="rounded-xl border border-gray-700/40 bg-gray-900/60 p-5 space-y-4">
      <h2 className="text-white font-semibold text-sm border-b border-gray-700/40 pb-3">{title}</h2>
      {children}
    </div>
  );

  const ROW = ({ label, value, children }) => (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-white">{label}</p>
        {value && <p className="text-xs text-gray-500 mt-0.5">{value}</p>}
      </div>
      {children}
    </div>
  );

  return (
    <div className="space-y-5 max-w-2xl">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm shadow-xl border ${toast.type === "error" ? "bg-red-900/80 border-red-500/30 text-red-300" : "bg-green-900/80 border-green-500/30 text-green-300"}`}>
          {toast.msg}
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-gray-400 text-sm mt-0.5">Owner profile, AI configuration, and security</p>
      </div>

      {/* Security Notice */}
      <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 flex items-start gap-3">
        <span className="text-blue-400 text-lg flex-shrink-0">🔐</span>
        <div>
          <p className="text-blue-300 text-sm font-semibold">Local Mode Enabled</p>
          <p className="text-blue-200/60 text-xs mt-0.5">
            External credentials are never stored and must be entered each session. All data lives only in your browser's localStorage. No external servers receive your credentials.
          </p>
        </div>
      </div>

      {/* Owner Profile */}
      <SECTION title="Owner Profile">
        <ROW label="Username" value={owner.username || "—"}>
          <span className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded">{owner.username || "Not set"}</span>
        </ROW>
        <ROW label="Email" value={owner.email || "—"}>
          <span className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded">{owner.email || "Not set"}</span>
        </ROW>
        <ROW label="Password">
          {editField === "password" ? (
            <div className="space-y-2 w-64">
              <input type="password" placeholder="New password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none" />
              <input type="password" placeholder="Confirm password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700/40 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none" />
              {passwordError && <p className="text-red-400 text-xs">{passwordError}</p>}
              <div className="flex gap-2">
                <button onClick={changePassword} className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-lg">Save</button>
                <button onClick={() => setEditField(null)} className="flex-1 py-1.5 bg-gray-800 text-gray-400 text-xs rounded-lg">Cancel</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setEditField("password")} className="text-xs px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700/40 text-white rounded-lg transition-all">
              Change Password
            </button>
          )}
        </ROW>
      </SECTION>

      {/* AI Preferences */}
      <SECTION title="AI Preferences">
        <ROW label="Default Model" value="Saved to localStorage · apex_settings">
          <select
            value={settings.aiModel || "gpt-4o"}
            onChange={e => saveSettings({ aiModel: e.target.value })}
            className="bg-gray-800 border border-gray-700/40 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
          >
            <option value="gpt-4o">GPT-4o</option>
            <option value="gpt-4o-mini">GPT-4o mini</option>
            <option value="gpt-4-turbo">GPT-4 Turbo</option>
            <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
          </select>
        </ROW>
        <ROW label="AI Memory" value="Stored in apex_ai_memory">
          <button onClick={() => { localStorage.setItem("apex_ai_memory", "{}"); showToast("AI memory cleared"); }} className="text-xs px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg transition-all">
            Clear Memory
          </button>
        </ROW>
        <ROW label="Chat History" value="Stored in apex_ai_chat">
          <button onClick={() => { localStorage.setItem("apex_ai_chat", "[]"); showToast("Chat history cleared"); }} className="text-xs px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg transition-all">
            Clear History
          </button>
        </ROW>
      </SECTION>

      {/* Cleanup Preferences */}
      <SECTION title="Cleanup Preferences">
        <ROW label="Stale Repo Threshold" value="Days since last update to flag as stale">
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={settings.staleRepoDays || 90}
              onChange={e => saveSettings({ staleRepoDays: parseInt(e.target.value) || 90 })}
              min={7} max={365}
              className="w-20 bg-gray-800 border border-gray-700/40 rounded-lg px-2 py-1.5 text-sm text-white text-center focus:outline-none"
            />
            <span className="text-gray-500 text-xs">days</span>
          </div>
        </ROW>
        <ROW label="Auto-suggest Cleanup" value="Show cleanup suggestions on overview">
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" checked={settings.autoSuggest !== false} onChange={e => saveSettings({ autoSuggest: e.target.checked })} className="sr-only peer" />
            <div className="w-9 h-5 bg-gray-700 rounded-full peer peer-checked:bg-purple-600 transition-all after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
          </label>
        </ROW>
      </SECTION>

      {/* UI Preferences */}
      <SECTION title="UI Preferences">
        <ROW label="Compact Mode" value="Reduce padding and spacing">
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" checked={settings.compactMode || false} onChange={e => saveSettings({ compactMode: e.target.checked })} className="sr-only peer" />
            <div className="w-9 h-5 bg-gray-700 rounded-full peer peer-checked:bg-purple-600 transition-all after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
          </label>
        </ROW>
      </SECTION>

      {/* localStorage Overview */}
      <SECTION title="Local Storage Overview">
        <div className="space-y-2">
          {[
            ["apex_owner", "Owner credentials (hashed password, username)"],
            ["apex_session", "Active authenticated session"],
            ["apex_ai_chat", "AI conversation history"],
            ["apex_ai_memory", "AI learned context & recommendations"],
            ["apex_activity_logs", "Action audit trail"],
            ["apex_settings", "User preferences"],
          ].map(([key, desc]) => {
            const val = localStorage.getItem(key);
            const size = val ? new Blob([val]).size : 0;
            return (
              <div key={key} className="flex items-center justify-between text-xs">
                <div>
                  <code className="text-blue-300 bg-gray-800 px-1.5 py-0.5 rounded">{key}</code>
                  <p className="text-gray-600 mt-0.5">{desc}</p>
                </div>
                <span className="text-gray-500 ml-4 flex-shrink-0">{size > 0 ? `${(size / 1024).toFixed(1)} KB` : "empty"}</span>
              </div>
            );
          })}
        </div>
      </SECTION>

      {/* Danger Zone */}
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5 space-y-3">
        <h2 className="text-red-400 font-semibold text-sm">Danger Zone</h2>
        <p className="text-gray-400 text-xs">Permanently erase all local data. This cannot be undone.</p>
        <button onClick={clearAllData} className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-400 text-sm rounded-lg transition-all">
          Wipe All Local Data
        </button>
      </div>
    </div>
  );
}
