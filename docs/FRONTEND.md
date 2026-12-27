# Frontend

Plain HTML, CSS and JavaScript, with no framework and no build step. Edit a file and refresh.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Landing page and the signed-in workspace |
| `signin.html`, `signup.html`, `admin-login.html` | Account pages |
| `security.html` | Email verification and password recovery |
| `about.html` | About, privacy and terms |

## Presentation scripts

These draw the interface. They do not decide permissions or limits.

| Script | Purpose |
| --- | --- |
| `cv-hero.js` | The opening scene: an original astronaut render, orbiting clips and visor reflections (WebGL2) |
| `cv-home.js` | Landing page: opening, scrolling steps, demos, questions and the built-in guide |
| `cv-door.js` | Sign-in and sign-up scene, and Show/Hide password |
| `cv-cells.js` | The picture made of cells, and size choices drawn as nested frames |
| `cv-shell.js` | Workspace navigation, search, Home, and the Download and Restore layouts |
| `cv-studio.js` | The Studio editor |
| `cv-worlds.js` | Generated sample footage |
| `cv-clips.js` | The AI Clips concept |

Accounts, jobs, downloads and AI requests are handled by the older scripts loaded before these, such as `accounts-v113.js`, `cutavero-firebase10.js`, `main-jobs4.js`, `trimmer-jobs4.js` and `ai-enhance-v113.js`.

## Styles and images

- `static/css/cutavero.css` covers everything except the editor, which is in `static/css/studio.css`. Colours are variables at the top of `cutavero.css`.
- `static/img/astro-0.webp` to `astro-8.webp` are nine head positions of the same figure. `world-*.webp` are sample stills. Both sets are chosen by number in code, so a search for a file name will not find every use.
- Earlier stylesheets and landing scripts remain in `static/` but the current pages do not load them.

## Behaviour to keep

- Without WebGL2, or with reduced motion, the opening shows a still picture.
- The landing page's demo editor is the real Studio. It does not save or upload.
- The opening always stays dark. The rest of the site follows the theme.
- After changing a script or stylesheet, change the `?v=` value where it is loaded so that browsers fetch the new copy.

## Checking a change

Check the landing page, sign-in, Download, Restore and Studio in both themes, at desktop and phone widths, and with WebGL turned off.
