# Updating Insights (30-second flow)
1. Open `data/insights.json`.
2. Copy an existing entry, paste it at the top, update `date`, `title`, `summary`, and `linkedinUrl` (the post's "Copy link to post" URL from LinkedIn).
3. Run `npm run build` and redeploy `dist/`.

The 3 seed entries link to Daisy's activity feed — replace their `linkedinUrl` with real post links.
