import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

const NAV = [
  { path: "/", label: "Overview", icon: "◉" },
  { path: "/GitHubManager", label: "GitHub Manager", icon: "🐙" },
  { path: "/VercelManager", label: "Vercel Manager", icon: "▲" },
  { path: "/AICommandCenter", label: "AI Command Center", icon: "🤖" },
  { path: "/Integrations", label: "Integrations", icon: "🔌" },
  { path: "/ActivityLogs", label: "Activity Logs", icon: "📋" },
  { path: "/Settings", label: "Settings", icon: "⚙️" },
];

export default function Layout({ children, onLogout }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [owner, setOwner] = useState({});
  const [ghConnected, setGhConnected] = useState(false);
  const [vcConnected, setVcConnected] = useState(false);

  useEffect(() => {
    const o = JSON.parse(localStorage.getItem("apex_owner") || "{}");
    setOwner(o);
  }, []);

  // Poll connection status
  useEffect(() => {
    const interval = setInterval(() => {
      setGhConnected(!!window.__apexRuntime?.github?.connected);
      setVcConnected(!!window.__apexRuntime?.vercel?.connected);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  function handleLogout() {
    localStorage.removeItem("apex_session");
    if (window.__apexRuntime) window.__apexRuntime = {};
    if (onLogout) onLogout();
    window.location.reload();
  }

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden" style={{
      background: "radial-gradient(ellipse at 0% 0%, rgba(80,20,160,0.05) 0%, transparent 50%), #030712"
    }}>
      {/* Sidebar */}
      <div className={`flex-shrink-0 transition-all duration-200 ${sidebarOpen ? "w-56" : "w-14"} flex flex-col border-r border-gray-800/60 bg-gray-900/40`}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-800/40">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">⚡</div>
          {sidebarOpen && <span className="text-white font-bold text-sm tracking-tight">ApexControl</span>}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 space-y-0.5 px-2 overflow-y-auto">
          {NAV.map(item => {
            const active = location.pathname === item.path || (item.path !== "/" && location.pathname.startsWith(item.path));
            return (
              <Link key={item.path} to={item.path}
                className={`flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-all group ${
                  active
                    ? "bg-white/8 text-white"
                    : "text-gray-500 hover:text-gray-300 hover:bg-white/4"
                }`}
              >
                <span className="text-base flex-shrink-0 w-5 text-center">{item.icon}</span>
                {sidebarOpen && <span className="truncate">{item.label}</span>}
                {active && sidebarOpen && <div className="ml-auto w-1 h-1 rounded-full bg-purple-400" />}
              </Link>
            );
          })}
        </nav>

        {/* Connection status dots */}
        {sidebarOpen && (
          <div className="px-4 py-3 border-t border-gray-800/40 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${ghConnected ? "bg-green-400" : "bg-gray-700"}`} />
              <span className="text-xs text-gray-600">GitHub{ghConnected ? " ✓" : ""}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${vcConnected ? "bg-green-400" : "bg-gray-700"}`} />
              <span className="text-xs text-gray-600">Vercel{vcConnected ? " ✓" : ""}</span>
            </div>
          </div>
        )}

        {/* User */}
        <div className="px-2 py-3 border-t border-gray-800/40">
          <div className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/4 cursor-pointer group`} onClick={handleLogout} title="Logout">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              {(owner.username || "?")[0]?.toUpperCase()}
            </div>
            {sidebarOpen && (
              <>
                <span className="text-xs text-gray-400 truncate flex-1">{owner.username}</span>
                <span className="text-gray-700 group-hover:text-gray-500 text-xs">↩</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-3.5 border-b border-gray-800/40 bg-gray-900/20">
          <button onClick={() => setSidebarOpen(v => !v)} className="text-gray-600 hover:text-gray-400 transition-colors text-sm">
            {sidebarOpen ? "◀" : "▶"}
          </button>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-4 text-xs text-gray-600">
              <span className={ghConnected ? "text-green-500" : "text-gray-700"}>GH {ghConnected ? "●" : "○"}</span>
              <span className={vcConnected ? "text-green-500" : "text-gray-700"}>VC {vcConnected ? "●" : "○"}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-800/60 border border-gray-700/30">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
              <span className="text-xs text-gray-400">Local Mode</span>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
