#!/bin/bash
# =============================================================================
# app.sh - Domino Startup Script for NextJS App
#
# Installs Nginx inside the app container to bypass the Domino Nginx sidecar's
# path routing limitations. Nginx runs on the external port (8888) and proxies
# to NextJS running on an internal port (3000).
#
# Environment Variables:
#   DOMINO_RUN_HOST_PATH  Base path set by Domino (e.g. /modelproducts/abc123)
#   APP_PORT              External port for Nginx (default: 8888)
#   NEXTJS_PORT           Internal port for NextJS server (default: 3000)
#   NODE_MAJOR            Node.js major version to install (default: 22)
# =============================================================================

set -e

EXTERNAL_PORT=${APP_PORT:-8888}
INTERNAL_PORT=${NEXTJS_PORT:-3000}
NODE_MAJOR=${NODE_MAJOR:-22}

# Strip trailing slash from base path
RAW_BASE_PATH=${DOMINO_RUN_HOST_PATH:-""}
BASE_PATH=$(echo "$RAW_BASE_PATH" | sed 's|/$||')

echo "============================================"
echo " Domino NextJS App Startup"
echo "============================================"
echo " External port (Nginx): $EXTERNAL_PORT"
echo " Internal port (NextJS): $INTERNAL_PORT"
echo " Base path: ${BASE_PATH:-"(none - running at root)"}"
echo "============================================"

# -----------------------------------------------------------------------------
# 1. Install Node.js via binary tarball (avoids apt conflicts and slow setup)
#    The Domino environment has an older Node (v12) installed as a system package.
#    Extracting directly to /usr/local overrides it cleanly with no apt conflicts.
# -----------------------------------------------------------------------------
echo "[1/5] Setting up Node.js..."

NODE_FULL_VERSION="22.22.0"

if command -v node &>/dev/null && node --version | grep -q "^v${NODE_MAJOR}\."; then
    echo "  Node.js $(node --version) already available, skipping install."
else
    echo "  Downloading Node.js ${NODE_FULL_VERSION} binary tarball..."
    curl -fsSL "https://nodejs.org/dist/v${NODE_FULL_VERSION}/node-v${NODE_FULL_VERSION}-linux-x64.tar.xz" \
        | sudo tar -xJ -C /usr/local --strip-components=1 --no-same-owner
    echo "  Installed: Node.js $(node --version), npm $(npm --version)"
fi

# -----------------------------------------------------------------------------
# 2. Install dependencies and build the NextJS app
# -----------------------------------------------------------------------------
echo "[2/5] Installing npm dependencies..."
cd "$(dirname "$0")"
npm ci --prefer-offline 2>/dev/null || npm install

echo "[3/5] Building NextJS app (basePath: '${BASE_PATH}')..."
# Disable telemetry prompt in CI/container environments
export NEXT_TELEMETRY_DISABLED=1
# DOMINO_RUN_HOST_PATH is read by next.config.js at build time
export DOMINO_RUN_HOST_PATH="$BASE_PATH"
npm run build

# -----------------------------------------------------------------------------
# 3. Install Nginx
# -----------------------------------------------------------------------------
echo "[4/5] Setting up Nginx..."

if ! command -v nginx &>/dev/null; then
    echo "  Installing Nginx..."
    if command -v apt-get &>/dev/null; then
        sudo apt-get update -qq && sudo apt-get install -y -qq nginx
    elif command -v yum &>/dev/null; then
        sudo yum install -y -q nginx
    else
        echo "  ERROR: Cannot install Nginx - unsupported package manager."
        exit 1
    fi
    echo "  Nginx installed: $(nginx -v 2>&1)"
else
    echo "  Nginx already available: $(nginx -v 2>&1)"
fi

# Create temp directories Nginx needs (avoids permission errors in containers)
mkdir -p /tmp/nginx/body /tmp/nginx/fastcgi /tmp/nginx/proxy /tmp/nginx/scgi /tmp/nginx/uwsgi

# Nginx tries to open /var/log/nginx/error.log before reading our config (which
# redirects logs to /dev/stderr). Pre-create it to suppress the permission alert.
sudo mkdir -p /var/log/nginx && sudo touch /var/log/nginx/error.log && sudo chmod 666 /var/log/nginx/error.log || true

# Write the Nginx config
NGINX_CONF=/tmp/nginx_nextjs.conf
cat > "$NGINX_CONF" <<NGINX_CONFIG
worker_processes 1;
error_log /dev/stderr warn;
pid /tmp/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    sendfile on;

    # Temp dirs inside /tmp to avoid permission issues in containers
    client_body_temp_path /tmp/nginx/body;
    fastcgi_temp_path     /tmp/nginx/fastcgi;
    proxy_temp_path       /tmp/nginx/proxy;
    scgi_temp_path        /tmp/nginx/scgi;
    uwsgi_temp_path       /tmp/nginx/uwsgi;

    access_log /dev/stdout;

    server {
        listen ${EXTERNAL_PORT};
        server_name _;

        # Domino's sidecar strips the base path before forwarding to this container.
        # e.g. a browser request for /wasantha_gamage/.../page arrives here as GET /page
        #
        # We re-add the base path when proxying to NextJS so that NextJS (which was
        # built with that basePath) receives the full path it expects.
        # e.g. GET / → proxy to http://127.0.0.1:3000/wasantha_gamage/.../
        #      GET /_next/static/x.js → proxy to http://127.0.0.1:3000/wasantha_gamage/.../_next/static/x.js
        #
        # When BASE_PATH is empty (local dev / running at root), this is a no-op.
        location / {
            proxy_pass         http://127.0.0.1:${INTERNAL_PORT}${BASE_PATH}\$request_uri;
            proxy_http_version 1.1;

            # WebSocket support (used by Next.js HMR and any WS features)
            proxy_set_header   Upgrade    \$http_upgrade;
            proxy_set_header   Connection "upgrade";

            # Forward original request metadata
            proxy_set_header   Host              \$host;
            proxy_set_header   X-Real-IP         \$remote_addr;
            proxy_set_header   X-Forwarded-For   \$proxy_add_x_forwarded_for;
            proxy_set_header   X-Forwarded-Proto \$scheme;

            proxy_cache_bypass \$http_upgrade;
            proxy_read_timeout 86400;
        }
    }
}
NGINX_CONFIG

echo "  Nginx config written to $NGINX_CONF"

# Validate the config before starting
nginx -t -c "$NGINX_CONF" 2>&1
if [ $? -ne 0 ]; then
    echo "  ERROR: Nginx config validation failed."
    exit 1
fi

# -----------------------------------------------------------------------------
# 4. Start NextJS and Nginx
# -----------------------------------------------------------------------------
echo "[5/5] Starting services..."

# Start NextJS on internal port
echo "  Starting NextJS on port $INTERNAL_PORT..."
npm run start -- -p "$INTERNAL_PORT" -H 127.0.0.1 &
NEXTJS_PID=$!

# Wait briefly for NextJS to begin listening
sleep 3

# Start Nginx on external port
echo "  Starting Nginx on port $EXTERNAL_PORT..."
nginx -c "$NGINX_CONF" -g "daemon off;" &
NGINX_PID=$!

echo ""
echo "============================================"
echo " App is running"
echo "  NextJS PID : $NEXTJS_PID (port $INTERNAL_PORT)"
echo "  Nginx PID  : $NGINX_PID  (port $EXTERNAL_PORT)"
echo "  Base path  : ${BASE_PATH:-"/"}"
echo "============================================"

# -----------------------------------------------------------------------------
# 5. Signal handling - clean shutdown
# -----------------------------------------------------------------------------
cleanup() {
    echo "Shutting down..."
    kill "$NGINX_PID" 2>/dev/null || true
    kill "$NEXTJS_PID" 2>/dev/null || true
    exit 0
}

trap cleanup SIGINT SIGTERM

# Wait for either process to exit
wait -n "$NEXTJS_PID" "$NGINX_PID" 2>/dev/null || wait
