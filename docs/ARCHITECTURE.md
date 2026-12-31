# Architecture

- `server.js`: sign-in (PIN, then password), routing, inquiry form, client report pages.
- `portal.js`: the client's page and the only writes made without signing in, besides inquiries.
- `api.js`: records, rules, Grants.gov and AI calls.
- `store.js`: one JSON file written atomically, with daily backups. Single process only.
- `js/app.js`: the workspace. `index.html`, `thanks.html`: public pages.

The container starts as root only to give the `node` user ownership of `/data`, then runs the server as `node`.
