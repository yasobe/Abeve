import {Html5Audio, interpolate, Sequence, staticFile} from 'remotion';

// A synthesized sound effect (public/sfx, made by scripts/make-sfx.mjs) at an exact frame.
// fadeOut: [from, to] in film frames, to fade it out smoothly.
export const Sfx: React.FC<{at: number; name: string; volume?: number; loop?: boolean; frames?: number; fadeOut?: [number, number]}> = ({
	at,
	name,
	volume = 1,
	loop,
	frames,
	fadeOut,
}) => (
	<Sequence from={at} durationInFrames={frames} layout="none">
		<Html5Audio
			src={staticFile(`sfx/${name}.wav`)}
			loop={loop}
			volume={(f) =>
				fadeOut ? volume * interpolate(f + at, fadeOut, [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : volume
			}
		/>
	</Sequence>
);
