import Link from "next/link";
import ClickCounter from "./ClickCounter";

async function getHealth() {
  try {
    // Server-side fetch to the health API — confirms API routes work
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const res = await fetch(`http://127.0.0.1:${process.env.NEXTJS_PORT || 3000}${basePath}/api/health/`, {
      cache: "no-store",
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export default async function TestPage() {
  const health = await getHealth();

  return (
    <main className="container">
      <header className="header">
        <div className="badge">Test Page</div>
        <h1 className="title">Routing Test</h1>
        <p className="subtitle">
          If you can see this, page routing is working correctly
        </p>
      </header>

      <div className="status-card">
        <h2>Page Routing</h2>
        <div className="status-row">
          <span className="status-label">This page URL</span>
          <span className="status-value ok">/test/</span>
        </div>
        <div className="status-row">
          <span className="status-label">Page render</span>
          <span className="status-value ok">Server-side (RSC)</span>
        </div>
        <div className="status-row">
          <span className="status-label">Navigation from home</span>
          <span className="status-value ok">Working</span>
        </div>
      </div>

      <div className="status-card">
        <h2>API Route — /api/health/</h2>
        {health ? (
          <>
            <div className="status-row">
              <span className="status-label">Status</span>
              <span className="status-value ok">{health.status}</span>
            </div>
            <div className="status-row">
              <span className="status-label">Timestamp</span>
              <span className="status-value">{health.timestamp}</span>
            </div>
            <div className="status-row">
              <span className="status-label">Environment</span>
              <span className="status-value">{health.environment}</span>
            </div>
            <div className="status-row">
              <span className="status-label">Base path</span>
              <span className="status-value">{health.basePath}</span>
            </div>
          </>
        ) : (
          <div className="status-row">
            <span className="status-label">API health check</span>
            <span className="status-value" style={{ color: "#fc8181" }}>Failed to reach /api/health/</span>
          </div>
        )}
      </div>

      <div className="info-grid">
        <div className="info-card">
          <h3>Domino Project</h3>
          <p>{health?.domino?.projectName || "—"}</p>
        </div>
        <div className="info-card">
          <h3>Domino User</h3>
          <p>{health?.domino?.userName || "—"}</p>
        </div>
      </div>

      <ClickCounter />

      <div style={{ textAlign: "center", marginTop: "2rem" }}>
        <Link href="/" style={{
          display: "inline-block",
          padding: "0.6rem 1.5rem",
          background: "linear-gradient(135deg, #667eea, #764ba2)",
          color: "#fff",
          borderRadius: "8px",
          textDecoration: "none",
          fontSize: "0.9rem",
          fontWeight: 600,
        }}>
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
