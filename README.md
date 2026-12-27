# Cutavero

**Create beyond the frame.** A video workspace in one browser tab: download from a link, restore old footage with AI, and edit on a real timeline. Built independently in the Philippines in 2026 and currently a controlled beta (v1.1.3).

## What it does

| Area | What you can do |
| --- | --- |
| **Download** | Read a supported link, choose a resolution or audio only (MP3, M4A), trim to a range, and save it. |
| **Restore** | Clean up a short clip with AI, at its own size or up to 4K, within plan limits. |
| **Studio** | Edit in the browser: titles, transitions, music, voice recording, looks, colour, motion and export. Projects and imported files stay on the device. |
| **Activity** | Follow, cancel and review the latest 100 accepted jobs on the account. |
| **Accounts** | Firebase email and Google sign-in, manual administrator approval, memberships and a one-time AI launch gift. |

Dark and light themes, phone and tablet layouts, and reduced motion are supported.

## AI restoration

The server picks the model from the chosen mode and the size of the source (`backend/ai_models.py`).

| Mode | Source | Model |
| --- | --- | --- |
| Fast | Any accepted clip | Real-ESRGAN General x4v3 |
| High quality | Landscape, 144p to 480p, within the supported widths | RealBasicVSR |
| High quality | Everything else | Real-ESRGAN x4plus, with an optional compiled TensorRT engine |

Model weights are not stored in this repository. See [deployment notes](docs/DEPLOYMENT.md#ai-models).

## Plan limits

| | Free | Plus | Pro |
| --- | --- | --- | --- |
| Download height | 1080p | 1440p | 4320p |
| File size | 500 MiB | 2,000 MiB | 10,000 MiB |
| Jobs a day | 5 | 30 | 100 |
| AI jobs a day | Launch gift, when offered | 1, up to 1080p | 3, up to 4K |

AI clips for these plans can be up to 10 seconds, 100 MiB, 720p and 30 FPS. The server enforces every limit. There is no online checkout.

## How it fits together

```
frontend/   Static site, served separately (Vercel or any static host). No build step.
backend/    Flask API: accounts, jobs, downloads and the AI worker
ai-lab/     Recipe for the GPU base image, and a benchmark
docker/     Outbound firewall and egress check
tests/      Unit tests
docs/       Deployment, frontend and change notes
app.py      Flask entry point
config.py   Processing limits and allowed sites
```

The frontend is described in [docs/FRONTEND.md](docs/FRONTEND.md).

## Run it locally

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). In short: build the AI image, start the API on port 8000, then serve the frontend:

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

`frontend/static/js/config.js` holds the API address, and the committed copy points at the live server. Point it at `http://127.0.0.1:8000` while you develop, and leave that change out of your commits.

## Security

- Links are checked before use. Private, local and link-local addresses are refused, and every redirect is checked again.
- The container refuses to start without its outbound firewall, then drops to an unprivileged user.
- New accounts need administrator approval. Sessions started through Firebase last one hour.
- Finished files are served through signed tickets, and temporary files are removed after about six hours.

Cutavero has not had an independent security audit. Report suspected problems privately to the maintainer, not in a public issue.

## Not built yet

AI Clips is shown in the app as a concept only. AI frame interpolation (up to 140 FPS) is planned. Neither has a confirmed date.

## Using it responsibly

Only process media you own or have permission to use. No open-source licence is granted by this repository. Third-party components keep their own licences.
