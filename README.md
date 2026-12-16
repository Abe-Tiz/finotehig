# Catchy Finote-hig — Legal Case & Practice Management Platform

A full-stack legal case and practice management platform built with a **React + Vite + Tailwind CSS** frontend and a **Python Flask + MongoDB + Socket.IO** backend.

For system architecture and module details, see [docs/SYSTEM_DESIGN_ARCHITECTURE.md](docs/SYSTEM_DESIGN_ARCHITECTURE.md).

---

## CI/CD Workflows & Purpose

This repository uses two GitHub Actions workflows so code changes are checked automatically and deployed cleanly to **Staging** and **Production** on cPanel without building heavy Node bundles on the server or overwriting server secrets.

| Workflow | File | Triggers | Purpose |
| --- | --- | --- | --- |
| **CI Verification** | `.github/workflows/ci.yml` | Pull requests to `staging` or `main`, and pushes to feature branches | Installs Node 22 dependencies, verifies `vite build` produces `dist/index.html` and `dist/.htaccess`, runs advisory ESLint, and syntax-checks all backend Python modules. |
| **Deploy to cPanel** | `.github/workflows/deploy.yml` | Push to `staging`, push to `main`, or manual **Run workflow** (`workflow_dispatch`) | Builds the frontend using environment-specific `VITE_*` variables, verifies backend syntax, uploads `dist/` and `backend/` via `rsync` over SSH, and restarts cPanel Phusion Passenger (`tmp/restart.txt`). |

### Branch & Environment Mapping

- **`staging` branch → `staging` GitHub Environment:** Automatically deploys updates to your cPanel staging domain/app so you can test new features safely before touching production.
- **`main` branch → `production` GitHub Environment:** Automatically deploys verified changes to your live cPanel production domain/app (protect this environment with **Required reviewers** in GitHub).
- **Manual deploy (`workflow_dispatch`):** Lets you trigger a deployment from the **Actions** tab, choose `staging` or `production`, and optionally set `install_requirements = true` when `backend/requirements.txt` has changed.

---

## Why This Design Follows cPanel Best Practices

1. **Frontend builds on GitHub, not on cPanel:** Vite 8 requires Node.js `>= 20` and builds faster with GitHub Actions memory/CPU. Only the static `frontend/dist/` output (including `dist/.htaccess` for React Router SPA fallback) is uploaded to cPanel.
2. **Server secrets and user uploads are preserved:** Backend `rsync` excludes `.env`, `.env.*`, `venv/`, `logs/`, `storage/`, `static/uploads/`, `tmp/`, and `tests/`, so live credentials and uploaded client documents are never touched or deleted.
3. **AutoSSL stays intact:** Frontend `rsync` excludes `.well-known/`, `cgi-bin/`, and `error_log` inside `public_html`/document root so Let's Encrypt / AutoSSL renewals never break.
4. **Zero-click Passenger restarts:** Touching `tmp/restart.txt` inside the backend folder signals cPanel's Phusion Passenger (`wsgi.py` → `application`) to reload cleanly on the next request.
5. **No overlapping deployments:** Concurrency groups ensure two pushes to the same branch queue rather than corrupting an active `rsync`.

---

## One-Time cPanel Setup (Do Once per Environment)

Repeat these steps for **Staging** (e.g., `staging.yourdomain.com` + `api-staging.yourdomain.com`) and **Production** (e.g., `yourdomain.com` + `api.yourdomain.com`):

### 1. Domains & SSL
- Point your frontend domain/subdomain document root to its own folder (for example: `/home/USERNAME/public_html` for production, `/home/USERNAME/staging.yourdomain.com` for staging).
- Point your API subdomain (`api.yourdomain.com` / `api-staging.yourdomain.com`) and ensure **AutoSSL / HTTPS** is active on both frontend and API domains (`ProductionConfig` rejects non-HTTPS URLs).

### 2. Backend Python App in cPanel
1. Open **cPanel → Setup Python App → Create Application**:
   - **Python version:** `3.12` (or `3.11+`)
   - **Application root:** e.g. `catchy-backend` (production) or `catchy-backend-staging` (staging)
   - **Application URL:** your API domain/subdomain
   - **Application startup file:** `wsgi.py`
   - **Application Entry point:** `application`
2. Note the virtualenv Python path shown at the top of cPanel's Python App page (for example `/home/USERNAME/virtualenv/catchy-backend/3.12/bin/python`). You will put this in `CPANEL_PYTHON_BIN`.
3. Install Python dependencies once via cPanel Terminal (shared hosting tip: omit heavy local-LLM packages such as `torch` and `llama-cpp-python` if using Gemini API and RAM/disk are limited).

### 3. Create Server `.env` (`backend/.env`)
Create `/home/USERNAME/catchy-backend/.env` directly on the server (never commit `.env` to Git). When `FLASK_ENV=production` (the default in `wsgi.py`), `ProductionConfig.validate()` requires:

- `FLASK_ENV=production`
- `SECRET_KEY` (32+ random characters, unique)
- `JWT_SECRET_KEY` (32+ random characters, **different** from `SECRET_KEY`)
- `MASTER_ENCRYPTION_KEY` (32+ random characters)
- `MONGO_URI` (e.g., MongoDB Atlas connection string) and `MONGO_DB_NAME` (use separate DB names for staging and production!)
- `REDIS_URL` (reachable Redis instance, e.g. managed Redis or local Redis)
- `BACKEND_PUBLIC_BASE_URL` (must start with `https://`, e.g. `https://api.yourdomain.com`)
- `CORS_ORIGINS` (must contain `https://` frontend origins only, no `*`, e.g. `https://yourdomain.com,https://www.yourdomain.com`)
- Payment, mail/SMS, Telegram (`TELEGRAM_BOT_TOKEN`), and Gemini (`GEMINI_API_KEY`) keys as needed.

> **Shared hosting cron jobs:** If cPanel cannot run persistent Celery workers/Beat, set `CPANEL_CRON_MODE=1` in both the cPanel Python App environment variables and `backend/.env`, and configure the cron entries documented in [backend/CPANEL_CRON.md](backend/CPANEL_CRON.md).

### 4. Seed the Database (First Deploy Only)
In cPanel Terminal inside your backend directory with the virtualenv activated:
```bash
python -m migrations.seed_manager
```
See [backend/migrations/README.md](backend/migrations/README.md) for admin credential overrides and options.

### 5. Authorize an SSH Deploy Key
Generate a dedicated keypair (do not use your personal passphrase-protected key unless you plan to manage it separately):
```bash
ssh-keygen -t ed25519 -f catchy_cpanel_deploy -N ""
```
- Add the **public** key (`catchy_cpanel_deploy.pub`) in **cPanel → SSH Access → Manage SSH Keys → Import Key** and click **Authorize**.
- Copy the **private** key (`catchy_cpanel_deploy`) for the GitHub Environment secret `CPANEL_SSH_PRIVATE_KEY`.

---

## One-Time GitHub Setup

In GitHub, open **Repository → Settings → Environments**, and create two environments: **`staging`** and **`production`**.

- On **`production`**, enable **Deployment protection rules → Required reviewers** so a team member must approve before code reaches live users.
- Optionally set **Deployment branches and tags** so `production` accepts only `main` and `staging` accepts only `staging`.

### Environment Secrets (Set inside BOTH `staging` and `production`)

| Secret Name | Example Value | Description |
| --- | --- | --- |
| `CPANEL_SSH_HOST` | `server.yourhost.com` (or IP) | SSH hostname of your cPanel server |
| `CPANEL_SSH_PORT` | `22` (or `2222` on some hosts) | SSH port (defaults to `22` if omitted) |
| `CPANEL_SSH_USER` | `cpaneluser` | Your cPanel account username |
| `CPANEL_SSH_PRIVATE_KEY` | `-----BEGIN OPENSSH PRIVATE KEY-----...` | Private SSH key authorized in cPanel |
| `CPANEL_FRONTEND_PATH` | `/home/cpaneluser/public_html` | Absolute path to frontend document root (different for staging vs production) |
| `CPANEL_BACKEND_PATH` | `/home/cpaneluser/catchy-backend` | Absolute path to cPanel Python App root (different for staging vs production) |
| `CPANEL_PYTHON_BIN` | `/home/cpaneluser/virtualenv/catchy-backend/3.12/bin/python` | Full path to cPanel virtualenv Python (used only when `install_requirements=true`) |
| `CPANEL_SSH_KNOWN_HOSTS` | *(optional)* | Output of `ssh-keyscan -p PORT HOST` to pin host key instead of auto-scanning |

### Environment Variables (Set inside BOTH `staging` and `production`)

Look at [frontend/.env.production.example](frontend/.env.production.example) for the frontend build variables injected into Vite at build time:

| Variable Name | Example (`staging`) | Example (`production`) |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://api-staging.yourdomain.com/api/v1` | `https://api.yourdomain.com/api/v1` |
| `VITE_API_URL` | `https://api-staging.yourdomain.com` | `https://api.yourdomain.com` |
| `VITE_WS_URL` | `https://api-staging.yourdomain.com` | `https://api.yourdomain.com` |
| `VITE_SOCKET_URL` | `https://api-staging.yourdomain.com` | `https://api.yourdomain.com` |
| `VITE_DEFAULT_LANGUAGE` | `en` | `en` |
| `VITE_MAX_UPLOAD_MB` | `25` | `25` |
| `HEALTHCHECK_URL` *(optional)* | `https://api-staging.yourdomain.com/health` | `https://api.yourdomain.com/health` |

---

## Daily Usage

1. Create the `staging` branch once from `main` and push it:
   ```bash
   git checkout -b staging
   git push -u origin staging
   ```
2. Work on feature branches (`git checkout -b feat/my-change`), then open a **Pull Request → `staging`**:
   - **CI Verification** runs automatically.
3. Merge the PR into `staging`:
   - **Deploy to cPanel** builds the frontend with staging variables, syncs backend + frontend to your cPanel staging paths, and restarts Passenger.
4. Test the staging site thoroughly.
5. Open a **Pull Request from `staging` → `main`** and merge:
   - If **Required reviewers** is enabled on `production`, approve the deployment in GitHub Actions to roll out to production.
6. Whenever `backend/requirements.txt` changes, trigger **Actions → Deploy to cPanel → Run workflow**, select the target environment, and check **`install_requirements`**.

---

## Troubleshooting

- **Backend returns 500 or health check fails after deploy:** Check `stderr.log` / `backend/logs/` on cPanel. Most first-time errors come from missing variables required by `ProductionConfig.validate()` (`REDIS_URL` unreachable, `SECRET_KEY == JWT_SECRET_KEY`, short encryption keys, or non-HTTPS `CORS_ORIGINS`).
- **Frontend refreshes return 404 on routes like `/app/cases`:** Ensure `dist/.htaccess` was uploaded (`Options -Indexes` + `RewriteRule ^ index.html [L]`) and Apache `mod_rewrite` is enabled.
- **Node/Vite build issue locally:** The frontend uses Vite 8 (`rolldown`), which requires **Node.js `>= 20`** (`nvm use 22`).
