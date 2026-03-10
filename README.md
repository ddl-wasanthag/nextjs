# Domino NextJS App

A NextJS application designed to run on **Domino Data Lab** as a web app, using a custom Nginx reverse proxy installed inside the app container to work around the limitations of Domino's Nginx sidecar.

---

## Background: The Domino Nginx Sidecar Problem

Domino app pods include an Nginx sidecar that acts as a reverse proxy. It exposes apps at a sub-path such as:

```
https://your-domino.example.com/modelproducts/<app-id>/
```

The sidecar has limited flexibility with path routing — it cannot reliably handle:
- Dynamic base path configuration for frameworks
- Complex `proxy_pass` rewrites
- Proper WebSocket upgrade headers for all frameworks

### Solution

Install a **custom Nginx inside the app container**. The flow is:

```
Browser
  → Domino Nginx sidecar (port 8888, passes through)
    → App Container: Custom Nginx (port 8888)
      → NextJS server (port 3000, localhost only)
```

Domino's sidecar **strips the base path** before forwarding requests to port 8888. For example, a browser request for `/wasantha_gamage/nextjs/.../page` arrives at our Nginx as `GET /page`. Nginx **re-adds the base path** when proxying to NextJS, so NextJS (built with that `basePath`) receives the full path it expects.

---

## File Structure

```
domino-nextjs-app/
├── app.sh              # Domino entry point — installs deps, builds, starts Nginx + NextJS
├── next.config.js      # NextJS config — reads DOMINO_RUN_HOST_PATH for basePath
├── package.json        # Dependencies (Next 15, React 19)
├── .dominoignore       # Prevents generated dirs from exceeding Domino's file save limit
├── src/
│   └── app/
│       ├── layout.js           # Root layout (App Router)
│       ├── page.js             # Home page — displays runtime environment info
│       ├── globals.css         # Global styles
│       ├── api/
│       │   └── health/
│       │       └── route.js    # GET /api/health/ — JSON health check endpoint
│       └── test/
│           ├── page.js         # /test/ — routing + interactivity test page
│           └── ClickCounter.js # Client component with React state (click counter)
└── README.md
```

---

## How It Works

### `app.sh` (Domino Entry Point)

Set this as the entry point in your Domino app configuration. It performs 5 steps:

| Step | Action |
|------|--------|
| 1 | Installs Node.js 22 by downloading the binary tarball directly to `/usr/local` (avoids apt conflicts with older system Node) |
| 2 | Runs `npm install` and `npm run build` (with `DOMINO_RUN_HOST_PATH` and `NEXT_TELEMETRY_DISABLED` set) |
| 3 | Installs Nginx via `apt-get` if not present |
| 4 | Writes Nginx config to `/tmp/nginx_nextjs.conf`, pre-creates the Nginx error log, and validates the config |
| 5 | Starts NextJS on port 3000 (localhost), Nginx on port 8888, handles shutdown signals |

### `next.config.js` (Base Path Configuration)

NextJS requires `basePath` to be set at **build time**. `app.sh` ensures `DOMINO_RUN_HOST_PATH` is exported before running `npm run build`, so the correct sub-path is baked into the built app.

```js
// next.config.js reads this at build time:
const basePath = process.env.DOMINO_RUN_HOST_PATH || "";
```

This means every internal link (`<Link href="/about">`) and every asset (`/_next/static/...`) is automatically prefixed with the correct base path.

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DOMINO_RUN_HOST_PATH` | Yes (set by Domino) | `""` | Sub-path at which Domino exposes the app (e.g. `/modelproducts/abc123`) |
| `APP_PORT` | No | `8888` | External port Nginx listens on |
| `NEXTJS_PORT` | No | `3000` | Internal port NextJS server runs on |
| `NODE_MAJOR` | No | `22` | Node.js major version to install via NodeSource apt repo |

Standard Domino environment variables available in the app:

| Variable | Description |
|----------|-------------|
| `DOMINO_PROJECT_NAME` | Name of the Domino project |
| `DOMINO_RUN_ID` | ID of the current run |
| `DOMINO_USER_NAME` | Domino username |

---

## Local Development

To run locally without Domino:

```bash
cd domino-nextjs-app

# Install dependencies
npm install

# Run dev server (no basePath)
npm run dev
# → http://localhost:3000

# To test with a base path:
DOMINO_RUN_HOST_PATH=/modelproducts/test npm run dev
```

> **Note:** In development (`next dev`), `basePath` is applied but assets are served by the Next.js dev server directly — no Nginx needed.

---

## Deploying to Domino

1. Push this directory to a Git repository connected to your Domino project.
2. In your Domino App configuration, set the **entry point** to `app.sh`.
3. Ensure port **8888** is exposed.
4. Domino will automatically set `DOMINO_RUN_HOST_PATH` when the app starts.
5. `app.sh` will read it, build NextJS with the correct `basePath`, and start both services.

### Domino App Settings Summary

| Setting | Value |
|---------|-------|
| Entry point | `app.sh` |
| Exposed port | `8888` |
| renderIFrame | `true` |

---

## Extending the App

### Adding Pages

Create files under `src/app/` following the Next.js App Router convention:

```
src/app/
├── page.js           → /
├── about/
│   └── page.js       → /about
└── dashboard/
    └── page.js       → /dashboard
```

All routes automatically include the `basePath` — no manual prefix needed.

### Adding API Routes

```
src/app/
└── api/
    └── data/
        └── route.js  → /api/data  (GET, POST, etc.)
```

### Using Environment Variables in Client Components

```js
// Server component — direct access
const value = process.env.MY_SERVER_VAR;

// Client component — must use NEXT_PUBLIC_ prefix
const value = process.env.NEXT_PUBLIC_MY_VAR;
// Set in app.sh: export NEXT_PUBLIC_MY_VAR=value before npm run build
```

---

## Important: `.dominoignore`

The `.dominoignore` file tells Domino **not** to save certain directories back to project storage after a run. Without it, Domino attempts to save everything and will exceed its 10,000-file save limit, causing the pod to be killed.

```
node_modules/        ← ~17,000+ npm packages — reinstalled fresh every startup
.next/               ← Next.js build output — rebuilt fresh every startup
.Trash-12574/        ← Domino system directory
.ipynb_checkpoints/  ← Jupyter notebook checkpoints
```

`node_modules/` and `.next/` are always regenerated by `app.sh` on startup so there is no need to persist them. If you see the pod being killed shortly after `npm install` starts, this file is likely missing or not committed.

---

## Available Routes

| Route | Description |
|-------|-------------|
| `/` | Home page — app status, Domino env vars |
| `/test/` | Routing test page — server rendering, API call, click counter |
| `/api/health/` | JSON health check — status, timestamp, Domino context |

---

## Troubleshooting

**App not loading / 502 Bad Gateway**
- Check that NextJS started successfully: look for `Ready` in logs before Nginx starts
- `app.sh` waits 3 seconds after starting NextJS; increase `sleep 3` if the server is slow to start on your hardware tier

**Page or API route returning 404 (`/test/`, `/api/health/`)**
- The app must be **restarted** after new files are added — `npm run build` only runs at startup
- Verify the files exist on the server with `tree /mnt/src/app` before restarting
- Ensure `api/health/route.js` is nested correctly (not `api/route.js`)

**Assets returning 404 (`/_next/static/...`)**
- Confirm `DOMINO_RUN_HOST_PATH` was set correctly before `npm run build`
- The built app's asset paths must match the path Domino exposes

**Nginx fails to start**
- Check `/tmp/nginx_error.log` for errors
- Ensure `/tmp/nginx/` subdirectories were created (done automatically by `app.sh`)

**Base path not applied**
- `basePath` is a **build-time** setting in Next.js — the app must be rebuilt if `DOMINO_RUN_HOST_PATH` changes
- `app.sh` always rebuilds on startup, so restarting the Domino app picks up any path changes automatically
