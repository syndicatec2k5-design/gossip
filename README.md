# Tea Around the Corner

An open anonymous story wall with immediate public posting, a shared Supabase feed, a dark dotted world map and community reporting.

## Behaviour
- No country dropdown. GPS is optional and user-initiated; coordinates are rounded before storage.
- Submissions publish immediately and are visible to every visitor.
- No moderator approval queue and no per-user posting cooldown in the frontend.
- Public reporting remains available for harmful posts.
- The map shows one glowing blue dot per location-tagged story. Tap a dot to view stories within approximately 20 km. Dots show approximate areas, not exact addresses.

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
- Location is optional; it is requested only after a visitor taps Attach my approximate location. Coordinates are rounded to 2 decimal places (about 1 km) before saving.
- Anonymous display does not guarantee anonymity from infrastructure providers, which may process security logs.
- The database cleanup function deletes posts older than 180 days when scheduled or manually run: `select public.delete_expired_tea();`
- Replace the draft privacy notice's contact placeholder with a monitored contact and review it for POPIA before launch.

## Moderator page
`admin.html` remains in the repository for account sign-in, but public posts no longer require approval. The dashboard is not part of the publishing flow.


## Optional GPS story map
- A poster must tap **Attach my approximate location**; only then does the browser request location permission.
- The page rounds coordinates to 2 decimal places (roughly 1 km) before submitting. Exact GPS coordinates are not saved.
- Each location-tagged story appears as a blue dot. Tap a dot to filter stories to an approximately 20 km radius.
- Location can be removed before posting. Stories without a location remain public but do not appear on the map.
- This is opt-in approximate location sharing, not background tracking.


## Trending stories and five-star ratings
- Visitors can rate each story from 1 to 5 stars. Their browser can update its own rating.
- Trending stories are ranked by average star rating, with number of ratings as the tie-breaker.
- After deploying this update, run the updated `supabase-schema.sql` in Supabase SQL Editor to create the ratings table and policies.

## Anonymous comments
- Every story has a public comment thread. Visitors can comment without an account.
- Comments are limited to 500 characters.
- Run the updated supabase-schema.sql in Supabase SQL Editor to create the comments table and access policies.
- Comments are public and need regular review for harmful content.
