# Build the remaining Asset Management pages

## Pages and workflows
- Add working navigation for Dashboard, Assets, Tickets, Reports and Users while preserving the existing full-column Assets table.
- **Dashboard:** asset totals, availability and age summaries, category chart, purchases by year, top regions and assets per ROIT, all calculated from `masterasset`.
- **Tickets:** raise User Transfer, Location Transfer, Asset Deletion and Serial Number Update requests; search and select an asset, complete the matching form, list tickets, filter by status/type and update ticket status.
- **Reports:** ticket totals by type/status/month/region, asset summaries by status/region, date filters, and ticket/asset CSV downloads.
- **Users:** add Supabase email/password sign-in, session-aware sign-out and a staff account list. Store staff profiles in the connected Supabase database and apply the user's chosen sign-in scope when answered.

## Data and security
- Create a tickets table with validated ticket types/statuses, asset snapshots, request details, ownership and timestamps.
- Add row-level access rules so signed-in users can create tickets and see their own tickets; administrative access, if needed, uses a separate roles table.
- Keep `zscaler_password` hidden and continue reading `masterasset` only on the server.
- Protect every private data server function, not only the page that displays it.

## Verification
- Add focused tests for ticket validation/access rules and route availability.
- Check the built app, then exercise navigation, dashboard/report data, ticket creation and sign-in-dependent flows in the browser. Clearly report any step that needs a real account or dashboard configuration.
