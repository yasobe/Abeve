import {Html5Audio, Sequence, staticFile} from 'remotion';

// Timing of one narration line, written by scripts/voice.py.
export type LineTiming = {ms: number; words: [string, number, number][]};
export type Timing = Record<string, LineTiming>;

export const FPS = 30;
export const msToFrames = (ms: number) => Math.round((ms / 1000) * FPS);

// One placed narration line: which line, and the frame it starts on.
export type Cue = {id: string; at: number};

// Plays every cue's audio file at its frame.
export const Narration: React.FC<{film: string; cues: Cue[]; volume?: number}> = ({film, cues, volume = 1}) => (
	<>
		{cues.map((c) => (
			<Sequence key={c.id + c.at} from={c.at} layout="none">
				<Html5Audio src={staticFile(`voice/${film}/${c.id}.mp3`)} volume={volume} />
			</Sequence>
		))}
	</>
);

// Places lines one after another, with a gap (frames) after each.
export const placeLines = (timing: Timing, ids: string[], start: number, gaps: number | number[] = 12): Cue[] => {
	let at = start;
	return ids.map((id, i) => {
		const cue = {id, at};
		at += msToFrames(timing[id].ms) + (Array.isArray(gaps) ? (gaps[i] ?? 12) : gaps);
		return cue;
	});
};

export const cueEnd = (timing: Timing, c: Cue) => c.at + msToFrames(timing[c.id].ms);
