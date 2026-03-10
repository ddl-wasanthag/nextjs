import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "/",
    domino: {
      projectName: process.env.DOMINO_PROJECT_NAME || null,
      runId: process.env.DOMINO_RUN_ID || null,
      userName: process.env.DOMINO_USER_NAME || null,
    },
  });
}
