import React from 'react';
import {AbsoluteFill, Html5Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {C, FLOOR_Y, H, W} from './theme';

// SVG filter that makes prop outlines wobble a little, re-seeded every 4 frames.
export const WobbleDefs: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<defs>
			<filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
				<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={Math.floor(frame / 4)} />
				<feDisplacementMap in="SourceGraphic" scale={4} />
			</filter>
		</defs>
	);
};

export const Floor: React.FC<{y?: number}> = ({y = FLOOR_Y}) => (
	<line x1={0} y1={y} x2={W} y2={y} stroke={C.floor} strokeWidth={2} filter="url(#wobble)" />
);

const prop = {fill: C.propFill, stroke: C.outline, strokeWidth: 2.5, strokeLinejoin: 'round' as const};

// Floor lamp. x = pole position. on = 0..1 brightness.
export const Lamp: React.FC<{x: number; on: number}> = ({x, on}) => {
	const top = FLOOR_Y - 400;
	return (
		<g filter="url(#wobble)">
			<rect x={x - 40} y={FLOOR_Y - 10} width={80} height={10} rx={4} {...prop} />
			<line x1={x} y1={FLOOR_Y - 10} x2={x} y2={top} stroke={C.outline} strokeWidth={5} />
			<circle cx={x + 2} cy={top + 34} r={14} fill={on > 0.05 ? '#FFF4D6' : '#2A2C33'} opacity={0.4 + 0.6 * on} />
			<path d={`M${x - 70},${top + 40} L${x - 38},${top - 30} L${x + 42},${top - 30} L${x + 74},${top + 40} Z`} {...prop} />
		</g>
	);
};

// Big soft glow (put inside an AbsoluteFill above the scene; screen blend).
export const Glow: React.FC<{x: number; y: number; r: number; color: string; o: number}> = ({x, y, r, color, o}) => (
	<div
		style={{
			position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
			background: `radial-gradient(circle, ${color} 0%, ${color}55 30%, transparent 70%)`,
			opacity: o, mixBlendMode: 'screen', pointerEvents: 'none',
		}}
	/>
);

// Cone of light falling from a lamp shade to the floor.
export const LightCone: React.FC<{x: number; topY: number; spread: number; o: number; color?: string}> = ({x, topY, spread, o, color = '#FFE2A8'}) => (
	<svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: o}}>
		<defs>
			<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0%" stopColor={color} stopOpacity={0.35} />
				<stop offset="100%" stopColor={color} stopOpacity={0.04} />
			</linearGradient>
			<filter id="coneBlur"><feGaussianBlur stdDeviation={18} /></filter>
		</defs>
		<path d={`M${x - 60},${topY} L${x + 60},${topY} L${x + spread},${FLOOR_Y} L${x - spread},${FLOOR_Y} Z`} fill="url(#cone)" filter="url(#coneBlur)" />
		<ellipse cx={x} cy={FLOOR_Y} rx={spread * 0.9} ry={22} fill={color} opacity={0.18} filter="url(#coneBlur)" />
	</svg>
);

// Sound effect at a frame. All files in public/sfx are synthesized by scripts/make-sfx.mjs.
export const Sfx: React.FC<{at: number; name: string; volume?: number; dur?: number; loop?: boolean}> = ({at, name, volume = 1, dur, loop}) => (
	<Sequence from={at} durationInFrames={dur} layout="none">
		<Html5Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} loop={loop} />
	</Sequence>
);

export const Stage: React.FC<{children: React.ReactNode}> = ({children}) => (
	<AbsoluteFill style={{background: C.bg}}>{children}</AbsoluteFill>
);
