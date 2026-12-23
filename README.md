# Where You Going to Be (Festival Flow)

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

Raise `version` in either file when you change it, so phones refresh their saved copy.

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

There is no server. A crew code holds everyone's picks that a phone knows, so two phones swap plans by scanning each other. The newest picks for each person win, and nobody else's code can change yours. Nothing updates by itself between scans.
