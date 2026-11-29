# Deployment notes

This guide describes local development, not a production upgrade. Keep the working Windows installation, Docker volume and Vercel project unchanged. The local API URL in `frontend/static/js/config.js` is intentionally different from the live deployment. Never publish a personal tunnel hostname or copy `.env`, `.vercel`, account databases, media or backups to a repository.

## Local development

- Docker Desktop with Linux containers and NVIDIA GPU support for AI.
- Build the existing base image only if it is missing: `docker build -t videograb-ai:lab ./ai-lab`.
- From repository root: `docker build -f Dockerfile.ai -t cutavero:dev .`.
- Copy `.env.example` to `.env` and review settings. Set up a separate Firebase project for development: replace the public web configuration in `frontend/static/js/firebase-auth.js` and `PROJECT` / `WEB_KEY` in `backend/firebase_auth.py`; enable Google and Email/Password and authorize your frontend domain. Do not use a service account key in the frontend.
- Create a dedicated bridge: `docker network create cutavero-dev-net`. Use a separate named volume and container (do not reuse the live volume). Ensure port 8000 is free before starting.

```powershell
docker run -d --name cutavero-dev --network cutavero-dev-net --dns 1.1.1.1 --dns 8.8.8.8 --gpus all --cap-drop=ALL --cap-add=NET_ADMIN --cap-add=SETUID --cap-add=SETGID --cap-add=SETPCAP --security-opt no-new-privileges:true --cpus=6 --memory=4g --memory-swap=4g --env-file .env -v cutavero-dev-data:/app/data -p 127.0.0.1:8000:8000 cutavero:dev
```

Use `docker exec -it cutavero-dev python -m backend.accounts` for local administrator setup. Serve the frontend separately: `python -m http.server 5500 --bind 127.0.0.1 --directory frontend`. Browse `http://127.0.0.1:5500/`. The Flask HTML routes are legacy; the current frontend is served separately, not by Flask. The source archives did not contain Flask templates. API health: `curl.exe http://127.0.0.1:8000/api/health`.

For production, configure the actual HTTPS API URL locally, set the correct frontend origin, and deploy the frontend directory only. Deploy only after reviewing and testing changes. Do not connect automatic Vercel deployments until you have checked their configuration. Keep the repo private while beta security and licensing are reviewed. Commercial deployment requires a hosting plan permitting it.

Existing tests: `python -m unittest discover -s tests`. These are not comprehensive authentication, GPU or end-to-end tests. The latest 100 accepted job records per account are retained in SQLite; active work is interrupted on backend restart and processed files remain temporary. Browser sessions are tab-scoped; Firebase-backed Cutavero sessions expire after an hour. Password reset does not immediately revoke existing Cutavero sessions. Retain the database backup and test recovery before production migration.
