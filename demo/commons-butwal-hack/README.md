# Commons Butwal

A neighbourhood issue map. Neighbours report local problems, confirm each other's
reports, and follow each issue until it is fixed.

**Live demo:** https://commons-butwal.vercel.app

## The problem

Problems like broken streetlights stay unfixed because everyone assumes someone else
has already reported them.

## What it does

- Report a problem by clicking the map
- Neighbours confirm instead of filing duplicates
- Every issue shows how many days it has been open and where it is in the process
- A priority ranking shows which issues need attention first
- A neighbourhood report card shows what percentage has actually been fixed
- Copy a ready-made complaint text to send through Hello Sarkar (1111) or the ward office
- Read published notices, suggest notices for administrator review, and manage them using the existing administrator account
- Publish and discover upcoming workshops on the map

## Built with

React, Vite, Leaflet, OpenStreetMap, Supabase, Vercel

## Run it locally

1. `npm install`
2. Copy `.env.example` to `.env` and add your Supabase URL and publishable key
3. `npm run dev`

## Notices setup

Run or re-run [`supabase/notices.sql`](./supabase/notices.sql) in the Supabase SQL
Editor to create or update the notices table and policies. Anyone can submit a
notice, but it stays pending until an administrator approves it. Public visitors
can read approved notices; administrators use the existing
`public.admins.user_id` membership and Google sign-in to review submissions and
manage notices. The SQL does not create another admin table or login system.

## Workshops setup

1. In Supabase **SQL Editor**, run [`supabase/notices.sql`](./supabase/notices.sql)
   first. It creates the shared admin-check function used by workshops.
2. Run [`supabase/workshops.sql`](./supabase/workshops.sql). Workshop reads are
   public; adding, editing, and deleting workshops require an authenticated
   account listed in `public.admins.user_id`.
3. In Supabase **Authentication → Providers**, enable Google sign-in. Under
   **Authentication → URL Configuration**, set the app's site URL and allow its
   local and deployed origins. Add Supabase's OAuth callback URL to the Google
   OAuth client's authorized redirect URIs.
4. Open the app, choose **Workshops → Admin sign in**, and sign in with Google.
   In Supabase **Authentication → Users**, copy that account's user ID.
5. In SQL Editor, add that user ID to the existing admin table:

   ```sql
   insert into public.admins (user_id)
   select 'PASTE_AUTH_USER_ID_HERE'::uuid
   where not exists (
     select 1
     from public.admins
     where user_id = 'PASTE_AUTH_USER_ID_HERE'::uuid
   );
   ```

6. Reload the app while signed in. The **Add workshop** button appears in the
   Workshops panel for recognized admins. If you have just added the user ID,
   reload so the app checks admin membership again.

## Team

Upsana Thapa and Aristal Regmi
