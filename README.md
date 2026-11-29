# Cutavero v1.1.2

Cutavero is a video processing workspace with downloading, trimming, audio extraction and GPU-based enhancement. It is currently in private development and controlled beta.

## Features

- Authorized media downloads, audio extraction and visual trimming.
- AI enhancement using Real-ESRGAN; up to 4K within eligible plan limits.
- Cancellable processing and persistent account-based history for the latest 100 accepted jobs; media files remain temporary.
- Tab-scoped session restoration, dashboard history navigation and configurable motion.
- A three-entry recent activity summary with access to the full Jobs view.
- Firebase email verification and Google sign-in (Gmail in this beta), with manual administrator approval and legacy account linking.
- Membership administration, AI allowances, and a one-time launch gift.
- Light/dark themes, branded loading animations and responsive layouts.

## Roadmap

AI frame interpolation (up to 140 FPS planned), AI clipping and a future full video editor. These are not implemented capabilities.

## Project layout

```
frontend/     Static website served separately (Vercel or local HTTP server)
backend/      Flask API, account management, processing and AI worker
ai-lab/       GPU base image recipe and development benchmark
docker/      Container egress setup and diagnostics
tests/       Existing isolated unit tests
app.py       Flask application entry point
config.py    Processing configuration
```

## Development

See [deployment notes](docs/DEPLOYMENT.md), [contribution workflow](CONTRIBUTING.md) and [changelog](docs/CHANGELOG.md). This repository snapshot uses a localhost API URL, not the owner's production tunnel. Do not deploy it over an existing installation. No database, user media or private credentials are included. Firebase public project identifiers are retained from the existing beta; use your own Firebase project for independent deployments.

Only process content you own or have permission to use. The beta has not undergone an independent security audit. No open-source license is granted by this snapshot; the owner must decide licensing before public distribution. Third-party components retain their own licenses.
