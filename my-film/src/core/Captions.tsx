import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CAPTION_FONT} from './fonts';
import {Cue, msToFrames, Timing} from './voice';

// Word-by-word captions that follow the narration. The spoken word lights up;
// the line pops in, and fades out when the line ends.
export const Captions: React.FC<{timing: Timing; cues: Cue[]; accent?: string; bottom?: number}> = ({
	timing,
	cues,
	accent = '#FFC15E',
	bottom = 150,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const cue = cues.find((c) => frame >= c.at && frame < c.at + msToFrames(timing[c.id].ms) + 6);
	if (!cue) return null;
	const t = timing[cue.id];
	const local = frame - cue.at;
	const ms = (local / fps) * 1000;
	const end = msToFrames(t.ms);
	const inS = spring({frame: local, fps, config: {damping: 14, stiffness: 180}});
	const out = interpolate(local, [end - 2, end + 6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<div
			style={{
				position: 'absolute',
				left: 160,
				right: 160,
				bottom,
				textAlign: 'center',
				fontFamily: CAPTION_FONT,
				fontWeight: 800,
				fontSize: 58,
				lineHeight: 1.25,
				color: 'white',
				opacity: out,
				transform: `translateY(${(1 - inS) * 24}px) scale(${0.96 + 0.04 * inS})`,
				textShadow: '0 4px 18px rgba(0,0,0,0.85), 0 0 3px rgba(0,0,0,0.9)',
			}}
		>
			{t.words.map(([w, s], i) => {
				const lit = ms >= s;
				const pop = spring({frame: local - msToFrames(s), fps, config: {damping: 12, stiffness: 260}});
				return (
					<span
						key={i}
						style={{
							display: 'inline-block',
							marginRight: '0.28em',
							color: lit ? (i === t.words.length - 1 || t.words.length < 3 ? accent : 'white') : 'rgba(255,255,255,0.45)',
							transform: `scale(${lit ? 1 + 0.12 * (1 - pop) : 1})`,
						}}
					>
						{w}
					</span>
				);
			})}
		</div>
	);
};
