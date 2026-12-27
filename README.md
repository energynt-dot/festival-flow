# Feeling I Might… (Festival Flow)

A crew planner for Woodford Folk Festival that works with no signal. The project rules are in [CLAUDE.md](CLAUDE.md).

```
npm install
npm run dev            # develop
npm test               # unit tests
npm run build          # the installable, offline app, in dist/
npm run preview        # serve dist/ locally
npm run build:preview  # one HTML file with no service worker, in dist-preview/
npm run data           # rebuild the map
```

Every push to `main` runs the tests and publishes to https://energynt-dot.github.io/festival-flow/ through GitHub Pages. To install it on a phone, open that address once with signal and add it to the home screen.

## The data

`src/data/programme.json` is the 2026/27 programme as the festival printed it: the day guide of 11 December 2026 and the programme book of October 2026. The festival can change times after printing.

`src/data/map.json` is made by `scripts/make-map.mjs`, which traces lanes and venues by eye from the printed precinct map and its scale bar. That map does not show slope, surface, lighting or steps, so those are `null` for every path. The router treats null cautiously: some mud, no lights, and never step-free. Fill them in, along with `surveyed: true` and real coordinates, once someone has walked the site. Until then GPS stays off the map, and step-free routing stays off.

The same map file holds the 50 food stalls, from `scripts/food.mjs`. `src/data/menus.json` has the menus people have photographed. To put a menu on the map, set its `shop` to the stall's number.

People can add food places too. Each one is a pin with a `food` note, so it travels to the crew like any other pin, and phones on an older version show it as a plain pin.

Raise `version` in any of these files when you change it, so phones refresh their saved copy.

The Quest tab is about the festival's live game, Champions of the Arena. Its times come from the programme, and its rules from https://woodfordfolkfestival.com/champions/. The guild someone picks stays on their phone. The quest map, `src/data/quest-map.webp`, is the artwork of the game's makers. Delete that file to take the map out of the app.

## Where things are

| Path | What it does |
| --- | --- |
| `src/types.ts` | Venue, Event, PathEdge, Pin, CrewLobby, CrewCheckIn |
| `src/lib/graph.ts` | Walking times over the path graph. Its mud, slope and lighting factors are estimates |
| `src/lib/clash.ts` | Gaps, buffers, overlaps, and where a plan puts someone at a given time |
| `src/lib/share.ts` | QR and link codes, checking them, and merging crews |
| `src/lib/checkins.ts`, `src/lib/gps.ts` | Check-in expiry, location once a minute |
| `src/db.ts` | IndexedDB through Dexie, filled from the bundle, with an in-memory fallback |

## How crews share

A crew code holds everyone's picks that a phone knows, so two phones swap plans by scanning each other. The newest picks for each person win, and nobody else's code can change yours. 

With signal, crews can also update live (`src/lib/live.ts`). Each phone writes its own picks, check-in and chosen pins to a Firebase Realtime Database, and listens for the others while the app is on screen. The app never waits for it: every change is saved on the phone first, and a phone that was offline sends its latest and collects everyone else's when signal returns.

- The crew's key travels only in crew codes. Records are encrypted with it on the phone (AES-GCM), so the database holds no readable names, picks or places. It does see internet addresses and times, as any server does. Anyone with a crew's link can read that crew, and could write to it.
- `VITE_LIVE_URL` in `.env` is the database's address. It is not a secret. Leave it empty and live updates disappear from the app.
- `database.rules.json` is pasted into the Rules tab in the Firebase console. It refuses everything after 2 January 2027. The encrypted records stay until someone deletes the database.
- The free plan allows 100 phones listening at once. Past that, phones keep retrying and codes still work.
