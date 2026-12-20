// Props for AGAIN, in the channel's ink style. All drawn inside an <svg>.
import React from 'react';
import {HERO, INK, LIGHT2, PAPER, WASH} from '../shared/ink';
import {FLOOR_Y} from '../shared/theme';

// ---- Wide-shot layout
export const HERO_HOME = 600; // hero at the stove
export const HERO_TABLE = 980; // hero waiting at the table
export const MASTER_X = 1390;
export const SHADOW_X = 360;
export const LANTERN = {x: 1010, y: 290};
export const STOVE = {x0: 755, x1: 905, top: 612};
export const TABLE = {x0: 1060, x1: 1290, top: 648};
export const PLATE_X = 1175;

const outline = {stroke: INK, strokeWidth: 6, strokeLinejoin: 'round' as const};

// Hanging paper lantern. on = 0..1
export const Lantern: React.FC<{on: number; sway: number}> = ({on, sway}) => {
	const {x, y} = LANTERN;
	return (
		<g filter="url(#ink)" transform={`rotate(${sway} ${x} 56)`}>
			<line x1={x} y1={56} x2={x} y2={y - 58} stroke={INK} strokeWidth={4} />
			<rect x={x - 26} y={y - 64} width={52} height={12} fill={INK} />
			<ellipse cx={x} cy={y} rx={58} ry={56} fill={on > 0.05 ? LIGHT2 : PAPER.mid} opacity={0.55 + 0.45 * on} {...outline} />
			{[-26, 0, 26].map((d) => (
				<path key={d} d={`M${x - 56},${y + d} Q${x},${y + d + 8} ${x + 56},${y + d}`} fill="none" stroke={INK} strokeWidth={2.5} opacity={0.6} />
			))}
			<rect x={x - 26} y={y + 52} width={52} height={12} fill={INK} />
		</g>
	);
};

// Charcoal stove on a low stand, fire visible in its mouth.
export const Stove: React.FC<{frame: number; fire: number}> = ({frame, fire}) => {
	const {x0, x1, top} = STOVE;
	const flick = 0.75 + 0.25 * Math.sin(frame / 3) * Math.sin(frame / 7.3);
	return (
		<g filter="url(#ink)">
			<path d={`M${x0},${top} L${x1},${top} L${x1 - 10},${FLOOR_Y} L${x0 + 10},${FLOOR_Y} Z`} fill={WASH} {...outline} />
			<rect x={x0 - 8} y={top - 8} width={x1 - x0 + 16} height={12} fill={INK} />
			<path d={`M${x0 + 38},${FLOOR_Y - 40} L${x0 + 38},${top + 90} Q${(x0 + x1) / 2},${top + 60} ${x1 - 38},${top + 90} L${x1 - 38},${FLOOR_Y - 40} Z`} fill={INK} />
			{/* embers */}
			<ellipse cx={(x0 + x1) / 2} cy={FLOOR_Y - 58} rx={44} ry={14 + 3 * flick} fill={HERO} opacity={(0.6 + 0.4 * flick) * fire} />
			<ellipse cx={(x0 + x1) / 2} cy={FLOOR_Y - 62} rx={20} ry={7} fill={LIGHT2} opacity={0.8 * flick * fire} />
		</g>
	);
};

// Square egg pan, side view. lift moves it up (negative), egg = 0 none .. 1 full roll.
export const SidePan: React.FC<{lift: number; tilt: number; egg: number; eggY: number; eggRot: number; burnt?: boolean}> = ({lift, tilt, egg, eggY, eggRot, burnt}) => {
	const y = STOVE.top - 22 + lift;
	return (
		<g filter="url(#ink)" transform={`rotate(${tilt} 725 ${y + 6})`}>
			<line x1={712} y1={y + 6} x2={772} y2={y + 8} stroke={INK} strokeWidth={11} strokeLinecap="round" />
			<path d={`M768,${y} L884,${y} L876,${y + 20} L776,${y + 20} Z`} fill={INK} />
			{egg > 0 ? (
				<g transform={`translate(826 ${y - 12 + eggY}) rotate(${eggRot})`}>
					<rect x={-34} y={-12} width={68} height={24} rx={11} fill={burnt ? WASH : HERO} stroke={INK} strokeWidth={5} />
				</g>
			) : null}
		</g>
	);
};

export const Table: React.FC = () => {
	const {x0, x1, top} = TABLE;
	return (
		<g filter="url(#ink)">
			<rect x={x0} y={top} width={x1 - x0} height={20} fill={WASH} {...outline} />
			<rect x={x0 + 22} y={top + 20} width={16} height={FLOOR_Y - top - 20} fill={INK} />
			<rect x={x1 - 38} y={top + 20} width={16} height={FLOOR_Y - top - 20} fill={INK} />
		</g>
	);
};

// Plate with a slab of rolled egg, side view.
export const SidePlate: React.FC<{x: number; y: number; slices?: number; burnt?: boolean}> = ({x, y, slices = 3, burnt}) => (
	<g filter="url(#ink)">
		<ellipse cx={x} cy={y} rx={70} ry={9} fill={PAPER.lit} stroke={INK} strokeWidth={5} />
		{Array.from({length: slices}, (_, i) => (
			<rect key={i} x={x - 48 + i * 33} y={y - 26} width={30} height={22} rx={5} fill={burnt ? WASH : HERO} stroke={INK} strokeWidth={4} />
		))}
	</g>
);

// Faint wall posts so the room has a back wall but stays sparse.
export const BackWall: React.FC<{o?: number}> = ({o = 0.18}) => (
	<g filter="url(#ink)" opacity={o}>
		<rect x={170} y={56} width={22} height={FLOOR_Y - 56} fill={WASH} />
		<rect x={1720} y={56} width={22} height={FLOOR_Y - 56} fill={WASH} />
		<rect x={170} y={150} width={1572} height={10} fill={WASH} />
	</g>
);
