# ONLY ME V1.1 release and rollback

Release entry: index.html. Production IndexedDB: onlyme-v11-production. Legacy V1.0: onlyme-v04. Preview: onlyme-rc17-isolated. Do not delete any database or browser site data.

Migration: export a backup from v1.0-archive.html first; open V1.1, enable its vault first if the old vault is encrypted, then use My > Data and backup > History migration. Confirm record counts and attachments. Preview records can be transferred via export/restore; restore replaces destination records, so back up first. Browser storage may differ between Safari and installed PWA.

Rollback: archive-v1.0-before-v1.1 contains pre-release source. Restore index.html and sw.js from that branch together if required; use a fresh cache version and verify deployed page. Rollback does not transfer V1.1 records to V1.0. Keep V1.1 backups and production DB intact. Archived app entry v1.0-archive.html remains available. No automatic deletion.

49 automated checks reported passed by user on candidate builds; production changes syntax checked only. Real migration, offline cold start, native media playback and file saving, independent security audit remain outstanding. No claim of native App Store release.
