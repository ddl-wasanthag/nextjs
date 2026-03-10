import Link from "next/link";

// This is a Server Component - environment variables are available directly.
// For client components, use NEXT_PUBLIC_* prefixed env vars instead.

export default function Home() {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/";
  const nodeEnv = process.env.NODE_ENV || "unknown";
  const dominoProjectName = process.env.DOMINO_PROJECT_NAME || "—";
  const dominoRunId = process.env.DOMINO_RUN_ID || "—";
  const now = new Date().toUTCString();

  return (
    <main className="container">
      <header className="header">
        <div className="badge">Domino Data Lab</div>
        <h1 className="title">NextJS App</h1>
        <p className="subtitle">
          Running on Domino via custom Nginx reverse proxy
        </p>
      </header>

      <div className="status-card">
        <h2>App Status</h2>
        <div className="status-row">
          <span className="status-label">Status</span>
          <span className="status-value ok">Running</span>
        </div>
        <div className="status-row">
          <span className="status-label">Environment</span>
          <span className="status-value">{nodeEnv}</span>
        </div>
        <div className="status-row">
          <span className="status-label">Base Path</span>
          <span className="status-value">{basePath || "/"}</span>
        </div>
        <div className="status-row">
          <span className="status-label">Server Time (UTC)</span>
          <span className="status-value">{now}</span>
        </div>
      </div>

      <div className="info-grid">
        <div className="info-card">
          <h3>Domino Project</h3>
          <p>{dominoProjectName}</p>
        </div>
        <div className="info-card">
          <h3>Domino Run ID</h3>
          <p>{dominoRunId}</p>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: "2rem" }}>
        <Link href="/test/" style={{
          display: "inline-block",
          padding: "0.6rem 1.5rem",
          background: "linear-gradient(135deg, #667eea, #764ba2)",
          color: "#fff",
          borderRadius: "8px",
          textDecoration: "none",
          fontSize: "0.9rem",
          fontWeight: 600,
        }}>
          Run routing tests →
        </Link>
      </div>

      <footer className="footer">
        <p>NextJS {process.env.npm_package_dependencies_next || "15"} &mdash; Built for Domino Data Lab</p>
      </footer>
    </main>
  );
}
