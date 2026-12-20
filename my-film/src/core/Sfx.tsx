import {Html5Audio, Sequence, staticFile} from 'remotion';

// A synthesized sound effect (public/sfx, made by scripts/make-sfx.mjs) at an exact frame.
export const Sfx: React.FC<{at: number; name: string; volume?: number; loop?: boolean; frames?: number}> = ({at, name, volume = 1, loop, frames}) => (
	<Sequence from={at} durationInFrames={frames} layout="none">
		<Html5Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} loop={loop} />
	</Sequence>
);
