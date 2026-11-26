[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/somanybaby/flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/somanybaby/flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Skyline Courier

A complete original flight game for the make.fun bounty
**"Make the best flight game"** (best-flight-game-20261126-0057).
Fly a 60 NM valley route in a courier plane, thread 20 golden rings,
pocket parcels, dodge balloons and storm cells, and land at Meridian Field
before the 150-second clock runs out.

## Play

```sh
node serve.ts            # http://localhost:8080
```

Or open `game/index.html` straight from disk — the game is plain static
files (ES modules, no library, no network request) and plays offline in a
desktop browser.

- **↑ ↓** climb and descend, **← →** bank and turn
- **Shift** boosts, **+ / −** trim the throttle
- The mouse steers too; hold a click to boost
- **P** pauses, **M** mutes, **R** restarts, **Space** starts
- `?seed=N` fixes the valley, the rings and the hazards

Three airframes. Lose one by hitting a balloon or a storm cell, or by
diving into the valley floor. A ring is worth 100 points, a parcel 25,
finishing the route a 500-point bonus — 1,000 more for landing on the
runway.

## What's in the cockpit

A chase view from behind and above the plane: the valley scrolling below
with its river, road, fields, houses and ponds, a far ridge with snow
caps, the departure and destination runways, and the instruments lit
along the bottom — attitude indicator, altimeter, compass strip,
airspeed and throttle. The top bar shows score, rings, parcels, route
remaining and the clock. Every sound is synthesized live with WebAudio:
engine, wind, ring chimes, parcel blips and a crash thud. No audio files.

## Files

- `game/index.html` — the page, canvas and accessibility text
- `game/src/config.js` — the route, the clock, the plane's numbers
- `game/src/random.js` — a seeded generator, so a seed replays the same valley
- `game/src/world.js` — the rules: rings, parcels, hazards, scoring
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sounds, no files
- `game/src/render.js` — every pixel: sky, valley, plane, instruments
- `game/src/shots.js` — the four screenshot scenes, played forward for real
- `game/src/main.js` — boot and the one loop
- `serve.ts` — a tiny static server for local play
- `shots.json` — the four screenshot scenes and their seeds
- `main.ts` — the entry program: copies game/ and screenshots/ to /output
  and writes /output/dossier.json with the vendored make.fun library
- `vendor/makefun-game.ts` — the make.fun library, copied unchanged
  from the bounty kit

## Screenshots

Four staged frames, each played forward from a real flight with the
autopilot (`?shot=…&seed=7`): the cover mid-route, the start over the
departure runway, a high cruise, and the final approach to Meridian Field.

## License

MIT — see `LICENSE`. All art, sound and names are original to this game.
