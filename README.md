# SeattleSocial

A site for finding public events around Seattle, saying you're going, and listing your own. One small Node server holds the accounts, events and sign-ups, and serves the website.

## Run it

You need Node 22.9 or later.

```bash
./START.sh          # Mac or Linux
START.bat           # Windows
```

Open http://localhost:3001. The script installs, builds and starts everything. No keys or accounts are needed.

## What it does

- **Discover**: search by word, category, neighborhood, date and price.
- **Going**: say you're coming, for up to 10 spots, with a live count and a capacity limit. Events with a price are paid to the organizer. The site charges nothing.
- **My events**: what you're going to, what you saved, and calendar files for both Apple and Google.
- **List an event**: publish, edit, hide or delete your own events and see how many people are coming. Changes and cancellations show up in guests' notifications.
- **Waitlist**: when an event is full, people line up. A spot that opens goes at once to the first person waiting who fits, and they're told on the Notifications page.
- **Guest list**: hosts see names (never emails) and check people in at the door, including groups that arrive in parts.
- **Calendar address**: a private link Apple, Google and Outlook calendars can follow, so new plans, changes and cancellations show up by themselves. It works once the site is online, and members can replace it at any time.
- **FOMO score**: 0 to 100, from how full an event is (up to 75) and how soon it starts (up to 25). It appears only when someone has signed up and the event has a capacity.

## Where events come from

| Source | Label | Notes |
|---|---|---|
| Members | none | Added under "List an event" |
| [City of Seattle permit data](https://data.seattle.gov/d/dm95-f8w5) | City of Seattle permit | Fetched every 6 hours. Price and sometimes start time aren't in the data, so the site says so |
| Samples | Sample event | Invented, with dates that stay in the future. Off in production |

## Work on it

```bash
npm run setup                  # once
npm run dev --prefix api       # server on 3001, restarts on changes
npm run dev --prefix client    # site on 5173, passes /api to the server
npm test                       # server tests, lint, client tests
npm run test:e2e               # browser tests against the real server
```

The first browser run needs `npx playwright install chromium` in `client/`.

```
api/app.js        builds the server      api/lib/     events, city data, dates, checks
api/routes/       one file per area      api/db/      SQLite tables and upgrades
client/src/pages/ one file per screen    client/src/utils/  dates, search, score, calendar
```

Event times are stored and shown as Seattle clock times, whatever time zone the server or visitor is in. Use the `dates` helpers rather than `new Date(event.startTime)`.

## Put it online

It needs a host that runs a server and keeps a disk, such as Render, Railway or Fly.io. A static host like GitHub Pages can't run it.

```bash
docker build -t seattlesocial .
docker run -p 3001:3001 -v seattlesocial:/data -e JWT_SECRET=<at least 32 random characters> seattlesocial
```

Settings are listed in [api/.env.example](api/.env.example). In production the server refuses to start without a proper `JWT_SECRET`. Set `TRUST_PROXY=true` if the host puts a proxy in front. Back up the `/data` disk: it holds every account and event.

## Not there yet

- No email or push. Reminders appear on the Notifications page only.
- No password reset and no email confirmation.
- No review of new listings before they appear, and no way to report one.
- Paid membership code exists but stays closed, because members would get nothing extra yet.

The original product plan is in [social-events-platform-prd (1).md](<social-events-platform-prd (1).md>). Much of it isn't built.
