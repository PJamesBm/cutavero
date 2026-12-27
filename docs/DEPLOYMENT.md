# Deployment notes

These notes cover running Cutavero locally and preparing a deployment. Test in a separate container and volume, and keep the working installation, its Docker volume and its Vercel project unchanged until you are ready. Never commit `.env`, `.vercel`, account databases, media or backups.

## Before deploying a frontend change

- `frontend/static/js/config.js` holds the live API address, and the live site needs it. Do not merge a local address into `main`.
- That address points at a private server. Before making this repository public, move it out of Git and remove it from the history, or change it.
- Replace the whole `frontend` folder instead of merging it, because files are sometimes removed.
- If Vercel deploys automatically from this repository, a merge to `main` can update the live site.

## Local development

- Docker Desktop with Linux containers and NVIDIA GPU support for AI.
- Build the existing base image only if it is missing: `docker build -t videograb-ai:lab ./ai-lab`.
- From repository root: `docker build -f Dockerfile.ai -t cutavero:dev .`.
- Point `frontend/static/js/config.js` at `http://127.0.0.1:8000`, and leave that change out of your commits.
- Copy `.env.example` to `.env` and review settings. Set up a separate Firebase project for development: replace the public web configuration in `frontend/static/js/cutavero-firebase10.js` and `PROJECT` / `WEB_KEY` in `backend/firebase_auth.py`; enable Google and Email/Password and authorize your frontend domain. Do not use a service account key in the frontend.
- Create a dedicated bridge: `docker network create cutavero-dev-net`. Use a separate named volume and container (do not reuse the live volume). Ensure port 8000 is free before starting.

```powershell
docker run -d --name cutavero-dev --network cutavero-dev-net --dns 1.1.1.1 --dns 8.8.8.8 --gpus all --cap-drop=ALL --cap-add=NET_ADMIN --cap-add=SETUID --cap-add=SETGID --cap-add=SETPCAP --security-opt no-new-privileges:true --cpus=6 --memory=4g --memory-swap=4g --env-file .env -v cutavero-dev-data:/app/data -p 127.0.0.1:8000:8000 cutavero:dev
```

Use `docker exec -it cutavero-dev python -m backend.accounts` for local administrator setup. Serve the frontend separately: `python -m http.server 5500 --bind 127.0.0.1 --directory frontend`. Browse `http://127.0.0.1:5500/`. The Flask HTML routes and `templates/` are legacy. The current frontend is served separately, not by Flask. API health: `curl.exe http://127.0.0.1:8000/api/health`.

For production, check the HTTPS API address in `config.js`, set the matching `FRONTEND_ORIGIN`, and deploy the frontend directory only. Do not connect automatic Vercel deployments until you have checked their configuration. Keep the repo private while beta security and licensing are reviewed. Commercial deployment requires a hosting plan permitting it.

Existing tests: `python -m unittest discover -s tests`. These are not comprehensive authentication, GPU or end-to-end tests. The latest 100 accepted job records per account are retained in SQLite; active work is interrupted on backend restart and processed files remain temporary. Browser sessions are tab-scoped; Firebase-backed Cutavero sessions expire after an hour. Password reset does not immediately revoke existing Cutavero sessions. Retain the database backup and test recovery before production migration.

## Settings

Set these in your own `.env`. Never commit that file.

| Name | Purpose |
| --- | --- |
| `VIDEOGRAB_DB` | Path to the account database |
| `FRONTEND_ORIGIN` | The one extra website address allowed to call the API |
| `CUTAVERO_FIREBASE_ENABLED` | `1` turns on Firebase sign-in |
| `EMAIL_VERIFICATION_REQUIRED` | `1` requires verified email without Firebase |
| `VIDEOGRAB_AI_ADMIN_ENABLED` | `1` allows administrators to use AI |
| `VIDEOGRAB_AI_MEMBERS_ENABLED` | `1` allows eligible members to use AI |
| `VIDEOGRAB_AI_TRIAL_ENABLED` | `1` offers the launch gift. Members' AI must be on too |
| `VIDEOGRAB_MEMBERSHIP_REQUESTS_ENABLED` | `1` accepts membership requests |
| `RESEND_API_KEY`, `VIDEOGRAB_MAIL_FROM`, `VIDEOGRAB_PUBLIC_URL` | Account email. All three are needed. The key is a secret |
| `VIDEOGRAB_BILLING_SANDBOX`, `VIDEOGRAB_DEV_CHECKOUT_ENABLED`, `VIDEOGRAB_BILLING_TEST_EMAIL` | Simulated billing for development only |
| `CUTAVERO_LOCAL_TRT_MONITOR` | `1` checks the GPU temperature more often and logs the worker |

## AI models

Weights are excluded from Git because of their size.

- **Real-ESRGAN** x2plus, x4plus and General x4v3 are downloaded from the official releases while the images build.
- **RealBasicVSR** needs `realbasicvsr.pth` (about 148 MB) in `backend/realbasicvsr_assets/`. The backend checks its SHA-256 prefix before loading it. High-quality restoration of supported sources fails without this file.
- **TensorRT** is optional. If `/opt/vg-ai/x4plus-fp16-192.ts` is in the image, x4plus uses it. It has to be compiled for the GPU in use.

## Known test failures

4 of the 33 unit tests fail. They are in `tests/test_ai_models.py` and still expect the Real-ESRGAN models that were used before RealBasicVSR was added. The backend code is newer than those tests.
