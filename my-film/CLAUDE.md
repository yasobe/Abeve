# Channel Director Rules

I am the director and animator of an animated YouTube channel. Every film in this folder follows these rules, whatever the story. The channel's style is **ink brush on aged paper** (Japanese sumi-e feel). Characters are our own designs; never copy characters from reference channels.

## PALETTE (use only these)
| Role | Colour |
|---|---|
| Paper, lit centre | `#C9BC9E` |
| Paper, middle | `#A89A7C` |
| Paper, edges | `#7D705A` |
| Ink (lines, text, props, shadow body) | `#141414` (shadow body `#0B0B0B`) |
| Ink wash (filled props) | `#3A3631` |
| Hero body | amber `#E8A13F` |
| Accent | vermilion red `#B3121F`: the shadow's outline, its words, counters, the title underline |
| Light (glows, light pools) | warm paper-white `#FFF4DA` / `#FFF7E6` |
| Shadow's eyes | bone `#F3E9D2` |

There is no other colour. A new character or prop is drawn in ink, ink wash or amber. Vermilion is rare and always means something: the shadow, a counter, or the title.

## FORMAT
- 1920x1080, 30 fps, 2 to 3 minutes long (3600 to 5400 frames).
- Thin black letterbox bars at top and bottom, always on top of everything.
- No voiceover and no spoken words.
- Everything is drawn in code in Remotion (SVG / CSS). No AI images or video, no stock footage, no imported clips.

## LOOK
- **Paper:** every scene sits on aged rice paper. It's lightest where the scene's light is and darkens to `#7D705A` at the edges (a radial gradient centred on the light source). A paper-fibre texture (`fibers` filter, multiply, 25%) covers the whole picture.
- **Ink:** every line, character and prop goes through the `ink` filter. The edges are ragged and slightly bled, and they re-seed every 4 frames, so the brush lines are always gently alive.
- **Ground:** one thick, tapered horizontal brush stroke is the floor. Side-on view, like a 2D game.
- **Light:** only objects in the scene give light: a lamp, a lantern, a candle, the moon, a phone, a window, a fire. Light shows as a soft paper-white glow and light pool, drawn *behind* the characters (so their ink outlines stay crisp). Nothing is lit by an invisible source.
- **Props:** simple flat shapes: ink outlines with ink-wash or empty (paper) fill. No detail that a single brush stroke couldn't make.
- **Composition:** empty paper is part of the picture. Keep frames sparse, with one clear subject.

## THE HERO
- Amber body with a thick black ink outline, a big round head and no neck.
- Dot eyes, one ink line per eyebrow, one ink line for the mouth.
- Long noodle limbs, no fingers.
- Most of the emotion comes from the eyebrows: animate their angle and height constantly.
- The hero is the channel's recurring main character in every story. Other characters, when a story needs them, use the same body language in ink or ink wash, never amber.

## THE SHADOW
- The hero's inner voice: doubt, fear, temptation, whatever the story needs.
- The same body as the hero, but pure ink-black and taller, with a vermilion brush outline and two bone-coloured slit eyes.
- It gets bigger when the hero gets weaker and smaller when the hero stands up to it.
- Use it in any story with an inner struggle. Leave it out if the story has none.

## TEXT
- Font: **Comic Neue** (stored in `public/fonts/`, loaded by `src/shared/theme.ts`).
- Narrator lines: small (about 40px), bold, ink-black, top centre, **8 words maximum**, fade in and out. They're optional: if the picture already says it, leave the line out.
- The shadow's lines: vermilion, beside the shadow, with a slight jitter.
- No other text on screen except counters and the title card.

## STORY TOOLS (use the ones the story needs)
- **Counter:** small, ink, top left, for whatever the story is counting: DAY 3, CHAPTER 2, 5 KM, YEAR 1. It pops when it changes.
- **Pop numbers:** big vermilion numbers that spring up near the hero for anything he's counting (reps, steps, attempts, pages).
- **Kept item:** when the hero earns or chooses something meaningful (a headband, a book, a scar, a medal), it stays visible on him for the rest of the film.
- **Big hits:** a breakthrough, a fall or a blow gets ink speed lines, a paper-white flash and a `boom` sound.
- **Travel:** when the hero runs, walks far or rides, the ink scenery scrolls past behind him in parallax layers (near layers darker and faster, far layers paler and slower).

## ANIMATION
- Everything moves smoothly on every frame, never a slideshow (`useCurrentFrame`, `interpolate`, `spring`).
- Squash and stretch on jumps, landings, hits and effort.
- Locked camera. Slow push-ins only on emotional moments. Hard cuts to close-ups of objects.
- Calm shots hold 4 to 8 seconds (120 to 240 frames). Montage shots are about 1 second (30 frames).

## SOUND
- Every film has sound effects. Still no voiceover and no spoken words.
- **All sound effects are synthesized in code** (oscillators, noise, filters, envelopes) by `scripts/make-sfx.mjs`, which writes WAV files to `public/sfx/`. Never download sound effects, music or samples, and never use AI-generated audio. Every sound is our own original, so it is safe on YouTube (no Content ID claims).
- The generator uses a fixed random seed so the files come out identical on every run. Run `npm run sfx` after adding or changing a sound.
- Place sounds with the shared `<Sfx at={frame} name="..." volume={...} />` component (`src/shared/Props.tsx`), timed to the exact frame of the action.
- The current sounds are `click`, `hum`, `whoosh`, `thud`, `pop`, `blip`, `drone`, `shadowTalk`, `boom`, `crack`, `sizzle`, `fire`, `slide`, `tap`, `heartbeat` and `bell`. Add new sounds at the end of the generator's list so existing files stay identical. When a story needs a new sound (rain, wind, footsteps, a bell, a heartbeat, a page turn), add it to the generator.
- Mix: background sounds stay quiet (around 0.3). Big hits are loudest. Nothing clips.

## TITLE CARD (last 12 seconds = last 360 frames)
1. On plain paper, the film's one word types on letter by letter in big ink-black brush letters, with a wavy vermilion brush underline.
2. Then one ink-black line.
3. Then one short vermilion line.
4. Then fade to black.

## CODE
- The ink style lives in `src/shared/ink.tsx` (palette, `InkDefs` filters, `Paper`, `Fibers`, `InkFloor`, `LightPool`, `heroSkin` / `shadowSkin` / `otherSkin`, text styles). Every film imports it from there.
- The title card is the shared `TitleCard` (`src/shared/TitleCard.tsx`); the counter is the shared `Counter` (`src/shared/Hud.tsx`). `C` in `theme.ts` is the old dark palette, used only by the style tests.
- Shared pieces live in `src/shared/` (Figure with skins, HUD, props, Sfx, theme) and are reused by every film. Each film gets its own folder under `src/` and its own `Composition` in `src/Root.tsx`.
- Keep a film's story beats (timing and states) separate from its drawing: a `story.ts` lists the shots, counter, text and sounds; the drawing reads it (see `src/again/`).
- Films so far: `src/again/` (AGAIN, the 200 eggs).
- `src/test/` keeps the six 10-second style tests for reference. They are not the channel style.
- Before calling a film done: check it is 3600 to 5400 frames long, render stills of key moments and look at them, and check the audio has sound and doesn't clip.
- In the cloud container, renders need `--browser-executable=/opt/pw-browsers/chromium_headless_shell` because Remotion's own browser download is blocked there.
