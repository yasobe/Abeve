import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BAR, C, FONT, H, W} from './theme';

export const Letterbox: React.FC = () => (
	<AbsoluteFill style={{pointerEvents: 'none'}}>
		<div style={{position: 'absolute', top: 0, left: 0, width: W, height: BAR, background: '#000'}} />
		<div style={{position: 'absolute', bottom: 0, left: 0, width: W, height: BAR, background: '#000'}} />
	</AbsoluteFill>
);

const pop = (frame: number, fps: number, at: number) =>
	spring({frame: frame - at, fps, config: {damping: 9, stiffness: 180, mass: 0.6}});

export const DayCounter: React.FC<{day: number; changedAt: number; style?: React.CSSProperties}> = ({day, changedAt, style}) => (
	<Counter label="DAY" n={day} changedAt={changedAt} style={style} />
);

// Small top-left counter for whatever the story counts (DAY 3, TRY 12, 5 KM). Pops when it changes.
export const Counter: React.FC<{label: string; n: number | string; changedAt: number; firstAt?: number; style?: React.CSSProperties}> = ({label, n, changedAt, firstAt = changedAt, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = frame < changedAt ? 0 : 0.8 + 0.2 * pop(frame, fps, changedAt);
	const day = n;
	return (
		<div
			style={{
				position: 'absolute', left: 60, top: BAR + 26, fontFamily: FONT, fontWeight: 700,
				fontSize: 34, color: C.white, opacity: frame < firstAt ? 0 : 0.85, letterSpacing: 3,
				transform: `scale(${s})`, transformOrigin: 'left center', ...style,
			}}
		>
			{label} {day}
		</div>
	);
};

const fade = (frame: number, from: number, to: number, f = 10) =>
	interpolate(frame, [from, from + f, to - f, to], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

export const Narrator: React.FC<{lines: {text: string; from: number; to: number}[]; style?: React.CSSProperties}> = ({lines, style}) => {
	const frame = useCurrentFrame();
	const l = lines.find((x) => frame >= x.from && frame < x.to);
	if (!l) return null;
	if (l.text.split(' ').length > 8) throw new Error(`Narrator line over 8 words: ${l.text}`);
	const o = fade(frame, l.from, l.to, 12);
	return (
		<div
			style={{
				position: 'absolute', top: BAR + 30, width: W, textAlign: 'center', fontFamily: FONT,
				fontSize: 36, color: C.white, opacity: o, transform: `translateY(${(1 - o) * 6}px)`, ...style,
			}}
		>
			{l.text}
		</div>
	);
};

export const ShadowLine: React.FC<{text: string; from: number; to: number; x: number; y: number; style?: React.CSSProperties}> = ({text, from, to, x, y, style}) => {
	const frame = useCurrentFrame();
	if (frame < from || frame >= to) return null;
	const o = fade(frame, from, to, 8);
	const jitter = Math.sin(frame * 1.7) * 1.5;
	return (
		<div
			style={{
				position: 'absolute', left: x, top: y + jitter, fontFamily: FONT, fontWeight: 700, fontSize: 46,
				color: C.accent, opacity: o, textShadow: `0 0 18px ${C.accent}`, whiteSpace: 'nowrap', ...style,
			}}
		>
			{text}
		</div>
	);
};

export const RepPop: React.FC<{n: number | string; at: number; x: number; y: number; hold?: number; style?: React.CSSProperties}> = ({n, at, x, y, hold = 26, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < at || frame > at + hold + 10) return null;
	const s = pop(frame, fps, at);
	const o = interpolate(frame, [at + hold, at + hold + 10], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const rise = interpolate(frame, [at, at + hold + 10], [0, -40]);
	return (
		<div
			style={{
				position: 'absolute', left: x - 100, top: y - 60 + rise, width: 200, textAlign: 'center',
				fontFamily: FONT, fontWeight: 700, fontSize: 96, color: C.white, opacity: o,
				transform: `scale(${s})`, WebkitTextStroke: `3px ${C.bg}`, ...style,
			}}
		>
			{n}
		</div>
	);
};

export const SpeedLines: React.FC<{at: number; cx: number; cy: number; dur?: number; color?: string; filter?: string}> = ({at, cx, cy, dur = 14, color = C.white, filter}) => {
	const frame = useCurrentFrame();
	const t = (frame - at) / dur;
	if (t < 0 || t > 1) return null;
	const lines = Array.from({length: 28}, (_, i) => {
		const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.07;
		const r1 = 140 + t * 260 + (i % 4) * 30;
		const r2 = r1 + 260 + (i % 5) * 60;
		return (
			<line
				key={i}
				x1={cx + Math.cos(a) * r1} y1={cy + Math.sin(a) * r1}
				x2={cx + Math.cos(a) * r2} y2={cy + Math.sin(a) * r2}
				stroke={color} strokeWidth={4 + (i % 3) * 2} strokeLinecap="round" opacity={1 - t}
			/>
		);
	});
	return (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
			<g filter={filter}>{lines}</g>
		</svg>
	);
};

export const Flash: React.FC<{at: number; dur?: number; color?: string}> = ({at, dur = 8, color = C.white}) => {
	const frame = useCurrentFrame();
	const o = interpolate(frame, [at, at + 1, at + dur], [0, 0.85, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	if (o <= 0) return null;
	return <AbsoluteFill style={{background: color, opacity: o}} />;
};
