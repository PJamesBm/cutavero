# Changelog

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
