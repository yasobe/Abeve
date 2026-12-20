import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Floor, Glow, Lamp, LightCone} from '../shared/Props';
import {C, FLOOR_Y, H, W} from '../shared/theme';
import {Look} from './StyledScene';
import {LAMP_X, SHADOW_X} from './timeline';

const BULB_Y = FLOOR_Y - 366;
const SHADE_TOP = FLOOR_Y - 430;
const SHADE_BOT = FLOOR_Y - 360;

// Generic lamp geometry, styled per look.
const lampShape = (o: {fill: string; stroke: string; sw: number; pole: string; bulb: string; on: number; filter?: string}) => (
	<g filter={o.filter} strokeLinejoin="round">
		<rect x={LAMP_X - 40} y={FLOOR_Y - 10} width={80} height={10} rx={3} fill={o.pole} stroke={o.stroke} strokeWidth={o.sw} />
		<line x1={LAMP_X} y1={FLOOR_Y - 10} x2={LAMP_X} y2={SHADE_BOT} stroke={o.pole} strokeWidth={8} />
		<circle cx={LAMP_X + 2} cy={BULB_Y} r={14} fill={o.bulb} opacity={0.35 + 0.65 * o.on} />
		<path
			d={`M${LAMP_X - 70},${SHADE_BOT} L${LAMP_X - 38},${SHADE_TOP} L${LAMP_X + 42},${SHADE_TOP} L${LAMP_X + 74},${SHADE_BOT} Z`}
			fill={o.fill} stroke={o.stroke} strokeWidth={o.sw}
		/>
	</g>
);

const cone = (spread: number) => `M${LAMP_X - 62},${SHADE_BOT} L${LAMP_X + 66},${SHADE_BOT} L${LAMP_X + spread},${FLOOR_Y} L${LAMP_X - spread},${FLOOR_Y} Z`;

// ---------------------------------------------------------------- CLASSIC
export const classic: Look = {
	defs: (f) => <WobbleDefsInline frame={f} />,
	background: () => <AbsoluteFill style={{background: C.bg}} />,
	floor: () => <Floor />,
	lamp: (on) => <Lamp x={LAMP_X} on={on} />,
	lights: (s) => (
		<>
			<LightCone x={LAMP_X + 2} topY={FLOOR_Y - 360} spread={280} o={s.lampOn} />
			<Glow x={LAMP_X + 2} y={BULB_Y} r={560} color="#FFD890" o={0.5 * s.lampOn} />
			<Glow x={SHADOW_X} y={FLOOR_Y - 260} r={340} color={C.accent} o={0.22 * s.shadow.rise * s.shadow.scale} />
		</>
	),
	heroSkin: {},
	shadowSkin: {},
	text: {},
};

// The classic wobble filter, rendered into the shared hidden <defs>.
const WobbleDefsInline: React.FC<{frame: number}> = ({frame}) => (
	<filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
		<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={Math.floor(frame / 4)} />
		<feDisplacementMap in="SourceGraphic" scale={4} />
	</filter>
);

// ---------------------------------------------------------------- 1. PIXEL ART
// The whole scene is snapped to a 10px grid (192x108 "pixels"); text to a 4px grid.
const pixelFilter = (id: string, block: number) => {
	const dot = 2;
	const r = (block - dot) / 2;
	return (
		<filter id={id} x={0} y={0} width={W} height={H} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse">
			<feFlood x={r} y={r} width={dot} height={dot} />
			<feComposite width={block} height={block} />
			<feTile result="grid" />
			<feComposite in="SourceGraphic" in2="grid" operator="in" />
			<feMorphology operator="dilate" radius={r} />
		</filter>
	);
};

const stepped = (x: number, y: number, radii: number[], color: string, o: number) =>
	radii.map((r) => (
		<div
			key={r}
			style={{
				position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
				background: color, opacity: o, mixBlendMode: 'screen',
			}}
		/>
	));

export const pixel: Look = {
	defs: () => (
		<>
			{pixelFilter('px10', 10)}
			{pixelFilter('px4', 4)}
		</>
	),
	background: () => (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
			<defs>
				<pattern id="bricks" width={80} height={40} patternUnits="userSpaceOnUse">
					<rect width={80} height={40} fill="#0E0F1F" />
					<rect x={0} y={0} width={80} height={10} fill="#151730" />
					<rect x={0} y={20} width={80} height={10} fill="#151730" />
					<rect x={20} y={0} width={10} height={20} fill="#151730" />
					<rect x={60} y={20} width={10} height={20} fill="#151730" />
				</pattern>
			</defs>
			<rect width={W} height={FLOOR_Y} fill="url(#bricks)" />
			<rect y={FLOOR_Y} width={W} height={H - FLOOR_Y} fill="#1B1526" />
			{Array.from({length: 24}, (_, i) => (
				<rect key={i} x={i * 80 + (i % 2) * 20} y={FLOOR_Y + 40 + (i % 3) * 30} width={40} height={10} fill="#241c33" />
			))}
		</svg>
	),
	floor: () => <rect x={0} y={FLOOR_Y - 4} width={W} height={10} fill="#3A3550" />,
	lamp: (on) => lampShape({fill: '#C9B98F', stroke: '#1E1C2A', sw: 6, pole: '#5D5A6E', bulb: '#FFF6C8', on}),
	lights: (s) => (
		<>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: s.lampOn}}>
				<path d={cone(300)} fill="#FFD27A" opacity={0.1} />
				<path d={cone(200)} fill="#FFD27A" opacity={0.1} />
				<path d={cone(110)} fill="#FFD27A" opacity={0.08} />
			</svg>
			{stepped(LAMP_X + 2, BULB_Y, [520, 380, 250, 130], '#FFD27A', 0.07 * s.lampOn)}
			{s.shadow.visible ? stepped(SHADOW_X, FLOOR_Y - 260, [320, 220], C.accent, 0.06 * s.shadow.rise) : null}
		</>
	),
	heroSkin: {outline: {color: '#3B1F00', width: 10}},
	shadowSkin: {shadowBlur: false, accentWidth: 22},
	lightsBehind: true,
	sceneFilter: 'url(#px10)',
	hudFilter: 'url(#px4)',
	text: {
		narrator: {fontWeight: 700, fontSize: 44},
		day: {fontSize: 40, color: '#FFE066', opacity: 1},
		rep: {fontSize: 120, color: '#FFE066', WebkitTextStroke: '8px #1A1020', paintOrder: 'stroke'},
		shadow: {fontSize: 54, textShadow: 'none'},
	},
};

// ---------------------------------------------------------------- 2. PAPER CUT-OUT
export const paper: Look = {
	defs: () => (
		<>
			<filter id="paper" x="-15%" y="-15%" width="130%" height="130%">
				<feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves={3} seed={3} result="t" />
				<feDisplacementMap in="SourceGraphic" in2="t" scale={7} result="torn" />
				<feDropShadow dx={6} dy={8} stdDeviation={3} floodColor="#000" floodOpacity={0.6} />
			</filter>
			<filter id="torn" x="-5%" y="-5%" width="110%" height="110%">
				<feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves={3} seed={9} />
				<feDisplacementMap in="SourceGraphic" scale={14} />
			</filter>
			<filter id="grain" x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves={3} seed={2} />
				<feColorMatrix type="saturate" values="0" />
			</filter>
		</>
	),
	background: () => (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
			<rect width={W} height={H} fill="#1E2638" />
			{/* layered paper wall panels */}
			<rect x={-20} y={FLOOR_Y - 120} width={W + 40} height={130} fill="#232D42" filter="url(#paper)" />
			<circle cx={1640} cy={250} r={70} fill="#2A3550" filter="url(#paper)" />
			<rect x={-20} y={FLOOR_Y - 6} width={W + 40} height={H - FLOOR_Y + 20} fill="#5A4632" filter="url(#torn)" />
			<rect x={-20} y={FLOOR_Y + 60} width={W + 40} height={H} fill="#4A3828" filter="url(#torn)" />
		</svg>
	),
	floor: () => null,
	lamp: (on) => (
		<>
			<path d={cone(280)} fill="#FFE08A" opacity={0.3 * on} filter="url(#torn)" />
			{lampShape({fill: '#F2D388', stroke: '#C9A75A', sw: 2, pole: '#7A5B42', bulb: '#FFF7D6', on, filter: 'url(#paper)'})}
		</>
	),
	lights: (s) => (
		<>
			<Glow x={LAMP_X + 2} y={BULB_Y} r={500} color="#FFD27A" o={0.35 * s.lampOn} />
			<Glow x={SHADOW_X} y={FLOOR_Y - 260} r={300} color={C.accent} o={0.12 * s.shadow.rise} />
		</>
	),
	heroSkin: {outline: {color: '#F4EAD5', width: 12}, filter: 'url(#paper)'},
	shadowSkin: {shadowBlur: false, filter: 'url(#paper)'},
	overlay: () => (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.35}}>
			<rect width={W} height={H} filter="url(#grain)" />
		</svg>
	),
	text: {
		narrator: {color: '#F4EAD5', fontWeight: 700, textShadow: '3px 4px 0 rgba(0,0,0,0.6)'},
		day: {color: '#F4EAD5', textShadow: '3px 4px 0 rgba(0,0,0,0.6)'},
		rep: {color: '#F4EAD5', WebkitTextStroke: '0', textShadow: '5px 7px 0 rgba(0,0,0,0.6)'},
		shadow: {textShadow: '3px 4px 0 rgba(0,0,0,0.7)'},
	},
	speedColor: '#F4EAD5',
	speedFilter: 'url(#paper)',
	flashColor: '#F4EAD5',
};

// ---------------------------------------------------------------- 3. CHALKBOARD
const BOARD = '#1F2B26';
const chalkFilter = (id: string, seed: number, freq: number, disp: number) => (
	<filter id={id} x="-5%" y="-5%" width="110%" height="110%">
		<feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={1} seed={seed} result="n" />
		<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -1.1" result="m" />
		<feComposite in="SourceGraphic" in2="m" operator="in" result="g" />
		<feTurbulence type="fractalNoise" baseFrequency={0.04} numOctaves={2} seed={seed + 7} result="w" />
		<feDisplacementMap in="g" in2="w" scale={disp} />
	</filter>
);

export const chalk: Look = {
	defs: (f) => (
		<>
			{chalkFilter('chalk', Math.floor(f / 3), 0.9, 6)}
			{chalkFilter('chalkText', Math.floor(f / 3), 1.4, 3)}
		</>
	),
	background: () => (
		<AbsoluteFill
			style={{
				background: [
					'radial-gradient(ellipse 500px 200px at 300px 300px, rgba(255,255,255,0.045), transparent)',
					'radial-gradient(ellipse 700px 160px at 1400px 700px, rgba(255,255,255,0.035), transparent)',
					'radial-gradient(ellipse 400px 260px at 1500px 250px, rgba(255,255,255,0.03), transparent)',
					BOARD,
				].join(','),
			}}
		/>
	),
	floor: () => <line x1={20} y1={FLOOR_Y} x2={W - 20} y2={FLOOR_Y + 4} stroke="#EDEDE6" strokeWidth={5} filter="url(#chalk)" />,
	lamp: (on) => (
		<g filter="url(#chalk)">
			{/* hatched chalk light rays */}
			<g opacity={0.7 * on} stroke="#F6E27A" strokeWidth={3}>
				{Array.from({length: 15}, (_, i) => {
					const t = i / 14;
					return <line key={i} x1={LAMP_X - 55 + t * 115} y1={SHADE_BOT + 10} x2={LAMP_X - 270 + t * 540} y2={FLOOR_Y - 8} />;
				})}
			</g>
			{lampShape({fill: 'none', stroke: '#EDEDE6', sw: 5, pole: '#EDEDE6', bulb: '#F6E27A', on})}
		</g>
	),
	lights: (s) => <Glow x={LAMP_X + 2} y={BULB_Y + 120} r={480} color="#F6E27A" o={0.12 * s.lampOn} />,
	heroSkin: {filter: 'url(#chalk)', face: BOARD},
	shadowSkin: {shadowBlur: false, shadowBody: '#0F1512', filter: 'url(#chalk)'},
	hudFilter: 'url(#chalkText)',
	text: {
		narrator: {color: '#F4F1E8', fontWeight: 700, fontSize: 42},
		day: {color: '#F4F1E8', opacity: 1},
		rep: {color: '#F6E27A', WebkitTextStroke: '0', fontSize: 110},
		shadow: {textShadow: 'none', fontSize: 52},
	},
	speedColor: '#F4F1E8',
	speedFilter: 'url(#chalk)',
	flashColor: '#E8EDE6',
};

// ---------------------------------------------------------------- 4. NEON
const NIGHT = '#0A0414';
export const neon: Look = {
	defs: () => (
		<>
			<filter id="neon" x="-40%" y="-40%" width="180%" height="180%">
				<feGaussianBlur in="SourceGraphic" stdDeviation={5} result="b1" />
				<feGaussianBlur in="SourceGraphic" stdDeviation={16} result="b2" />
				<feMerge>
					<feMergeNode in="b2" />
					<feMergeNode in="b1" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
			<filter id="reflectBlur" x="-10%" y="-10%" width="120%" height="120%">
				<feGaussianBlur stdDeviation={5} />
			</filter>
		</>
	),
	background: () => (
		<AbsoluteFill style={{background: `linear-gradient(${NIGHT} 0%, #12061F ${(FLOOR_Y / H) * 100}%, #07030D ${(FLOOR_Y / H) * 100}%, #07030D 100%)`}} />
	),
	floor: () => <line x1={0} y1={FLOOR_Y} x2={W} y2={FLOOR_Y} stroke="#FF3FD0" strokeWidth={3} filter="url(#neon)" />,
	lamp: (on) => (
		<g filter="url(#neon)">{lampShape({fill: 'none', stroke: '#FFE6B0', sw: 4, pole: '#FFE6B0', bulb: '#FFFFFF', on})}</g>
	),
	lights: (s) => (
		<>
			<LightCone x={LAMP_X + 2} topY={SHADE_BOT} spread={260} o={0.8 * s.lampOn} color="#FFB547" />
			<Glow x={LAMP_X + 2} y={BULB_Y} r={520} color="#FF8A3D" o={0.35 * s.lampOn} />
			<Glow x={SHADOW_X} y={FLOOR_Y - 260} r={380} color={C.accent} o={0.2 * s.shadow.rise} />
		</>
	),
	heroSkin: {body: '#FFB547', hollow: {color: NIGHT, inset: 8}, face: '#FFB547', filter: 'url(#neon)'},
	shadowSkin: {shadowBlur: false, shadowBody: NIGHT, filter: 'url(#neon)'},
	reflection: true,
	overlay: () => (
		<AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 2px, transparent 2px, transparent 5px)'}} />
	),
	text: {
		narrator: {color: '#FFF3DD', fontWeight: 700, textShadow: '0 0 8px #FFB547, 0 0 22px #FF6A00'},
		day: {color: '#FF7BE5', opacity: 1, textShadow: '0 0 8px #FF3FD0, 0 0 20px #FF3FD0'},
		rep: {color: '#FFFFFF', WebkitTextStroke: '0', textShadow: '0 0 10px #FF3FD0, 0 0 30px #FF3FD0, 0 0 60px #FF3FD0'},
		shadow: {textShadow: `0 0 10px ${C.accent}, 0 0 30px ${C.accent}`},
	},
	speedColor: '#FF3FD0',
	speedFilter: 'url(#neon)',
	flashColor: '#FFD6F5',
};

// ---------------------------------------------------------------- 5. INK BRUSH (sumi-e)
const INK = '#141414';
const VERMILION = '#B3121F';
export const ink: Look = {
	defs: (f) => (
		<>
			<filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
				<feTurbulence type="fractalNoise" baseFrequency={0.045} numOctaves={3} seed={Math.floor(f / 4)} result="t" />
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
		</>
	),
	background: () => (
		<AbsoluteFill
			style={{background: `radial-gradient(ellipse 1300px 800px at ${LAMP_X + 200}px 520px, #C9BC9E 0%, #A89A7C 55%, #7D705A 100%)`}}
		/>
	),
	floor: () => (
		<path
			d={`M30,${FLOOR_Y - 1} Q${W * 0.3},${FLOOR_Y - 6} ${W * 0.55},${FLOOR_Y - 3} T${W - 30},${FLOOR_Y - 1} L${W - 60},${FLOOR_Y + 5} Q${W * 0.5},${FLOOR_Y + 12} 60,${FLOOR_Y + 4} Z`}
			fill={INK}
			filter="url(#ink)"
		/>
	),
	lamp: (on) => lampShape({fill: '#3A3631', stroke: INK, sw: 6, pole: INK, bulb: '#FFF4D6', on, filter: 'url(#ink)'}),
	lights: (s) => (
		<>
			<Glow x={LAMP_X + 2} y={BULB_Y + 140} r={560} color="#FFF4DA" o={0.75 * s.lampOn} />
			<LightCone x={LAMP_X + 2} topY={SHADE_BOT} spread={280} o={0.9 * s.lampOn} color="#FFF7E6" />
		</>
	),
	heroSkin: {body: '#E8A13F', outline: {color: INK, width: 18}, face: INK, filter: 'url(#ink)'},
	shadowSkin: {shadowBlur: false, shadowBody: '#0B0B0B', accent: VERMILION, accentWidth: 12, eye: '#F3E9D2', filter: 'url(#ink)'},
	lightsBehind: true,
	overlay: () => (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.25}}>
			<rect width={W} height={H} filter="url(#fibers)" />
		</svg>
	),
	text: {
		narrator: {color: INK, fontWeight: 700, fontSize: 40},
		day: {color: INK, opacity: 1},
		rep: {color: VERMILION, WebkitTextStroke: '0', fontSize: 110},
		shadow: {color: VERMILION, textShadow: 'none', fontSize: 52},
	},
	speedColor: INK,
	speedFilter: 'url(#ink)',
	flashColor: '#FFF8E8',
};
