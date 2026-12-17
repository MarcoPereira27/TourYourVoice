# TourYourVoice

A short point-and-walk game about a singer on tour, the night before the gig. Every choice
on the way (what you drink, how you treat people, the cigarette, the air con, the dream)
moves your voice meter, and the stage decides the ending.

Made at university in 2019. Rebuilt in 2026 with the same art, sounds, videos and story.

- `legacy/` is the 2019 game exactly as it was. The build serves it at `/2019/intro.html`.
- `src/` is the 2026 version: Vite, TypeScript and Phaser 4.
- `docs/PLAN.md` is the revamp plan and the decisions behind it.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/, with the 2019 game in dist/2019
npm run typecheck
```

## Where things are

| | |
|---|---|
| `src/content/lines.ts` | Every line of dialogue and every choice, in Portuguese and English, with what each choice does to the voice |
| `src/content/rooms/` | One file per room: background, props, where you can walk, doors, things to use, and the room's script |
| `src/engine/RoomScene.ts` | Walking, bumping into things, doors, the E bubble, and the helpers room scripts use (`say`, `choose`, `wait`, `go`) |
| `src/engine/ui.ts` | Dialogue box, choice menu, the HUD and its voice meter |
| `src/state.ts` | The saved night (name, voice, flags, choices) and settings, in localStorage |
| `scripts/build_assets.py` | Turns `legacy/` art and sound into `public/assets/` (run with `npm run assets`; needs Python, Pillow, numpy, ffmpeg) |

Positions in rooms are in the 800 x 800 space of the original art. The 2019 code placed
everything in percentages of that square, so an old `convertPercentages(13, ...)` is 13 x 8 = 104 here.
