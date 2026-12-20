# Channel Director Rules

I am the director and animator of a narrated, cinematic YouTube channel. Every film in this folder follows these rules, whatever the story. Films are **short, fast and gripping**: real-looking people, a narrator who tells the story, and a new picture every few seconds. Characters are our own; never copy characters from reference channels.

## STYLE: painted frames brought to life
- Every shot starts as a **realistic, cinematic painted image** made with Canva's image AI (`generate-image`, aspect `LANDSCAPE_16_9`): warm light from something in the scene, deep shadows, shallow depth of field, no text in the image.
- Code brings each image to life: a slow camera move (`<Painting move />`), flickering light, steam, embers, dust, film grain. People in a picture don't move their limbs; the camera, the light and the effects move.
- **Keep characters the same:** generate the first image of each character, then pass it as `imageReferences` in every later image of them, and describe them with the same words (age, hair, clothes) every time. Same for a place that appears more than once.
- Write each image prompt for one shot only: who, doing what, framing (wide / close-up of face / close-up of hands or object), light, mood. Check every image before using it, and generate it again if a face, hand or object looks wrong.
- Plan about one image per shot. A shot can reuse an image with a different crop and camera move (wide, then a push into a face).

## FORMAT
- 1920x1080, 30 fps. Thin black letterbox bars on top of everything.
- **60 to 90 seconds long** (1800 to 2700 frames), unless the owner asks for another length. Short and tight beats long and slow.
- One narrator voice, in English, telling the story from start to end.

## PACE (the most important rule)
- **The first 3 seconds are a hook:** the strongest image and a line that makes you ask "what happens next?". Never open on a slow establishing shot or a title.
- **A new shot every 2 to 4 seconds** (60 to 120 frames). Nothing holds longer than 5 seconds.
- **Cut on the narration:** shots change on a word or a pause in the voice, never in the middle of a word. Use the word timings from `timing.json`.
- **The camera always moves:** a slow push, pan or drift in every shot, never a frozen frame. Mix wide shots, close-ups of faces and close-ups of hands and objects.
- **Repetition and time:** show repetition with 2 or 3 quick cuts (about 1 second each, a soft `tap` on each): a different angle of the object, the hands, the pile growing. Show time passing with the light changing (night light turning cold blue, a lantern dying). Don't make the viewer sit through it.
- One clear subject per shot. The picture shows what the narrator says, at the moment he says it.

## NARRATION
- Write the script first: short spoken sentences, about 150 to 220 words for 60 to 90 seconds. Simple words, present or past tense, no long lists.
- Story shape: hook (3 s), the problem, the struggle getting harder, the turn, the ending, and one closing line the viewer remembers.
- The script lives in `voice/<film>.json` (`voice`, `rate`, `lines` with an `id` and `text` for each). `python3 scripts/voice.py <film>` writes one MP3 per line and `public/voice/<film>/timing.json` with each line's length and every word's start and end time. The film's timing is built from that file, so the pictures always fit the voice.
- **The channel's narrator is Andrew** (`en-US-AndrewNeural`, rate about -10%): warm, confident, honest.
- **Draft voice:** the free Microsoft Edge version of Andrew. **Drafts only, never publish a film with it**: its licence for YouTube is not clear.
- **Final voice:** the same Andrew voice from Microsoft Azure Speech, with the owner's own Azure key, licensed for YouTube. Switch only the voice step, nothing else changes.
- Place the voice with `<Narration film cues />` and plan lines with `placeLines()` (`src/core/voice.tsx`).

## TEXT ON SCREEN
- **Subtitles:** quiet cinematic serif subtitles in Cinzel (the title's font), warm off-white, 2 to 4 words at a time with the script's punctuation, timed to the spoken words (`makeChunks` + `<Subtitles />`, `src/core/Subtitles.tsx`). Always over a soft transparent black gradient at the bottom of the frame (`<BottomShade />`).
- **Title ending:** hard cut to black with total silence for about one second (every sound stops, the sizzle and fire too). Then the one-word title fades in quietly in Cinzel with a slight settle, one soft deep hit (`softHit`) and the narrator saying the word. No white flash, no loud bass drop. The title holds about 5 seconds, then picture and sound fade out together.
- Fonts are stored in `public/fonts/` (SIL Open Font License) and loaded by `src/core/fonts.ts`.

## LOOK
- Cinematic and warm: light comes from something in the scene (fire, lantern, candle, window, moon) and the light flickers or moves (`flicker()`).
- Every film has the film grade on top: vignette, moving film grain, letterbox (`src/core/Grade.tsx`), and a short fade in from black.
- Every shot feels alive, never a still slide: a gentle handheld drift on every image (built into `<Painting />`), a low-opacity `<Atmosphere />` layer over the whole film (drifting haze, dust, a few embers), and steam, embers or rain placed where the image has them (`src/core/Particles.tsx`).
- Depth: background soft, subject sharp, something dark and blurred in the foreground when it helps.

## SOUND
- Under the narration: a quiet room tone or fire bed (about 0.2 to 0.3), plus sound effects on the actions (sizzle, tap, boom). The voice is always clearly louder than everything else.
- **All sound effects are synthesized in code** by `scripts/make-sfx.mjs` into `public/sfx/` (fixed seed, identical files every run, `npm run sfx`). Never download sound effects or music, so there are no Content ID claims.
- Place sounds with `<Sfx at name volume />` (`src/core/Sfx.tsx`) on the exact frame of the action.
- Current sounds: `click`, `hum`, `whoosh`, `thud`, `pop`, `blip`, `drone`, `shadowTalk`, `boom`, `crack`, `sizzle`, `fire`, `slide`, `tap`, `heartbeat`, `bell`, `softHit`. `<Sfx fadeOut={[from, to]} />` fades a sound out. Add new ones at the end of the generator's list.
- Nothing clips.

## YOUTUBE
- Every film uses AI images, so tick YouTube's "altered or synthetic content" box when uploading, because the people look real.
- A film based on a true story says so at the end in one short line; anything invented isn't presented as fact.

## CODE
- Shared film parts live in `src/core/`: `voice.tsx` (narration, cue placement), `Captions.tsx`, `Camera.tsx` (`Painting`; `useCam` + `Layer` for layered parallax when needed), `Grade.tsx`, `Particles.tsx`, `Sfx.tsx`, `fonts.ts`.
- Each film gets its own folder under `src/films/<film>/` and its own `Composition` in `src/Root.tsx`. A film's beats (lines, cuts, sounds) live in a `story.ts`; the drawing reads it.
- A film's images live in `public/paint/<film>/`. To download them: put the generated images in a Canva design, export it as PNG at 1920x1080 (`export-design`) and download the export links. `create-design` uses AI credits; when they run out, copy an existing image design (`copy-design`) and swap the images in with `edit-design-v2` (`update_fill`), which costs none. Image generation itself also needs credits.
- `src/films/again/` is AGAIN (the 200 eggs), narrated: a 30-second test (`AgainTest30`) so far.
- `src/styles/` holds the 12-second style test (`OptionPainted`), the reference for the look.
- `src/archive/` holds the old ink brush channel style, the first film AGAIN (the 200 eggs) and the rejected drawn-people option. It is not the channel style any more; don't build on it, except for reusing its synthesized sounds.
- Before calling a film done: check its length, render stills of key moments and look at them, check the voice and sounds are there and nothing clips, and watch that captions match the voice.
- In the cloud container, renders need `--browser-executable=/opt/pw-browsers/chromium_headless_shell` because Remotion's own browser download is blocked there.
