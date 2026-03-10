"use client";

import { useState } from "react";

export default function ClickCounter() {
  const [count, setCount] = useState(0);

  return (
    <div className="status-card">
      <h2>Client-side Interactivity</h2>
      <div className="status-row">
        <span className="status-label">React state</span>
        <span className="status-value ok">Working</span>
      </div>
      <div className="status-row">
        <span className="status-label">Click count</span>
        <span className="status-value" style={{ fontSize: "1.4rem", fontWeight: 700, color: "#667eea" }}>
          {count}
        </span>
      </div>
      <div style={{ marginTop: "1.25rem", display: "flex", gap: "0.75rem" }}>
        <button
          onClick={() => setCount((c) => c + 1)}
          style={{
            flex: 1,
            padding: "0.6rem 1rem",
            background: "linear-gradient(135deg, #667eea, #764ba2)",
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            fontSize: "0.9rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Click me +1
        </button>
        <button
          onClick={() => setCount(0)}
          style={{
            padding: "0.6rem 1rem",
            background: "transparent",
            color: "#94a3b8",
            border: "1px solid #2a2d3e",
            borderRadius: "8px",
            fontSize: "0.9rem",
            cursor: "pointer",
          }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
