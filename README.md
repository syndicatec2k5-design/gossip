# Tea Around the Corner

An open anonymous story wall with immediate public posting, a shared Supabase feed, a dark dotted world map and community reporting.

## Behaviour
- No country dropdown and no GPS/location tracking.
- Submissions publish immediately and are visible to every visitor.
- No moderator approval queue and no per-user posting cooldown in the frontend.
- Public reporting remains available for harmful posts.
- The map is a visual illustration of worldwide activity clusters. It does not claim to show a story's exact origin or track visitors.

## Connect the shared database
1. Create a project at https://supabase.com/.
2. Open SQL Editor and run `supabase-schema.sql`. This file migrates the earlier pending-review schema to instant public posting.
3. In Project Settings → API, copy the Project URL and anon/public key into `supabase-config.js`.
4. Deploy the site. All visitors then share the same public feed.

Never put a Supabase service-role key in browser code.

## Important public-posting warning
Instant publication means harmful, illegal, defamatory or identifying content can appear immediately. The report button remains, but reports do not automatically hide posts and the old moderator approval step is disabled. Review reports regularly and remove harmful material when needed. Consider adding automated abuse detection or emergency takedown controls before broad public promotion.

The current database has no posting rate limit by design. This makes it more vulnerable to spam and automated flooding. Hosting and database providers may still apply their own limits.

## Privacy
- No country selection, GPS permission or exact user-location collection is used by the app.
- Anonymous display does not guarantee anonymity from infrastructure providers, which may process security logs.
- The database cleanup function deletes posts older than 180 days when scheduled or manually run: `select public.delete_expired_tea();`
- Replace the draft privacy notice's contact placeholder with a monitored contact and review it for POPIA before launch.

## Moderator page
`admin.html` remains in the repository for account sign-in, but public posts no longer require approval. The dashboard is not part of the publishing flow.
