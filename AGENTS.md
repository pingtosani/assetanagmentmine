<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- masterasset reads go through server functions in src/lib/assets.* using the admin client: the anon role has no SELECT grant on the table.
- zscaler_password is stripped server-side (HIDDEN_FIELDS) and never sent to the browser.
- Register the app-owned attachSessionHeaders function middleware in src/start.ts; authentication must travel in HTTP headers, not untrusted sendContext.
- app_users and app_user_regions are the access source of truth; every protected data function must require active access and apply region scope before using the admin client.
- Every masterasset list, count or export takes a scope (active or retired) and applies it server-side; a status shown to users comes from effectiveStatus in src/lib/assets.shared.ts, because most rows have no stored asset_status.
- Master data (branches, employees, asset_types) is read through src/lib/masterdata.* by any active user and written only after a Super Admin check.
