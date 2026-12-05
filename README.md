# Medicare+

Medicare+ is a medication organizer with accounts, medicine and stock tracking, dose history, reports, language preferences, and private prescription uploads.

## Deploy on Render

This repository includes `render.yaml` for a Render Blueprint deployment. The service is named `medicareplus` to request `medicareplus.onrender.com`; Render may require a different available name.

1. Create a GitHub repository and upload the contents of this ZIP at the repository root.
2. In Render, create a Blueprint from that GitHub repository and use the included `render.yaml`.
3. When prompted, provide the existing Lovable Cloud URL and publishable key for both the server variables (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) and browser variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). The matching URL values should be the same, and the matching key values should be the same.
4. After Render gives the service its address, add that address to the app's allowed authentication redirect URLs in Lovable Cloud.

Do not add `.env` files, passwords, or a service-role key to GitHub. `.env.example` lists the variable names only. This deployment continues to use the existing Lovable Cloud account, database, and private file storage; it does not move or import stored records.

## Run locally

Use Bun 1.4.4, copy `.env.example` to `.env`, and fill in the four values above.

```sh
bun install --frozen-lockfile
bun run dev
```

To run the checks, use `bun run test`. To build the Render version, set `NITRO_PRESET=node-server` and run `bun run build`; then use `bun run start`.


## Guest access (no sign-in screen)

This version opens directly into the Medicare+ dashboard. It creates an anonymous
Supabase session automatically in the visitor's browser, so visitors do not enter
an email address, password, or use Google sign-in.

**One-time Supabase setup:** In your Supabase project, open **Authentication →
Sign In / Providers** (or **Auth → Settings**, depending on the dashboard layout)
and enable **Anonymous Sign-Ins**. Keep the existing Supabase environment variables
configured in Render. The app still uses Supabase to save medicines, reminders,
dose logs, and prescription records under the anonymous browser session.

**Important:** Guest data is tied to that browser's anonymous session. If a visitor
clears browser storage, uses another browser/device, or loses that session, the
guest records may no longer be accessible. This removes the sign-in step; it does
not provide cross-device account recovery. Do not use guest mode as a secure
multi-user medical-record system for sensitive real patient information without
reviewing the security and privacy design.
