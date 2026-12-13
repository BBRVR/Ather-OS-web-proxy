# AetherOS — Web Proxy Desktop

AetherOS is a zero-dependency Node.js web proxy wrapped in a glassmorphic desktop Operating System interface.

## Built-in Apps & Features

- **Aether Browser**: Multi-tab proxied web browser with omnibox (URL or search), bookmarks bar, history, session cookie clearing, and `aether://home`.
- **Terminal**: Interactive shell (`help`, `neofetch`, `open <url>`, `curl <url>`, `stats`, `logs`, `theme`, `cloak`, `notes`).
- **Network Monitor**: Live proxy telemetry, active connection/byte counters, and searchable request inspector.
- **Web App Hub**: Curated web launchers plus custom web app shortcuts.
- **Notes**: Persistent local note editor.
- **System Settings**: Wallpapers (`aurora`, `midnight`, `sunset`, `cyber`, `obsidian`), accent colors, dark/light glass themes, search engine choice, tab cloaking presets, and panic key redirect.
- **OS Shell**: Draggable/resizable windows, bottom dock, desktop icons, right-click context menus, lock screen, and Spotlight quick launcher (`Ctrl+K`).

---

## Publish as a Live Website

### Option 1: Render (Free & Easiest — No CLI Required)

1. Create a new repository on GitHub and upload all files from this folder (`aether-os-proxy`).
2. Sign in to [render.com](https://render.com).
3. Click **New +** -> **Blueprint** (auto-detects `render.yaml`), or **New +** -> **Web Service** and connect your GitHub repo:
   - **Runtime**: `Node`
   - **Build Command**: `echo "No build required"`
   - **Start Command**: `node server.js`
   - **Health Check Path**: `/healthz`
4. Deploy — Render will give you a live HTTPS URL like `https://aether-os-proxy.onrender.com`.

### Option 2: Railway

1. Push this folder to a GitHub repository.
2. In [railway.app](https://railway.app), click **New Project** -> **Deploy from GitHub repo**.
3. Railway automatically detects `railway.json` (`node server.js` and `/healthz`).
4. Open **Settings** -> **Networking** -> **Generate Domain** to get your public HTTPS URL.

### Option 3: Fly.io

1. Install the Fly CLI and run `fly auth login`.
2. From inside this folder, run:
   ```bash
   fly launch --no-deploy
   fly deploy
   ```
   Fly.io uses `Dockerfile` and `fly.toml` (port `3000`, HTTPS forced, `/healthz` check).

---

## Local Development

Requires Node.js 18+.

```bash
node server.js
```

Then open `http://localhost:3000`.

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port the HTTP server listens on |
| `HOST` | `0.0.0.0` | Interface address to bind |

### Verification

Run the automated test suite:

```bash
node test/verify.js
```
