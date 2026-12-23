# Year-in-conferences video

Silent 1080×1350 MP4 for the LinkedIn feed, drawn from `data/events.yaml`. Not part of the Hugo build.
These notes are for whoever (human or LLM) makes the next one.

## Run

Needs Node 22+, Microsoft Edge (or change `channel` in `render.mjs`), and `pnpm install` in the repo root for the flags.

```sh
cd tools/year-video
npm ci
node render.mjs 2027 sheet.jpg 0 5 10 15    # contact sheet of those seconds, for checking
node render.mjs 2027 ~/Videos/2027.mp4      # full video, about 35 seconds with four processes
```

Each run prints the closing numbers, `DURATION`, `END` (when the closing screen starts) and `lands` (arrival time of each event). Use them to pick the seconds for the contact sheet.

## What to change for a new year

1. **`data/events.yaml`**: ask whether events are missing, especially ones only attended. Those get `attending: true` and no `talk`. Ask, don't guess: they were forgotten twice in 2026.
2. **`render.mjs`**, search for `YEARLY`: coordinates for new cities (`LL`), numeric codes for new countries (`NUM`), label sides on the closing map (`side`). A missing city or country stops the run and names it.
3. **`film.js`**, search for `YEARLY`: `wide`, the opening and closing map view. Every stop must fit, and none may sit behind the avatar at the bottom right.
4. **Title**: `git log -- conferences/<year>` follows the year by itself. For different wording, agree on it with Christian before rendering.

Outside Europe needs more work: the projection and its clip area (`proj` in `film.js`), the zoom limits in `frame()`, and `lakes.json` all assume Europe.

## How it works

- `render.mjs` reads the data, opens a page in Edge, calls `draw(t)` for each frame and pipes the images to ffmpeg.
- `film.js` does all the drawing. `draw(t)` depends only on `t`, so any frame can be drawn alone and four processes can share the work. Keep it that way: no state carried between frames.
- The route is a guess, since the data only has venues: home to Linz when more than 2 days lie between two events, otherwise straight on.
- Events in Linz get a hop on the spot.

## Settled in 2026, please keep

- Font is Overpass (Overpass Mono for the title). The blog's own Bricolage Grotesque was rejected as "AI slop".
- Borders are Natural Earth 1:10m plus lakes. The 1:50m set looked wrong up close.
- Small avatar. Calendar with twelve equal months and three-letter names.
- Blue bar = the event you are at, yellow = spoken, white = attended only. Attended events also get an "Attending" tag, a smaller flag and a paler country.
- Train and plane icons were tried and dropped as too noisy.
- No "my" and no "travels" in the title.

## Check before handing over

Look at frame 0 (it is the LinkedIn thumbnail), every new stop, and the closing map for overlapping names. Then have a person watch it once for pacing.
