# Data Explorer

Recreate the web application shown in the attached screenshots with a clean, responsive layout, matching colors, typography, and navigation structure.

Connect this app to my linked Supabase database and build the full data view using the table named "[YOUR_TABLE_NAME]":

1. **Fetch All Records with Server-Side Pagination:**

   - Do NOT limit results to 1,000 or 2,000 rows. Query Supabase using `.range(from, to)` with `{ count: 'exact' }` so every single row in "[YOUR_TABLE_NAME]" is accessible.

   - Display 50 rows per page (with a page-size selector for 25, 50, or 100 rows).

   - Add pagination controls at the bottom showing: "Showing [start]–[end] of [total count] records", Previous/Next buttons, and direct page number navigation.

2. **Live Search & Column Filtering:**

   - Add a search bar at the top that queries Supabase directly using `.or()` with `.ilike` across these columns: [COLUMN_1], [COLUMN_2], [COLUMN_3] (with a 300ms debounce so it does not fire on every keystroke).

   - Add dropdown filter(s) for [CATEGORY_OR_STATUS_COLUMN] populated with distinct values from the table, plus a "Reset Filters" button.

3. **Data Table & Record Details:**

   - Display these columns in order: [LIST_ALL_VISIBLE_COLUMNS].

   - Allow clicking any column header to sort ascending or descending via Supabase `.order()`.

   - Clicking a row opens a clean side drawer or modal showing all fields for that record clearly formatted.

   - Add a "Download Filtered CSV" button that exports the currently filtered results.

4. **UX & Error Handling:**

   - Show a loading skeleton while fetching data, a clear empty-state message when no records match a search, and a visible error banner if a Supabase query fails.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f1a4cc22-8caa-4b1a-9f71-93d1f0a4de49).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
