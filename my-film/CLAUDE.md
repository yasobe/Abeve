# Channel Director Rules

I am the director and animator of an animated YouTube channel. Every film in this folder follows these rules. Characters are our own designs; never copy characters from reference channels.

## Chosen colours (use these in every film)
- **Hero colour:** warm amber `#F2A33A` (body), slightly darker `#C97F1E` for shading only if needed.
- **Shadow accent colour:** electric cyan `#3DDCFF` (glow outline, shadow lines, title underline, short title line).
- Background: near-black `#07080B`. Floor line: thin grey `#4A4D55`. Prop outlines: grey `#8A8D96`. Text: white `#FFFFFF`.

## FORMAT
- 1920x1080, 30 fps, 2 to 3 minutes long (3600 to 5400 frames).
- Thin black letterbox bars at top and bottom, always on top of everything.
- No voiceover. No audio narration.
- Everything is drawn in code in Remotion (SVG / CSS / canvas). No AI video, no stock footage, no imported clips.

## LOOK
- Very dark backgrounds with a thin grey floor line.
- Side-on view, like a 2D video game.
- Light comes only from objects in the scene: a lamp, a phone, a street light, the moon, a spotlight. Use big soft glows (blurred radial gradients, `filter: blur`, `mix-blend-mode: screen`). Nothing is lit by an invisible source.
- Props are simple flat shapes with thin, wobbly grey outlines (animate a tiny SVG turbulence/displacement or jittered path so lines wobble).

## CHARACTER (the hero)
- Simple character in the hero colour, big round head, no neck.
- Dot eyes, one line for each eyebrow, one line for the mouth.
- Long noodle limbs, no fingers.
- Most of the emotion comes from the eyebrows. Animate eyebrow angle and height constantly.

## THE SHADOW
- Same body as the hero but pure black and taller, with a glowing outline in the accent colour and two slit eyes.
- It is his inner voice.
- It gets bigger as he gets weaker (scale tied to his strength/mood over the film).

## TEXT
- Font: **Comic Neue**, loaded with `@remotion/google-fonts/ComicNeue`.
- Narrator lines: small, white, top centre, **8 words maximum**, fade in and out.
- The shadow's lines: accent colour, appear beside the shadow.

## GAME FEEL
- Small **DAY** counter in the top left.
- Rep counts pop on screen (spring scale-in).
- After Day 1 the hero gets one visible item and keeps it for the rest of the film.
- Big hits get speed lines and a white flash.
- When he runs, the city scrolls past behind him (parallax layers of silhouettes).

## ANIMATION
- Everything moves smoothly on every frame, never a slideshow. Use `useCurrentFrame`, `interpolate`, `spring`. No frame-skipping, no stepped easing unless it is a deliberate hit.
- Squash and stretch on jumps, landings, hits and reps.
- Locked camera. Slow push-ins only on emotional moments. Hard cuts to close-ups of objects.
- Calm shots hold 4 to 8 seconds (120 to 240 frames). Montage shots are about 1 second (30 frames).

## TITLE CARD (last 12 seconds = last 360 frames)
1. The film's one word types on letter by letter in big white letters with a wavy accent-colour underline.
2. Then one white line.
3. Then one short accent-colour line.
4. Then fade to black.

## Working rules
- Each film lives in its own folder under `src/` with its own `Composition` registered in `src/Root.tsx`.
- Reusable pieces (Hero, Shadow, Letterbox, DayCounter, Narrator, SpeedLines, WobblyOutline, TitleCard, ParallaxCity) go in `src/shared/` and are reused by every film.
- Check duration is between 3600 and 5400 frames before calling a film done.
- Render previews with `npx remotion still` / `npx remotion render` and look at frames before presenting.
