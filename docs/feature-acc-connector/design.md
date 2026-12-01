# Autodesk Construction Cloud (Forma) connector for Norm

Status: phase 1 built, not yet tested against a live Autodesk account. Branch `feature/acc-connector` (this repo) and `feature/acc-mcp-server` in `hlw-chatbot-dev`.

## Goal

Let a Norm user connect their own Autodesk account and ask Norm about their Autodesk Construction Cloud (ACC, now Forma) projects, folders and files, read only. Users only see what they can open in ACC. A separate check tells a user whether a project exists even if they cannot open it, and who to ask for access. More of the Forma API comes later.

## Decisions

| Question | Decision |
|---|---|
| Tool or MCP? | An MCP server. Norm already runs HR, BIM, Deltek and RFP search this way, and growing to the full Forma API is just adding tools. |
| Where does it live? | A new route `/mcp-acc` in `hlw-chatbot-dev`, next to the existing MCP routes. Nothing ACC-specific is added to LibreChat in phase 1, which keeps upstream merges clean. |
| Per-user sign-in | Norm's built-in MCP OAuth. The yaml gives it Autodesk's fixed authorize and token URLs, so Norm shows the Connect/Disconnect control, stores and refreshes each user's token, and sends it to the server as `Authorization: Bearer`. The server stores no user tokens. |
| Projects the user cannot open | `find_project` uses the app's own 2-legged token plus the shared admin account's Autodesk user id (`User-Id` header). No admin password or MFA is involved. It returns name, number, status, whether the user has access, and project admins to ask. Never files, folders or members other than admins. |
| Autodesk app | A new APS app for Norm, separate from Cogram. |
| Approval | An ACC account admin adds the app's Client ID under Account Admin, Settings, Custom Integrations. Only an account admin can do this, in Autodesk. Norm can only show the status (phase 2). |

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
  find_project -> Autodesk ACC Admin API with the app token + User-Id: <shared admin>
    all account projects (cached 5 min), match name or number
    user's own project list says youHaveAccess true or false
    for projects without access: project admins (ACC Admin API)
    audit log line: user email + query
```

### Tools (phase 1)

| Tool | Runs as | Returns |
|---|---|---|
| `whoami` | user | connected Autodesk name, email, project count |
| `list_projects` | user | project ids and names, optional name filter |
| `list_top_folders` | user | top folders of a project |
| `list_folder_contents` | user | folders and files (name, modified date), 50 per page |
| `find_project` | app + admin id | exists, name, number, status, youHaveAccess, project admins, max 10 matches |

The server is limited to the HLW account (`ACC_ACCOUNT_ID`), so a user who also belongs to another company's Autodesk account only sees HLW projects.

### Security

- The Norm server must send `X-MCP-Secret`; without it every route returns 401. The route is not mounted at all unless every setting is present.
- The user's Autodesk token is used only for that request and is never logged. Autodesk error bodies are never passed to the model or the user; failures map to stable codes with fixed messages.
- Read-only scopes: `data:read user-profile:read` for users; `account:read data:read` for the app.
- `find_project` reveals project names, numbers, status and admin contacts to any connected user. Everything else needs the user's own access.

## Configuration

`hlw-chatbot-dev` environment:

| Variable | Meaning |
|---|---|
| `ACC_CLIENT_ID`, `ACC_CLIENT_SECRET` | The new Norm APS app |
| `ACC_ACCOUNT_ID` | HLW ACC account id (hub id without the `b.` prefix) |
| `ACC_ADMIN_USER_ID` | Autodesk user id of the shared ACC account admin |
| `ACC_MCP_SECRET` | Shared secret with Norm (falls back to `MCP_SECRET_TOKEN`) |

Norm: uncomment the `acc` block in `librechat.yaml` and set `ACC_MCP_URL` (the `/mcp-acc` URL), `ACC_MCP_SECRET`, `ACC_CLIENT_ID` and `ACC_CLIENT_SECRET`.

## Setup in Autodesk

1. Create an APS app (Traditional Web App) for Norm. Enable the Data Management API and the ACC Admin API.
2. Add the callback URL `https://<norm host>/api/mcp/acc/oauth/callback`.
3. An ACC account admin adds the app's Client ID under Account Admin, Settings, Custom Integrations.
4. Find the account id and the shared admin's Autodesk user id (ACC Admin API: users search by email).
5. Set the variables above and deploy `hlw-chatbot-dev`; call `GET /mcp-acc/status` with the secret. `approved: true` means step 3 worked.

## Phases

1. Built: the MCP server (`src/mcp-servers/acc` in `hlw-chatbot-dev`) with 26 passing tests, and the commented yaml entry in Norm.
2. Admin approval screen in Norm (not built): an admin-only panel mirroring Cogram's Step 2. Shows the Client ID to copy, a link to Custom Integrations, an approved or not approved status from `GET /mcp-acc/status`, and a Re-verify button. Admin-only means role ADMIN in Norm. The approval itself still happens in Autodesk.
3. More tools: file search, file and version details, issues, RFIs, submittals, sheets, as the Forma API is opened up.

## Unverified until tried with live credentials

- The ACC Admin API field names the server reads: `jobNumber` for the project number, and `accessLevels.projectAdmin` or the `projectAdministration` product for project admins.
- Whether Autodesk's authorize endpoint is happy with Norm's PKCE request for a confidential app.
- Whether Norm sends the static `X-MCP-Secret` header together with the OAuth `Authorization` header on every request. The server test proves the server side; this needs one real run.
- Whether the shared admin id works as `User-Id` for the 2-legged admin calls in the HLW account.
- Autodesk's rate limits under many users.
