import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {TITLE_FONT} from './fonts';
import {Cue, msToFrames, Timing} from './voice';

type Chunk = {text: string; from: number; to: number};

// Splits each narration line into subtitle chunks of 2 to 4 words, keeping the script's
// punctuation, timed to the spoken words.
export const makeChunks = (timing: Timing, cues: Cue[], script: Record<string, string>): Chunk[] => {
	const raw: {words: string[]; from: number; lastEnd: number}[] = [];
	for (const c of cues) {
		const t = timing[c.id];
		const tokens = script[c.id].split(/\s+/).filter(Boolean);
		const ws = tokens.length === t.words.length ? t.words.map((w, i) => [tokens[i], w[1], w[2]] as const) : t.words;
		// Phrases end at punctuation; a long phrase is split into even chunks of at most 4 words,
		// so there is never a lonely last word.
		const phrases: (typeof ws)[number][][] = [[]];
		ws.forEach((w, i) => {
			phrases[phrases.length - 1].push(w);
			if (/[.,!?;:\u2014]$/.test(w[0]) && i < ws.length - 1) phrases.push([]);
		});
		for (const ph of phrases) {
			const k = Math.ceil(ph.length / 4);
			const size = Math.ceil(ph.length / k);
			for (let j = 0; j < ph.length; j += size) {
				const part = ph.slice(j, j + size);
				raw.push({words: part.map((w) => w[0]), from: c.at + msToFrames(part[0][1]), lastEnd: c.at + msToFrames(part[part.length - 1][2])});
			}
		}
	}
	return raw.map((r, i) => {
		const next = raw[i + 1];
		const end = r.lastEnd + 10;
		return {text: r.words.join(' '), from: r.from - 2, to: next && next.from - 2 < end + 8 ? next.from - 2 : end};
	});
};

// Soft black gradient at the bottom so subtitles always read.
export const BottomShade: React.FC = () => (
	<AbsoluteFill style={{background: 'linear-gradient(to top, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.35) 18%, rgba(0,0,0,0) 38%)', pointerEvents: 'none'}} />
);

// Quiet cinematic serif subtitles, the same family as the title.
export const Subtitles: React.FC<{chunks: Chunk[]; bottom?: number}> = ({chunks, bottom = 120}) => {
	const frame = useCurrentFrame();
	const c = chunks.find((k) => frame >= k.from && frame < k.to);
	if (!c) return null;
	const o = interpolate(frame, [c.from, c.from + 4, c.to - 4, c.to], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<div
			style={{
				position: 'absolute',
				left: 0,
				right: 0,
				bottom,
				textAlign: 'center',
				fontFamily: TITLE_FONT,
				fontWeight: 500,
				fontSize: 50,
				letterSpacing: '0.06em',
				color: '#F3E7D2',
				opacity: o * 0.95,
				textShadow: '0 2px 12px rgba(0,0,0,0.8)',
			}}
		>
			{c.text}
		</div>
	);
};
