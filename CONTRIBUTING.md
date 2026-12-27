# Contributing to Cutavero

Cutavero is a private beta. Repository access is for authorized contributors; it does not grant access to production accounts, credentials or deployment systems.

## Workflow

1. Clone the repository and read [local development instructions](docs/DEPLOYMENT.md).
2. Update `main` before starting work: `git switch main` and `git pull --ff-only origin main`.
3. Create a branch such as `fix/job-status` or `feat/trim-controls`.
4. Make focused changes; check `git diff` and `git status` before committing.
5. Run `python -m unittest discover -s tests` from the root. For frontend changes, also test the affected views at desktop and mobile widths.
6. Push your branch and open a pull request against `main`. Describe the problem, changes, tests and any limitations. Ask the maintainer to review and merge.

Do not push directly to `main`, force-push shared branches, rewrite release tags or deploy to production without the maintainer's approval. These are team conventions, not an enforced permission boundary.

## Development data and security

Use your own local `.env`, separate Firebase project, separate Docker container and volume, and test accounts. `frontend/static/js/config.js` holds the live API address, so point it at your local server while developing and do not commit that change. Do not copy production databases, API tokens, `.vercel` configuration, tunnel addresses or private media. Never commit secrets, including in screenshots or logs. Report suspected security issues privately to the maintainer.

Keep useful comments and third-party license/attribution notices. Review and test any code you introduce, including code written with automated tools. Do not claim testing that was not performed.
