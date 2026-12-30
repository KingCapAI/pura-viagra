# Pura Viagra

An installable, mobile-first group trip app. The included Sunset Bay trip in June 2035 is fictional. The activity signup link points to an example domain. The sample artwork, flight entry, menu prices and test profiles contain no real guest records.

## Run locally

Use Node.js 24 or newer. The app uses built-in Node modules, including SQLite. No dependency installation is needed.

```sh
npm run build
npm test
npm run preview
```

Open http://127.0.0.1:5173/ for an in-memory organizer demo. The preview grants organizer access automatically. Keep it on loopback. The generated standalone previews in outputs are for local testing only.

## Features

- Five-day schedule, announcements, opt-in push alerts and calendar export
- Home Screen installation guide, device profiles and optional personal invitations
- Photo and video uploads, named stories, voting, rankings and a photo-based beer log
- Even-stakes ledger and settlement calculations. The app does not process payments.
- Organizer tools for events, notices, trip notes and sample budgets

## Hosting

Use the Dockerfile with a single service behind HTTPS. Mount a persistent volume at /data. The production Node server saves SQLite records and media in /data/trip. The image runs the test suite during the build. Railway settings are in railway.json. The readiness route is /health.

| Variable | Configuration |
| --- | --- |
| ORGANIZER_KEY | Required. Generate a long random secret with at least 32 characters. Set it in the hosting provider's secret manager. |
| PUBLIC_ORIGIN | HTTPS origin without a trailing slash. Defaults to the Railway public domain when available. |
| JOIN_MODE | Omit for personal passes. Setting it to link allows anyone with the URL to join and view shared content. |
| PORT | Defaults to 8080. |

For private access, sign in at /enter with the organizer key and issue personal passes from the organizer desk. Keep passes and account recovery information private. Captain is the reserved organizer nickname in shared-link mode. Open the app from the same Home Screen icon to reuse the saved session.

## Data boundaries

The files in src are distributed source code. The compiler also embeds sample data in local previews. Keep real credentials, invite links, travel details, photos, user databases, exported plans and backups outside the repository. Use the hosted organizer controls for schedule edits and guest data. Review all generated previews before sharing any of them. Maintain private volume backups and test recovery before relying on the app.

## Releases and private trips

The production service tracks main. The separate preview service tracks staging. Test changes on staging with fictional data before merging to main. Preview storage is disposable. Never copy production secrets or the production volume into preview. Review every production change since the running server can read the trip database.

The public build works with the fictional sample. The hosted profile can set the month for a five-day trip running from the 14th to the 18th at UTC−6. The production server stores the profile, schedule, artwork and guest activity in SQLite on the mounted volume. The browser receives the crew theme and images. Only organizer sessions receive travel notes and planning details.

For a new private volume, use link mode with a random CREW_LINK value and set TRIP_IMPORT_HASH to the SHA-256 digest of a separate, random one-time setup key. POST the JSON profile and initial empty trip to /initialize over HTTPS with the same Origin, X-Trip set to 1, and the original setup key in X-Import-Key. See test-profile.mjs for the sample format. The endpoint refuses a second initialization. Keep both the volume and its backups private. Code releases reuse the saved profile.

With CREW_LINK set, share the invited URL with the crew privately. Opening the base domain alone does not grant access. The URL grants guest access to anyone who has it. The organizer key must remain separate. Use only temporary test content on the preview service.

The bundled Lucide icon license is in src/lucide-LICENSE.txt.
