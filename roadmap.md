# Four upgrades: users, statuses and E-Waste, asset CRUD and master data, report exports

- [ ] Users: delete accounts (with confirmation, not your own), keep temporary-password create/reset and forced password change in sync.
- [ ] Status colours, E-Waste tab, Retired assets excluded from active counts, approved Asset Deletion tickets retire the asset.
- [ ] Add / edit / delete assets, Master Data tab (branches, employees, asset types) and dropdowns in asset and ticket forms.
- [ ] Reports: CSV exports for active assets, E-Waste assets, branch-wise summary and filtered tickets.
- [ ] Tests and browser checks for all four.

# Google sign-in

- [x] Add Google sign-in alongside username/password and authorize Google emails from Users.
- [x] Verify access-rule tests and both sign-in controls in the browser (Google request intercepted).
- [ ] Full Google login and signed-in Users authorization verification await Google provider setup.
- [ ] User setup: enable Google in Supabase and allow preview/published redirect URLs.
