Cutavero v1.1.2 — Beta release

Cumulative patch: includes the v1.1.2 Persistent Jobs patch plus the release announcement, version labels and updated repository documentation.
If the v1.1.2 backend is already running, no Docker rebuild is needed. Otherwise follow README-Cutavero-History13.txt for backup and installation.
Extract into the installed videograb project, then test locally and deploy frontend only. Extract the same archive into the separate Cutavero-Repository for Git.
The production API URL, .env, SQLite database and Firebase configuration are not included or changed. The v1.1 gift campaign remains unchanged. The announcement appears once per account per browser on successful sign-in; already-restored sessions do not replay the intro.
