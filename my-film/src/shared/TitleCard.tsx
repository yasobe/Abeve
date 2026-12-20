// The channel's 12-second title card (360 frames): the film's one word types on in
// big ink brush letters with a wavy vermilion underline, then one ink line, one
// short vermilion line, then fade to black. Use inside a <Sequence> (local frames).
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {INK, LightPool, Paper, VERMILION} from './ink';
import {Sfx} from './Props';
import {FONT, H, W} from './theme';

const PER_LETTER = 9;
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const TitleCard: React.FC<{word: string; line: string; accent: string}> = ({word, line, accent}) => {
	const f = useCurrentFrame();
	const start = 24;
	const typed = Math.max(0, Math.min(word.length, Math.floor((f - start) / PER_LETTER) + 1));
	const typedEnd = start + word.length * PER_LETTER;
	const under = interpolate(f, [typedEnd + 6, typedEnd + 36], [0, 1], cl);
	const l1 = interpolate(f, [150, 170], [0, 1], cl);
	const l2 = interpolate(f, [210, 230], [0, 1], cl);
	const black = interpolate(f, [318, 352], [0, 1], cl);
	const wave = Array.from({length: 9}, (_, i) => `${i === 0 ? 'M' : 'Q'}${i === 0 ? '' : `${560 + i * 100 - 50},${i % 2 ? 656 : 704} `}${560 + i * 100},680`).join(' ');
	const len = 1000;
	return (
		<AbsoluteFill>
			<Paper x={W / 2} y={H / 2 - 40} rx={1200} ry={760} />
			<LightPool x={W / 2} y={H / 2 - 60} r={700} o={0.3} />
			<div
				style={{
					position: 'absolute', top: 330, width: W, textAlign: 'center', fontFamily: FONT, fontWeight: 700,
					fontSize: 260, letterSpacing: 24, color: INK, filter: 'url(#ink)',
				}}
			>
				{word.split('').map((ch, i) => (
					<span key={i} style={{opacity: i < typed ? 1 : 0, display: 'inline-block', transform: `scale(${i === typed - 1 ? interpolate(f - (start + i * PER_LETTER), [0, 4, 8], [1.25, 0.95, 1], cl) : 1})`}}>
						{ch}
					</span>
				))}
			</div>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<path d={wave} fill="none" stroke={VERMILION} strokeWidth={16} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - under)} filter="url(#ink)" />
			</svg>
			<div style={{position: 'absolute', top: 750, width: W, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 46, color: INK, opacity: l1}}>
				{line}
			</div>
			<div style={{position: 'absolute', top: 824, width: W, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 46, color: VERMILION, opacity: l2}}>
				{accent}
			</div>
			<AbsoluteFill style={{background: '#000', opacity: black}} />
			{word.split('').map((_, i) => (
				<Sfx key={i} at={start + i * PER_LETTER} name="tap" volume={0.7} />
			))}
			<Sfx at={typedEnd + 6} name="bell" volume={0.4} />
			<Sfx at={150} name="blip" volume={0.6} />
			<Sfx at={210} name="blip" volume={0.6} />
		</AbsoluteFill>
	);
};
