# Party Tally

Keep score for party games. The host sets up the game, and everyone else scans a QR code to enter their own scores from their phone.

## How it works

- **Count up** from zero to a winning score, or **count down** from a starting score to zero.
- The host adds players by hand, or players join by QR code or four-letter code. The host can enter or change anybody's score, so not everyone needs a phone.
- The host records each round. The game ends after the round in which somebody reaches the target, or zero.
- Counting up, the highest score wins by default. Counting down, the lowest does. The host can swap either, for games like Hearts or games with lives.
- The host can reopen the last round to fix a mistake, even after the game has ended.

The browser that creates a game is its host. So the game survives a dead phone:

- A host can make any player on their own phone a host too.
- **Run this game from another phone** gives a private link with full host controls.
- If no host has been connected for two minutes, any player on their own phone can take over.

When the host creates another game, the TV switches to it and players get a link to join.

Games are deleted 48 hours after the last change.

Screens stay on for the host and players until the game ends, where the browser supports it.

## Show the scores on a TV

Open the site in the TV's web browser and type the game's four-letter code. TVs are sent to `/tv`, a view-only scoreboard that updates by itself.

TV browsers are old: a 2019 Samsung runs Chromium 63, which can't run Next.js. So `public/tv.html` is one plain file with no framework or build step. **Keep its JavaScript to ES2017 and its CSS to what Chrome 63 supports**; `tests/tv.test.ts` checks the script. The wording and standings come ready-made from `lib/board.ts`.

## Install it as an app

Party Tally is a progressive web app. In Chrome or Edge, use **Install the app** on the start page. On iPhone and iPad, use Share, then **Add to Home Screen**.

It needs a connection to keep score. Opened offline, it shows a page saying so. On iPhone, the installed app and Safari keep separate storage, so host a game from the one you created it in.

## Deploy to Vercel

1. In Vercel, choose **Add New > Project** and import this repository. The default settings work.
2. In the project, open **Storage**, add **Upstash for Redis** (the free plan is fine) and connect it to the project. Leave the variable prefix as it is, so that `KV_REST_API_URL` and `KV_REST_API_TOKEN` are added.
3. Redeploy so the app picks up the database.

Without a database the deployed app shows a message instead of losing scores.

## Limit who can start games

Set a `HOST_PASSCODE` environment variable and redeploy. Anyone creating a game is then asked for it once per browser. Players never need it: they join with a QR code or game code as usual. Without the variable, anyone can create games.

Changing the passcode means every host has to enter the new one. Games already running carry on.

Ten wrong passcodes, or fifty wrong game codes, from one network in 15 minutes block it from trying more until the time is up.

## Run it locally

```sh
npm install
npm run dev
```

Games are kept in memory unless you copy `.env.example` to `.env.local` and fill it in. To join from a phone, open the network address that `next dev` prints rather than `localhost`, and add that address to `allowedDevOrigins` in `next.config.ts` if Next.js blocks it.

```sh
npm test          # game rules
npm run typecheck
npm run build
```

## Where things are

| Path | What it does |
| --- | --- |
| `lib/game.ts` | All the game rules, as pure functions |
| `lib/store.ts` | Redis storage, with an atomic compare-and-swap so simultaneous scores aren't lost |
| `lib/client.ts` | Keeps each phone in sync by polling every 1.5 seconds |
| `app/api/games` | Create, read and update a game |
| `components/` | Host, player and results screens |
