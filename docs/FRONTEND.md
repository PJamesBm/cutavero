# Frontend

Static files, no build step. Serve `frontend/` and refresh after a change.

`index.html` is the landing page and the workspace. `signin.html`, `signup.html` and `admin-login.html` are the account pages.

| Script | What's in it |
| --- | --- |
| `landing.js`, `scene.js` | Landing page and its WebGL scene |
| `auth-scene.js` | Sign-in and sign-up background |
| `workspace.js` | Navigation, search, Home, Download and Restore layout |
| `studio.js` | Editor |
| `cells.js`, `sample-footage.js`, `clips.js` | Shared visuals, demo clips and the Clips concept |
| `accounts.js`, `firebase-auth.js`, `session.js`, `settings.js` | Accounts and sessions |
| `downloads.js`, `trimmer.js`, `jobs.js` | Downloads and job progress |
| `ai-restore.js`, `ai-gift.js` | AI restoration and the launch gift |
| `insights.js` | Admin reports and support |
| `config.js` | API address |

Load order matters, because some scripts use globals from earlier ones. Bump the `?v=` number in the HTML files when you change a script or stylesheet.

Styles are in `cutavero.css`, and the editor's are in `studio.css`. Theme colours are at the top of `cutavero.css`.

`astro-0.webp` to `astro-8.webp` (head positions) and `world-0.webp` to `world-5.webp` (sample stills) are loaded by number, so searching for a filename won't find every use.

Format with Prettier: `npx prettier --write frontend`.
