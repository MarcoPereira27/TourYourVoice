# TourYourVoice: revamp plan

Source read: `MarcoPereira27/TourYourVoice`, 3 commits (Jan 2019, Apr 2020), 12 JS files (about 2,000 lines), 13 HTML pages, 1,400 lines of CSS, 157 MB of assets.

## 1. What the game is (so we keep it)

You are the singer of a band on tour. The concert is tomorrow, and the game is about getting through the night with your voice in shape. A **voice meter** starts at 50 out of 100. Every choice moves it. On stage, more than 65 plays the good ending, 65 or less plays the bad one.

| # | Scene (old file) | What happens | Voice change |
|---|---|---|---|
| 0 | `intro.html` | Animated title, type your name | |
| 1 | `intro2.html` | 27 s narrative video, controls card | |
| 2 | Van (`index.html`) | "Hmm, I could eat something... I think I saw a restaurant on the way." Click the guitar or radio for sounds, the crate and the mattress for lines | |
| 3 | Car park (`parque1`) | Leave the van, walk right | |
| 4 | Street (`parque2`) | Diner door. After the diner: "Concert's tomorrow and my mattress is killing my back... I'll sleep at that motel." | |
| 5 | Diner (`restaurante`) | Ask for dinner, get a ham and cheese sandwich, pick a drink | whiskey -10, water +5, wine -5, licorice tea +10 |
| 6 | Street (`parque3`) | Motel door (locked until the diner is done) | |
| 7 | Motel lobby (`motel`) | Virgílio walks in and cuts the queue | polite "I think I was first" +10, shout "Are you blind?!" -10 |
| 8 | Corridor (`corredor`) | A fan: "Aren't you the singer of that band?! Want a cigarette?" | "No thanks, I don't smoke" +10, "Get out of my way!!" (shout) +5, "Yeah, give me one" -5, "Give me a pack" -10 |
| 9 | Room 12 (`quarto`) | "I'm so hot! I'll turn on the AC" | 5 °C -10, 10 °C -5, 15 °C +5, 20 °C +10 |
| 10 | Dream (`sonho`) | 45 s catch game: tea and honey are good, cigarettes and wine are bad | score 0 or less -10, 1 to 9 +5, 10+ +10 |
| 11 | `cutscene1` | 14.6 s video, van to venue | |
| 12 | Stage (`palco`) | Walk to the mic, press E | good or bad ending video |

Best possible run: 50 + 10 × 5 = 100. All the dialogue is in Portuguese and is **baked into PNG images** (59 dialogue and option images).

## 2. What is wrong with the old code

Concrete things, so the rebuild fixes them on purpose:

1. **One HTML page per scene, state in cookies.** Every door is `window.location = "x.html"`. Voice, name and flags live in cookies parsed by regex; a missing cookie gives `NaN` voice.
2. **Movement runs on key-repeat.** Each `keypress` moves 5 px, so speed depends on the OS key-repeat setting, and the first step stalls. The van uses `onkeydown`, every other scene `onkeypress`.
3. **Layout is computed once from `window.innerHeight`.** Resize the window and the collision boxes no longer match the art (`fodeteBugDoCSS` in `funcoes.js`).
4. **Collision is push-back after the move**, 5 px at a time, and exits fire on any overlap.
5. **Dialogue is a chain of `setTimeout`s** showing and hiding images. No skipping, no advancing at your own pace, no translation.
6. **Dream game scoring is broken.** Caught items are hidden but stay in the array, and collision runs every 1 ms (`setInterval(verificaColisao, 1)`), so one catch counts many times. The result is close to random.
7. **Room: pressing E anywhere sleeps**, even before you pick the AC temperature (`quarto.js`).
8. **Corridor shout gives +5** while the motel shout gives -10. Almost certainly a mistake: shouting should hurt your voice.
9. **Silent gates.** The motel door and the corridor door just refuse to open with no line saying why.
10. **Modern browsers block the audio.** Scenes call `.play()` on load without a click, so most scene music and ambience is silent today.
11. **Never wired in:** `good_catch.mp3`, `bad_catch.mp3`, `PortaCarrinha.mp3`, `interação.mp3` (sounds you made but never play), plus `sinal1.png`, some 800×800 walk frames and spare props.
12. **Weight:** two WAVs are 109 MB of the 157 MB (`musicamotel.wav` 66 MB, `musica_minijogo.wav` 43 MB).
13. Small ones: `caixa` width/height swapped in CSS, the HUD toggle copy-pasted into 11 files, Google Fonts loaded from the web, no mobile input at all.

Good news hidden in there: every position in the old code is a percentage of an **800×800 square** (both axes use `innerHeight`). So every prop, wall, exit and spawn point ports 1:1 to source pixels by multiplying by 8. The art is all 800×800 too.

## 3. What the revamp is

Same story, same scenes, same art, same sounds, same videos, same choices. One page, smooth to play, works on a phone, fixes the bugs above, and adds a small gift layer.

### Stack

**Vite + TypeScript + Phaser**, static build, no server.

Why Phaser rather than plain canvas: it gives scenes, integer pixel scaling with letterboxing, audio unlock on first tap, tweens for fades, keyboard and touch input, and video playback out of the box. That is most of what the old code was hand-rolling badly.

### Project shape

```
touryourvoice/
  legacy/              the 2019 game, untouched, still playable at /2019
  assets-src/          original files, untouched
  scripts/
    build-assets.mjs   GIF -> spritesheet, WAV -> OGG/MP3, crop portraits, recompress video
  public/assets/       generated output
  src/
    main.ts
    state.ts           name, voice, flags, choices; saved to localStorage
    engine/
      Player.ts        4-direction walk with the existing frames, fixed speed, y-sorting
      Room.ts          background, props with collision boxes, walk area, exits, hotspots
      Dialogue.ts      box, portrait, typewriter text, advance and skip
      Choice.ts        2 to 4 options, keyboard, mouse and tap
      Hud.ts           name plate + voice meter (hud_serio.png, 5vp.png)
      Touch.ts         on-screen pad and action button on phones
    scenes/            Boot, Title, Intro, Van, CarPark, Street, Diner, MotelStreet,
                       Lobby, Corridor, Room, Dream, Drive, Stage, Ending, Credits
    content/
      rooms.ts         every room as data (coordinates from the old code × 8)
      script.pt.ts     all dialogue as text, transcribed from the PNGs
      script.en.ts     optional English
```

Each room is data, not code: background, props with boxes, walk rectangle, exits, hotspots and triggers. The Diner, Lobby, Corridor and Room scenes are then about 20 lines each instead of 150.

### Asset pipeline (one script, run once)

- **Animated GIF backgrounds** (car park, both streets, stage, lights, corridor fan): Phaser can't play GIFs, so split them into spritesheets at the original frame timing.
- **Audio**: WAV to OGG plus an MP3 fallback. About 110 MB becomes about 5 MB.
- **Dialogue**: crop the five character portraits (singer, waiter, Virgílio, receptionist, fan) out of the dialogue PNGs, keep the empty box frame (`fundo_opcao.png`), and render the text live.
- **Videos**: keep them as they are, re-encode H.264 at a sane bitrate, add a skip button.
- **Font**: a self-hosted pixel font close to the baked one (Press Start 2P is the closest match, OFL licence), plus VT323 for the HUD as before.

Originals stay in `assets-src/` and in `legacy/`, so nothing is lost.

## 4. Fixes and polish (staying 2019 in spirit)

- Smooth movement at a fixed speed, walk cycle from your existing 4×4 frames, the character walks *behind* furniture.
- An **E** bubble (`interacao_e.png`) floats over anything you can use; click or tap works too.
- Dialogue advances on E, Space, click or tap; holding skips. A typewriter sound from `interação.mp3`.
- A floating +10, +5 or 0 from `mais_dez.png`, `mais_cinco.png`, `zero.png` after every choice, not only after the dream.
- Gates get a line: "I should eat something first", "I need the key from reception".
- Dream game scores each catch once, plays `good_catch` and `bad_catch`, and the falling items are the tea, honey, wine and cigarette sprites you drew.
- Room: you sleep by using the bed, only after the AC choice.
- Corridor shout becomes -5 (**your call**, see the questions).
- Music starts after the first tap; settings for volume and mute.
- Resizing and rotating the phone never break anything (fixed 800×800 world, scaled).
- Save and continue; a Restart button that also works mid-run.

## 5. Gift layer (pick two or three, not all)

1. **Credits screen** with the original uni team and "2019 / 2026".
2. **The 2019 version playable at `/2019`**, bugs and all. A good laugh among the people who wrote it.
3. **End-of-night recap**: "You drank licorice tea, were polite to Virgílio, refused the cigarette, slept at 20 °C. Voice 90." With a share line.
4. **Both endings unlocked** tracker on the title screen.
5. **A personal link** (`?name=Rui`) that fills in the name and opens with a short dedication.
6. **English toggle**, if some of the friends don't read Portuguese.

## 6. Phases

| Phase | Done when |
|---|---|
| 0. Preserve | Tag `v2019`, move the old game to `legacy/`, asset script runs and outputs everything |
| 1. Engine + Van | You walk around the van with smooth movement, bump into the bed, click the guitar and radio, read the two opening lines, leave by the door. **Checkpoint: does it feel right?** |
| 2. The night | Car park, street, diner, motel street, lobby, corridor, room, all choices, voice meter, save |
| 3. Dream, stage, endings | Fixed dream game, drive video, stage, both endings, restart |
| 4. Phone and polish | Touch controls, audio unlock, skip, settings, check on a real phone |
| 5. Gift + ship | The chosen extras, credits, deploy, a full playthrough of both endings on desktop and phone |

Phase 1 is the one that tells us if the approach is right, so I would stop there and show you before porting the rest.

## 7. Hosting

The repo is public, so **GitHub Pages** from the `TourYourVoice` repo is free (Actions minutes are free on public repos) and gives `marcopereira27.github.io/TourYourVoice`. Vercel also works if you want a custom domain.

To push there from a cloud session I need push access to that repo attached; reading it works already.

## 8. Decisions (answered 2026-12-17)

1. **Dialogue text**: rendered live from the transcribed script (`src/content/lines.ts`).
2. **Language**: Portuguese and English.
3. **Phone**: yes, if possible. Done with an on-screen stick and an E button.
4. **Balance**: corridor shout is -5; the good ending stays above 65.
5. **Who it is for**: the uni team that made it. So the credits screen and the 2019 version at `/2019` come first in the gift layer.
