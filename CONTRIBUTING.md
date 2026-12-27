# Contributing

Cutavero is a private beta, so contributors are added by invitation.

1. Set up the project with [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
2. Branch off `main`, for example `fix/job-status` or `feat/trim-controls`.
3. Run `python -m unittest discover -s tests`. For frontend changes, also check both themes on desktop and mobile.
4. Open a pull request that says what changed and how you tested it.

Format Python with Black and the frontend with Prettier. Both are already configured.

Use your own `.env`, Firebase project, Docker volume and test accounts. Never commit credentials, databases, private media or a changed `config.js`.

Found a security problem? Tell the maintainer privately instead of opening an issue.
