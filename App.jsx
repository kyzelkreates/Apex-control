import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Auth from "./Auth";
import Layout from "./Layout";
import Overview from "./Overview";
import GitHubManager from "./GitHubManager";
import VercelManager from "./VercelManager";
import AICommandCenter from "./AICommandCenter";
import Integrations from "./Integrations";
import ActivityLogs from "./ActivityLogs";
import Settings from "./Settings";

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Initialize runtime memory namespace
    if (!window.__apexRuntime) window.__apexRuntime = {};

    // Check existing session on load
    try {
      const session = JSON.parse(localStorage.getItem("apex_session") || "null");
      const owner = localStorage.getItem("apex_owner");
      if (session && owner && session.expires > Date.now()) {
        setAuthenticated(true);
      }
    } catch {}
    setChecking(false);
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex gap-1.5">
          {[0,1,2].map(i => (
            <div key={i} className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return <Auth onAuthenticated={() => setAuthenticated(true)} />;
  }

  return (
    <Layout onLogout={() => setAuthenticated(false)}>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/GitHubManager" element={<GitHubManager />} />
        <Route path="/VercelManager" element={<VercelManager />} />
        <Route path="/AICommandCenter" element={<AICommandCenter />} />
        <Route path="/Integrations" element={<Integrations />} />
        <Route path="/ActivityLogs" element={<ActivityLogs />} />
        <Route path="/Settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
