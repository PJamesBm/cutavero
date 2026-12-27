<p align="center">
  <img src="frontend/static/img/cutavero.svg" width="72" alt="">
</p>

<h1 align="center">Cutavero</h1>

<p align="center">Download, restore and edit video in one browser tab.</p>

![Cutavero landing page](docs/images/landing.webp)

Cutavero is a video workspace built in the Philippines. Paste a link to save a video or just its audio, clean up old footage with AI, then finish it on a real timeline. It's in private beta, currently v1.1.3.

## Download

Trim before you save, and pick a size up to 8K depending on the source and your plan. Audio can be saved as MP3 or M4A.

![Download page](docs/images/download.webp)

## Restore

Cleans up short, low-quality clips at their own size or up to 4K. Fast mode uses Real-ESRGAN. High quality uses RealBasicVSR for small landscape clips and Real-ESRGAN x4plus for the rest.

![Restore page](docs/images/restore.webp)

## Studio

A multi-track editor with titles, transitions, music, voice recording, colour and export. It runs in the browser, and projects never leave your device.

![Studio editor](docs/images/studio.webp)

## Stack

- **Frontend:** HTML, CSS and JavaScript with WebGL. No framework, no build step.
- **Backend:** Python, Flask, SQLite, yt-dlp and FFmpeg
- **AI:** PyTorch, Real-ESRGAN, RealBasicVSR and TensorRT on an NVIDIA GPU
- **Sign-in:** Firebase, with every new account approved by an admin

```
frontend/   website and workspace
backend/    API, accounts, jobs and the AI worker
docker/     container firewall
ai-lab/     GPU base image and benchmark
tests/      unit tests
```

## Getting started

You need Docker with NVIDIA GPU support. Setup is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Once the API is running on port 8000:

```sh
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Run the tests with `python -m unittest discover -s tests`.

## Plans

| | Free | Plus | Pro |
| --- | --- | --- | --- |
| Max download | 1080p | 1440p | 4320p |
| Max file size | 500 MiB | 2,000 MiB | 10,000 MiB |
| Jobs per day | 5 | 30 | 100 |
| AI jobs per day | one-time gift | 1 (1080p) | 3 (4K) |

## Next

- AI clip editor (there's a concept of it in the app)
- Frame interpolation up to 140 FPS

## License

All rights reserved. Third-party code, fonts and models keep their own licenses. Only process media you own or have permission to use.
