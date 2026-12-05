# TradeAdda

One-click options trading dashboard for NSE & BSE traders: login & signup, favourite settings, broker management, Ditto copy trading, static IP, plans with admin-approved payments, and a full admin panel.

**Live:** https://rockyjaat47.github.io/tradeadda/

## Features

- **Users:** sign up, log in, forgot / reset password, profile, change password. Each user's settings, brokers, Ditto and demo trades are saved to their account and follow them across devices.
- **Plans & payments:** user picks a plan, pays via UPI, enters the UTR. The request stays *pending* until an admin approves it. Trade window unlocks only with an active plan.
- **Admin panel** (`#/admin`, admins only):
  - Dashboard – users, active plans, pending approvals, revenue
  - Users – search, filter, export CSV, edit profile, make admin, block / unblock, give / extend / revoke plan, Ditto limits, allot static IP, remove brokers, send password reset, reset user data
  - Approvals – approve / reject / cancel plan, Ditto and static IP purchases
  - Site content – edit plans, prices, promo codes, UPI details, Ditto plan, static IP plans, broker lists (live instantly)
  - Announcements – banners shown to all users
  - Activity log – every admin action

## Backend setup (Supabase, free)

1. Create a free account at https://supabase.com and a **New project** (region: Mumbai).
2. **SQL Editor → New query** → paste the whole of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key into [`js/config.js`](js/config.js).
   Never use the `service_role` key in this project.
4. **Authentication → URL Configuration**:
   - Site URL: `https://rockyjaat47.github.io/tradeadda/`
   - Redirect URLs: `https://rockyjaat47.github.io/tradeadda/**` and `http://localhost:5173/**`
5. Sign up on the website, then make yourself admin in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR_EMAIL';
   ```
6. Log out and log in again – the **Admin Panel** appears in the sidebar.

Notes:
- Supabase's built-in email sender is rate-limited (a few emails per hour). For real users, add your own SMTP under **Authentication → Emails → SMTP Settings**, or turn off "Confirm email" while testing.
- To delete a user's login completely use **Authentication → Users** in Supabase (the admin panel can block users).
- Without `js/config.js` filled in, the site runs in **demo mode** (no login, data stays in the browser).

## Run locally

```bash
python3 -m http.server 5173
```

Open http://localhost:5173

## Deploying changes

Push to `main`; GitHub Pages redeploys in 1–2 minutes. After changing CSS/JS, bump the `?v=N` number on the script/style links in `index.html` so browsers don't use cached files.

## Security

All permissions are enforced in the database with Row Level Security (`supabase/schema.sql`): users can only read and write their own data, can only create *pending* purchases, and cannot change their own role, status or plan. Admin-only actions are checked by `public.is_admin()` on the server, not just hidden in the UI.

The trade window still uses simulated prices and paper orders – no real broker API is connected.
