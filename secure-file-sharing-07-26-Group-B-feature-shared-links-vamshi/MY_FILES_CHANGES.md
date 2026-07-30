# My Files module — what changed & how to run it

## What was added (no new project, no duplicate backend/APIs/auth)

**Backend (`server/`)**
- `src/entities/folder.py` — new `Folder` model
- `src/entities/file.py` — additive columns only: `folder_id`, `original_filename`,
  `stored_filename`, `checksum`, `storage_provider`, `is_starred`, `is_deleted`,
  `deleted_at`, `download_count`, `updated_at`. Every column Shared Links already
  used (`id`, `file_name`, `file_type`, `storage_path`, `size_bytes`, `content_type`,
  `owner_id`) is untouched.
- `src/entities/user.py` — added a `folders` relationship (additive).
- `src/files/` — new module: `constants.py`, `models.py`, `service.py`, `controller.py`.
  Mounted at `/api/files` and `/api/folders` (not `/files`, so it never collides with
  the existing temporary dev routes in `src/shared_links/controller.py`, which were
  left completely untouched).
- `src/api.py` — two lines added to register the new routers (same pattern the file's
  own docstring already documents for future modules).
- `alembic/versions/c51e72de9f89_add_folders_and_my_files_metadata.py` — new migration,
  chained after the existing initial migration. Creates `folders`, adds the new
  `files` columns, backfills `original_filename`/`stored_filename` for any
  pre-existing rows.

**Frontend (`client/`)**
- `src/features/myFiles/` — new feature module (page, hook, API client, components,
  CSS), styled to match the existing Shared Links screen exactly (same CSS variables,
  same `btn`/`modal`/`badge`/`pagination`/`toast` classes — reused via `@import`,
  not duplicated).
- `src/pages/Files/Files.js` — the empty placeholder page now renders `MyFilesPage`.
  This was the only "existing" file that needed real content, since it was a stub.
- Reuses (does not duplicate): `sharedLinks/services/currentUser.js` (dev-auth
  bootstrap), `sharedLinks/components/{Pagination,Toast,ModalShell}.js`,
  `sharedLinks/hooks/useToast.js`.

Creating a shared link from My Files calls the **existing, unmodified**
`POST /shared-links` endpoint with the uploaded file's real `id` — there is no
second shared-link implementation anywhere.

## No dummy/mock data
Every screen is backed by real HTTP calls to a real FastAPI backend and a real
PostgreSQL database. There are no seeded users, files, or shared links anywhere in
this change. The pre-existing `/users` and `/files` **dev-only** endpoints in
`shared_links/controller.py` (tagged `Dev/Testing Only`) are unrelated to this
feature and were not touched — they exist only so you can bootstrap a user id
while `src/auth` isn't implemented yet (see below).

## Manual steps required after pulling this

1. **Install the one new Python dependency this needs for a real Postgres
   connection** (already in `requirements.txt`, just make sure it's installed):
   ```
   pip install -r server/requirements.txt
   ```

2. **Set up PostgreSQL** (adjust credentials/host as needed, or reuse whatever
   you already have — this is exactly `server/.env.example`'s default):
   ```sql
   CREATE USER sharedlinks_user WITH PASSWORD 'sharedlinks_pass';
   CREATE DATABASE sharedlinks_db OWNER sharedlinks_user;
   ```

3. **Configure `server/.env`** (copy from `.env.example` if you don't have one):
   ```
   DATABASE_URL=postgresql+psycopg2://sharedlinks_user:sharedlinks_pass@localhost:5432/sharedlinks_db
   UPLOAD_DIR=./uploads
   MAX_UPLOAD_SIZE_MB=50
   STORAGE_QUOTA_GB=5          # new, optional — total storage shown in the UI, defaults to 5
   ```

4. **Run the migration** (this creates `folders` and adds the new `files` columns
   on top of whatever schema you already have — it's additive, nothing is dropped):
   ```
   cd server
   alembic upgrade head
   ```

5. **Start the backend** as usual (`uvicorn src.main:app --reload` or however this
   project already runs it).

6. **Frontend**: nothing new to configure — `npm install && npm run dev` from
   `client/`. The My Files screen is already wired to route `/files`.

7. Because `src/auth` isn't implemented yet, this screen (like Shared Links)
   bootstraps a real user row on first load via the existing dev endpoint and
   stores that user's real UUID in `localStorage`, sending it as `X-User-Id` on
   every request — the same pattern Shared Links already uses. Once real JWT auth
   ships, both modules switch to it together; no changes needed here beyond
   swapping `get_current_user_id`'s implementation in `shared_links/dependencies.py`.

## Verified end-to-end (against real PostgreSQL, not SQLite)
Upload (with checksum/duplicate detection) → folder create/list/rename/delete →
search/filter/sort/pagination → storage stats → star/rename/move → soft-delete
→ trash listing → restore → real file download (byte-for-byte) → **creating a
shared link against an uploaded file via the existing Shared Links backend**.
