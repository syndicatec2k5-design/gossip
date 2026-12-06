# Tea Around the Corner

Campus-inspired anonymous story wall. Supabase backend, pre-moderation, reports and moderator dashboard.

## Stack
- Static HTML/CSS/JavaScript frontend
- Supabase Postgres + Row Level Security + Realtime
- Supabase Auth magic-link sign-in for moderators
- `admin.html` moderation dashboard

## 1. Create the shared database
1. Create a project at https://supabase.com/.
2. Open SQL Editor and run all of `supabase-schema.sql`.
3. In Project Settings → API, copy the Project URL and anon/public key.
4. Put them in `supabase-config.js`. The anon key is public; **never use the service-role key** in browser code.
5. Deploy the site again. The feed will show only approved stories. New submissions enter the pending queue.

## 2. Add moderators
1. In Supabase Authentication, enable Email / magic-link sign-in.
2. Sign in once at `/admin.html` using each moderator email.
3. In Supabase SQL Editor, run this, replacing the email:
   `insert into public.admin_users(user_id) select id from auth.users where email = 'moderator@example.com' on conflict do nothing;`
4. Visit `/admin.html` again. Moderators can approve, reject or remove stories and review reports.
5. Keep moderator access limited to trusted adults. Remove access by deleting that row from `admin_users`.

## 3. Spam and safety
- Frontend cooldown and database throttle: 3 submissions per client token per hour.
- New posts require moderator approval.
- Reports enter a private moderator queue.
- RLS prevents anonymous visitors from reading pending stories or moderating content.
- The client token throttle is a basic abuse speed bump and can be reset by a determined user. Before a large public launch, add Cloudflare Turnstile and a server-side Supabase Edge Function that validates CAPTCHA and rate-limits by IP hash. Do not claim strong bot protection until that is deployed.

## 4. Retention and deletion
- `supabase-schema.sql` creates `delete_expired_tea()`, which removes stories older than 180 days and cascades their reports.
- Schedule it using Supabase Cron if available, or run it manually: `select public.delete_expired_tea();`
- Configure provider backup/log retention separately. A database cleanup function does not erase backups immediately.
- Publish a real monitored privacy contact and respond to valid deletion requests. Do not launch with placeholder contact details.

## 5. Privacy / POPIA readiness
- Country is selected by the poster; no GPS permission is requested.
- Do not promise absolute anonymity: infrastructure providers may process network/security logs.
- Replace the draft privacy notice with an operator-reviewed notice, identify the responsible party, provide a monitored contact, and confirm lawful processing, retention, access/deletion handling and processor arrangements before launch.

## Local preview
Open `index.html` using a local static server. The shared feed requires the Supabase setup above.
