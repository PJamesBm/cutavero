# Changelog

## Unreleased: frontend redesign

- New opening: an original 3D astronaut with orbiting clips reflected in its visor. Falls back to a still picture without WebGL2 or with reduced motion.
- Landing page rebuilt around the working product, including the real Studio editor to try without an account.
- Sign-in and sign-up redesigned, with Show/Hide password.
- Workspace reorganised into Home, Download, Restore, Studio, Clips, Activity and Account, with search (Ctrl K).
- Download and Restore redesigned. Sizes are chosen as nested frames.
- Studio added: a multi-track editor that runs in the browser and keeps projects on the device.
- No API, database, authentication, AI model or deployment changes.

## v1.1.3 (beta)

- High-quality restoration uses RealBasicVSR for supported 144p to 480p landscape sources, and Real-ESRGAN x4plus for other inputs.
- Updated membership and AI restoration interface.

## v1.1.2 (beta)

- Persist the latest 100 accepted jobs per account in SQLite. Older records may lack metadata.
- Restore valid tab-scoped sessions and workspace navigation after refresh.
- Support browser Back and Forward and configurable motion.
- Display the latest three processing records in Settings, with a link to Jobs.
- Restore job progress while the original backend process is running. Restarted jobs are marked interrupted. Output files remain temporary (up to six hours under the existing policy).
- Update release announcement without resetting the original launch gift.

## v1.1.0 (beta)

- Initial versioned beta release: download, trim, audio extraction, AI enhancement, authentication, memberships and job controls.

## Repository maintenance

Asset filenames describe their responsibilities instead of individual patch versions. The stylesheet and script load order is unchanged. No production environment or database migration is introduced by this cleanup.
