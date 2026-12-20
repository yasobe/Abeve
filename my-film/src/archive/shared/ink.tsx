// The channel style: ink brush on aged paper (sumi-e). Every film imports its
// palette, filters, paper, skins and text styles from here.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Skin} from './Figure';
import {FLOOR_Y, H, W} from './theme';

export const INK = '#141414';
export const SHADOW_BODY = '#0B0B0B';
export const WASH = '#3A3631';
export const PAPER = {lit: '#C9BC9E', mid: '#A89A7C', edge: '#7D705A'};
export const HERO = '#E8A13F';
export const VERMILION = '#B3121F';
export const LIGHT = '#FFF4DA';
export const LIGHT2 = '#FFF7E6';
export const BONE = '#F3E9D2';

// SVG filters: `ink` (ragged, bled brush edges that re-seed every 4 frames) and `fibers` (paper texture).
// Render once per frame inside a hidden <svg><defs>.
export const inkFilters = (frame: number) => (
	<>
		<filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
			<feTurbulence type="fractalNoise" baseFrequency={0.045} numOctaves={3} seed={Math.floor(frame / 4)} result="t" />
			<feDisplacementMap in="SourceGraphic" in2="t" scale={9} result="d" />
			<feGaussianBlur in="d" stdDeviation={1.6} result="b" />
			<feComponentTransfer in="b">
				<feFuncA type="table" tableValues="0 0 0.7 1 1" />
			</feComponentTransfer>
		</filter>
		<filter id="fibers" x="0" y="0" width="100%" height="100%">
			<feTurbulence type="fractalNoise" baseFrequency="0.012 0.25" numOctaves={3} seed={5} />
			<feColorMatrix type="saturate" values="0" />
		</filter>
		<filter id="softBlur" x="-50%" y="-50%" width="200%" height="200%">
			<feGaussianBlur stdDeviation={18} />
		</filter>
	</>
);

export const InkDefs: React.FC<{frame: number}> = ({frame}) => (
	<svg width={0} height={0} style={{position: 'absolute'}}>
		<defs>{inkFilters(frame)}</defs>
	</svg>
);

// Aged rice paper, lightest at the scene's light source (x, y), darker at the edges.
export const Paper: React.FC<{x: number; y: number; rx?: number; ry?: number; dim?: number}> = ({x, y, rx = 1300, ry = 800, dim = 0}) => (
	<AbsoluteFill>
		<AbsoluteFill
			style={{background: `radial-gradient(ellipse ${rx}px ${ry}px at ${x}px ${y}px, ${PAPER.lit} 0%, ${PAPER.mid} 55%, ${PAPER.edge} 100%)`}}
		/>
		{dim > 0 ? <AbsoluteFill style={{background: PAPER.edge, opacity: dim, mixBlendMode: 'multiply'}} /> : null}
	</AbsoluteFill>
);

// Paper-fibre texture over the whole picture.
export const Fibers: React.FC = () => (
	<svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.25}}>
		<rect width={W} height={H} filter="url(#fibers)" />
	</svg>
);

// The floor: one thick tapered brush stroke (inside an svg).
export const InkFloor: React.FC<{y?: number}> = ({y = FLOOR_Y}) => (
	<path
		d={`M30,${y - 1} Q${W * 0.3},${y - 6} ${W * 0.55},${y - 3} T${W - 30},${y - 1} L${W - 60},${y + 5} Q${W * 0.5},${y + 12} 60,${y + 4} Z`}
		fill={INK}
		filter="url(#ink)"
	/>
);

// Soft paper-white light (HTML layer, drawn behind the characters).
export const LightPool: React.FC<{x: number; y: number; r: number; o: number; color?: string}> = ({x, y, r, o, color = LIGHT}) => (
	<div
		style={{
			position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
			background: `radial-gradient(circle, ${color} 0%, ${color}88 30%, transparent 70%)`,
			opacity: o, mixBlendMode: 'screen', pointerEvents: 'none',
		}}
	/>
);

export const heroSkin: Skin = {body: HERO, outline: {color: INK, width: 18}, face: INK, filter: 'url(#ink)', headband: INK};
export const shadowSkin: Skin = {shadowBlur: false, shadowBody: SHADOW_BODY, accent: VERMILION, accentWidth: 12, eye: BONE, filter: 'url(#ink)'};
// Any other character: ink wash body, ink outline, paper-coloured face.
export const otherSkin: Skin = {body: WASH, outline: {color: INK, width: 16}, face: PAPER.lit, filter: 'url(#ink)', headband: INK};

export const textStyle = {
	narrator: {color: INK, fontWeight: 700, fontSize: 40} as React.CSSProperties,
	counter: {color: INK, opacity: 1} as React.CSSProperties,
	pop: {color: VERMILION, WebkitTextStroke: '0', fontSize: 110} as React.CSSProperties,
	shadow: {color: VERMILION, textShadow: 'none', fontSize: 52} as React.CSSProperties,
};
