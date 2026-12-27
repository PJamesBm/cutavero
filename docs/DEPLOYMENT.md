# Setup and deployment

Needs Docker with Linux containers and NVIDIA GPU support.

## Run it locally

1. Copy `.env.example` to `.env`.
2. Use your own Firebase project. Enable Google and Email/Password sign-in, authorize your local address, then set the web config in `frontend/static/js/firebase-auth.js` and `PROJECT` and `WEB_KEY` in `backend/firebase_auth.py`.
3. Point `frontend/static/js/config.js` at `http://127.0.0.1:8000`. Don't commit that change.
4. Build the images:

   ```sh
   docker build -t videograb-ai:lab ./ai-lab
   docker build -f Dockerfile.ai -t cutavero:dev .
   docker network create cutavero-dev-net
   ```

5. Start the API:

   ```powershell
   docker run -d --name cutavero-dev --network cutavero-dev-net --dns 1.1.1.1 --dns 8.8.8.8 --gpus all --cap-drop=ALL --cap-add=NET_ADMIN --cap-add=SETUID --cap-add=SETGID --cap-add=SETPCAP --security-opt no-new-privileges:true --cpus=6 --memory=4g --memory-swap=4g --env-file .env -v cutavero-dev-data:/app/data -p 127.0.0.1:8000:8000 cutavero:dev
   ```

6. Create an admin with `docker exec -it cutavero-dev python -m backend.accounts`.
7. Serve the frontend and open <http://127.0.0.1:5500>:

   ```sh
   python -m http.server 5500 --bind 127.0.0.1 --directory frontend
   ```

Check the API with `curl http://127.0.0.1:8000/api/health`.

The container needs its own bridge network. It sets up an outbound firewall on start and exits if that fails.

## Deploy

- Deploy only `frontend/`, and replace the whole folder. Merging leaves deleted files behind.
- `config.js` on `main` has the live API address. The site breaks if a local address is merged.
- Set `FRONTEND_ORIGIN` to the site's address, or the API will refuse its requests.
- Back up the database before updating the API. Restarting it interrupts running jobs.
- The API address belongs to a private server. Change it before making this repository public.

## Settings

These go in `.env`. See `.env.example` for safe defaults.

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

## Models

Model files are too big for Git.

- Real-ESRGAN downloads while the images build.
- RealBasicVSR needs `realbasicvsr.pth` (148 MB) in `backend/realbasicvsr_assets/`. Its checksum is verified when it loads.
- `Dockerfile.tensorrt` and `Dockerfile.realbasicvsr` add the faster x4plus engine. It needs `x4plus-fp16-192.ts` in the project root, compiled for your GPU. Without it, x4plus runs on plain PyTorch.

## Good to know

- Sessions belong to one browser tab, and Firebase sessions last an hour.
- Changing a password in Firebase doesn't end a Cutavero session that's already open.
- Accounts keep their last 100 jobs. Finished files are deleted after about six hours.
- `templates/` and the root `static/` folder are the original interface, which Flask still serves at `/`.
