# Autodesk Forma connector for Norm (formerly Autodesk Construction Cloud)

Status: phase 1 built and tested locally against HLW's live Autodesk account. Not deployed. Branch `feature/acc-connector` (this repo) and `feature/acc-mcp-server` in `hlw-chatbot-dev`.

## Goal

Let a Norm user connect their own Autodesk account and ask Norm about their Autodesk Forma (formerly Autodesk Construction Cloud, ACC) projects, folders and files, read only. Users only see what they can open in ACC. A separate check tells a user whether a project exists even if they cannot open it, and who to ask for access. More of the Forma API comes later.

## Naming

Autodesk renamed Autodesk Construction Cloud (ACC) to Autodesk Forma on 2026-03-24, and Autodesk Docs to Forma Data Management. The Autodesk APIs changed in name only. Norm names the connector `forma` (step labels, tool ids and the sign-in return address `/api/mcp/forma/oauth/callback`), because that name is hard to change once people have connected. The code folder `src/mcp-servers/acc`, the `ACC_*` environment variables and the `/mcp-acc` path keep the old name: they are internal, and Autodesk's own API and link addresses still use `acc` and `construction`.

## Decisions

| Question | Decision |
|---|---|
| Tool or MCP? | An MCP server. Norm already runs HR, BIM, Deltek and RFP search this way, and growing to the full Forma API is just adding tools. |
| Where does it live? | A new route `/mcp-acc` in `hlw-chatbot-dev`, next to the existing MCP routes. Nothing ACC-specific is added to LibreChat in phase 1, which keeps upstream merges clean. |
| Per-user sign-in | Norm's built-in MCP OAuth. The yaml gives it Autodesk's fixed authorize and token URLs, so Norm shows the Connect/Disconnect control, stores and refreshes each user's token, and sends it to the server as `Authorization: Bearer`. The server stores no user tokens. |
| Projects the user cannot open | `find_project` uses the app's own 2-legged token. Autodesk does not require the shared admin account for these reads, so no admin id, password or MFA is involved. It returns name, number, status, whether the user has access, and project admins to ask. Never files, folders or members other than admins. |
| Autodesk app | A new APS app for Norm, separate from Cogram. |
| Approval | A Forma hub admin (formerly ACC account admin) adds the app's Client ID under Hub Admin (formerly Account Admin), Settings, Custom Integrations. Only an account admin can do this, in Autodesk. Norm can only show the status (phase 2). |

## How it works

```text
User signs in to Norm
  Norm -> /mcp-acc (X-MCP-Secret, no user token)       401
  Norm shows "Connect Autodesk" -> Autodesk sign-in -> token stored by Norm (refreshed by Norm)

User asks "what projects do I have?"
  Norm -> POST /mcp-acc  X-MCP-Secret + Authorization: Bearer <user's Autodesk token>
    requireSecret     only Norm may call
    requireUserToken  token -> req.auth -> tool handler's extra.authInfo.token
    list_projects     Autodesk Data Management API as the user
  Autodesk only returns projects that user can open

User asks "does project 2410 exist?"
  find_project -> Autodesk Forma Hub Admin API (the ACC Admin API before the rename) with the app token
    all account projects (cached 5 min), match name or number
    user's own project list says youHaveAccess true or false
    for projects without access: project admins (Forma Hub Admin API)
    audit log line: user email + query
```

### Tools (phase 1)

| Tool | Runs as | Returns |
|---|---|---|
| `whoami` | user | connected Autodesk name, email, project count |
| `list_projects` | user | project ids and names sorted by name, optional name filter, 200 per call with `offset` / `nextOffset` |
| `search_files` | user | finds files or Revit models across every folder of the matching projects in one call (project words, file type, name words), with folder path, modified date and Revit details; up to 10 projects, 25 files each |
| `list_folder_tree` | user | folders only, down to 1–4 levels (default 2) in one call, from the top folders or a given folder; project by id or by name words (asks which one when several match); capped at 300 folders |
| `list_top_folders` | user | top folders of a project, without Autodesk's hidden system folders |
| `list_folder_contents` | user | folders and files (name, modified date), 50 per page; for Revit models also version, Revit release year and whether it is cloud-workshared |
| `check_my_access` | app, limited to the signed-in user, project by id or name words | the user's own membership, roles, company, admin levels and product access; with a folder id, their view, download, edit and manage rights |
| `find_project` | app | exists, name, number, status, youHaveAccess, project admins, max 10 matches |
| `check_models` | user | per project: Revit model count, Revit releases (mixed or not), models that are not cloud-workshared (uploaded or detached copies), models not saved in N days, most recently saved |
| `recent_changes` | user | files saved in the last N days across every folder, newest first, with who saved them and a link to open each |
| `file_history` | user | saved versions of one file: version, when, who, size, Revit release |
| `list_issues`, `list_rfis`, `list_submittals` | user | one project's issues, RFIs or submittals, with names for people, due dates and overdue flags; issues can be limited to those assigned to the user |
| `list_sheets` | user | sheets with number, title, version set and issue date, plus the latest version sets |
| `list_transmittals` | user | transmittals newest first: who sent them, to whom, how many documents |
| `list_project_team` | app, limited to projects the user can open | people on a project with company, job title, roles and whether they are a project admin |

The server is limited to the HLW account (`ACC_ACCOUNT_ID`), so a user who also belongs to another company's Autodesk account only sees HLW projects.

### Security

- The Norm server must send `X-MCP-Secret`; without it every route returns 401. The route is not mounted at all unless every setting is present.
- The user's Autodesk token is used only for that request and is never logged. Autodesk error bodies are never passed to the model or the user; failures map to stable codes with fixed messages.
- Read-only scopes: `data:read data:search user-profile:read` for users (`data:search` is what `search_files` needs); `account:read data:read` for the app.
- `find_project` reveals project names, numbers, status and admin contacts to any connected user.
- `check_my_access` reads with the app token, because a regular user cannot read membership or folder permissions. It takes no person as input: the identity comes from Autodesk's userinfo for the caller's own token, the match on the project user list must be exact, and only that person's grants are returned.
- Everything else needs the user's own access.

## Configuration

`hlw-chatbot-dev` environment:

| Variable | Meaning |
|---|---|
| `ACC_CLIENT_ID`, `ACC_CLIENT_SECRET` | The new Norm APS app |
| `ACC_ACCOUNT_ID` | HLW Forma account id (hub id without the `b.` prefix) |
| `ACC_ADMIN_USER_ID` | Optional. Autodesk user id of a Forma hub admin, sent as `User-Id` when set |
| `ACC_MCP_SECRET` | Shared secret with Norm (falls back to `MCP_SECRET_TOKEN`) |

Norm: uncomment the `forma` block in `librechat.yaml` and set `ACC_MCP_URL` (the `/mcp-acc` URL), `ACC_MCP_SECRET`, `ACC_CLIENT_ID` and `ACC_CLIENT_SECRET`.

Norm refuses MCP servers on private addresses (SSRF protection). When the connector server runs on a private or local address, add its host and port under `mcpSettings.allowedAddresses` in `librechat.yaml`, for example `["host.docker.internal:3979"]` for a local test. A public https address needs no entry.

## Setup in Autodesk

1. Create an APS app (Traditional Web App) for Norm. Enable the Data Management API and the Forma Hub Admin API (listed as the ACC Admin API before the rename).
2. Add the callback URL `https://<norm host>/api/mcp/forma/oauth/callback`.
3. A Forma hub admin (formerly ACC account admin) adds the app's Client ID under Hub Admin (formerly Account Admin), Settings, Custom Integrations.
4. Find the account id. Once step 3 is done, `GET /project/v1/hubs` with the app token lists the HLW hub; drop the `b.` prefix.
5. Set the variables above and deploy `hlw-chatbot-dev`; call `GET /mcp-acc/status` with the secret. `approved: true` means step 3 worked.

## Phases

1. Built: the MCP server (`src/mcp-servers/acc` in `hlw-chatbot-dev`) with passing unit and end-to-end tests, and the commented yaml entry in Norm.
2. Admin approval screen in Norm (not built): an admin-only panel mirroring Cogram's Step 2. Shows the Client ID to copy, a link to Custom Integrations, an approved or not approved status from `GET /mcp-acc/status`, and a Re-verify button. Admin-only means role ADMIN in Norm. The approval itself still happens in Autodesk.
3. More tools: file search, file and version details, issues, RFIs, submittals, sheets, as the Forma API is opened up.

## Per-user sign-in

Each user connects their own Autodesk account from Norm's MCP servers panel. Norm stores that user's tokens and refreshes them. The admin approval in Autodesk is done once for the whole organization. No tools are available to a user, including `find_project`, until they have connected.

## Verified against the live HLW account

- The app token is issued and the app is approved; the account lists 1,126 projects (active and archived).
- The project number is `jobNumber`; project admins are identified by `accessLevels.projectAdmin`.
- The account-wide reads work without a `User-Id` header.
- The project users call returns 200 per page, so the admin lookup filters with `filter[accessLevels]=projectAdmin` and reads every page.
- Sign-in from a local Norm works, with the shared secret header and the user's bearer token both reaching the server.

- On a live project, the membership and folder permission reads work with the app token, and the latest version of a Revit cloud model reports its Revit release.

## Still unverified

- Token refresh after the access token expires, and reconnection after a long idle period.
- A second user with different Autodesk permissions.
- Autodesk's rate limits under many users.
- Archived projects are returned by `find_project` with their status; whether to hide them is undecided.
