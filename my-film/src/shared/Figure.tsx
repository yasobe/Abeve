import React from 'react';
import {C} from './theme';

export type P = [number, number];

// All points are local: origin at the ground between the feet, y negative = up.
export type Pose = {
	hip: P;
	chest: P;
	head: P;
	handL: P;
	handR: P;
	footL: P;
	footR: P;
	browL: number; // degrees, + = angry (inner end down), - = sad/worried
	browR: number;
	browY?: number; // raise (-) or lower (+) both brows
	mouth: number; // -1 frown .. 1 smile
	lookX?: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpP = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
	hip: lerpP(a.hip, b.hip, t),
	chest: lerpP(a.chest, b.chest, t),
	head: lerpP(a.head, b.head, t),
	handL: lerpP(a.handL, b.handL, t),
	handR: lerpP(a.handR, b.handR, t),
	footL: lerpP(a.footL, b.footL, t),
	footR: lerpP(a.footR, b.footR, t),
	browL: lerp(a.browL, b.browL, t),
	browR: lerp(a.browR, b.browR, t),
	browY: lerp(a.browY ?? 0, b.browY ?? 0, t),
	mouth: lerp(a.mouth, b.mouth, t),
	lookX: lerp(a.lookX ?? 0, b.lookX ?? 0, t),
});

// Standing pose. crouch 0..1 bends the knees, arms 0 = down, 1 = up, breath 0..1.
export const standPose = (crouch = 0, arms = 0, breath = 0, tuck = 0): Pose => {
	const c = crouch * 70;
	const b = breath * 5;
	const down: [P, P] = [[-20, -72 + c * 0.6], [30, -78 + c * 0.6]];
	const up: [P, P] = [[70, -410 + c], [110, -390 + c]];
	return {
		hip: [0, -160 + c],
		chest: [4, -245 + c - b],
		head: [10, -300 + c * 1.02 - b],
		handL: lerpP(down[0], up[0], arms),
		handR: lerpP(down[1], up[1], arms),
		footL: [-24 - tuck * 6, -tuck * 55],
		footR: [26 + tuck * 10, -tuck * 45],
		browL: 0,
		browR: 0,
		mouth: 0,
	};
};

// Noodle limb: curve from a to b; bends more the closer the ends are.
const limb = (a: P, b: P, len: number, dir: number) => {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const d = Math.hypot(dx, dy) || 1;
	const h = Math.sqrt(Math.max(0, (len / 2) ** 2 - (d / 2) ** 2));
	const mx = (a[0] + b[0]) / 2 + ((-dy / d) * h * dir) * 2;
	const my = (a[1] + b[1]) / 2 + ((dx / d) * h * dir) * 2;
	return `M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`;
};

const HEAD_R = 60;

// How a figure is drawn. Lets one set of poses be rendered in many art styles.
export type Skin = {
	body?: string; // hero body colour
	face?: string; // eyes, brows, mouth
	outline?: {color: string; width: number}; // drawn underneath the body
	hollow?: {color: string; inset: number}; // drawn on top: outline-only tube look
	filter?: string; // e.g. url(#chalk), applied to the whole figure
	accent?: string; // shadow outline colour
	accentWidth?: number; // shadow outline thickness (default 6)
	shadowBody?: string; // shadow fill (default black)
	shadowBlur?: boolean; // soft glow around the shadow (default true)
	eye?: string; // shadow slit eye colour
	headband?: string; // headband colour (default C.headband)
};

type Props = {
	pose: Pose;
	x: number;
	y: number;
	scale?: number;
	sx?: number; // squash/stretch
	sy?: number;
	rot?: number;
	flip?: boolean;
	variant?: 'hero' | 'shadow';
	headband?: boolean;
	topknot?: boolean; // small hair knot on top of the head (e.g. an old master)
	opacity?: number;
	glow?: number; // shadow outline glow strength 0..1
	frame?: number;
	skin?: Skin;
};

export const Figure: React.FC<Props> = ({
	pose,
	x,
	y,
	scale = 1,
	sx = 1,
	sy = 1,
	rot = 0,
	flip = false,
	variant = 'hero',
	headband = false,
	topknot = false,
	opacity = 1,
	glow = 1,
	frame = 0,
	skin = {},
}) => {
	const shadow = variant === 'shadow';
	const fill = skin.body ?? C.hero;
	const accent = skin.accent ?? C.accent;
	const face = skin.face ?? C.face;
	const p = pose;
	const id = React.useId().replace(/:/g, '');

	const body = (stroke: string, extra: number, withHead = true) => (
		<g stroke={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none">
			<path d={limb(p.chest, p.handL, 185, 1)} strokeWidth={13 + extra} />
			<path d={limb(p.hip, p.footL, 168, -1)} strokeWidth={14 + extra} />
			<line x1={p.hip[0]} y1={p.hip[1]} x2={p.chest[0]} y2={p.chest[1]} strokeWidth={46 + extra} />
			<path d={limb(p.hip, p.footR, 168, -1)} strokeWidth={14 + extra} />
			<path d={limb(p.chest, p.handR, 185, 1)} strokeWidth={13 + extra} />
			{withHead ? <circle cx={p.head[0]} cy={p.head[1]} r={HEAD_R + extra / 2} fill={stroke} stroke="none" /> : null}
		</g>
	);

	const [hx, hy] = p.head;
	const lx = p.lookX ?? 0;
	const eyeL: P = [hx + 12 + lx, hy - 4];
	const eyeR: P = [hx + 38 + lx, hy - 4];
	const by = (p.browY ?? 0) - 22;

	return (
		<g
			transform={`translate(${x},${y}) rotate(${rot}) scale(${(flip ? -1 : 1) * scale * sx},${scale * sy})`}
			opacity={opacity}
			filter={skin.filter}
		>
			{shadow ? (
				<>
					<defs>
						<filter id={`g${id}`} x="-50%" y="-50%" width="200%" height="200%">
							<feGaussianBlur stdDeviation={10} />
						</filter>
					</defs>
					{skin.shadowBlur === false ? null : <g filter={`url(#g${id})`} opacity={0.9 * glow}>{body(accent, 14)}</g>}
					{body(accent, skin.accentWidth ?? 6)}
					{body(skin.shadowBody ?? '#000', 0)}
					{/* slit eyes */}
					{[eyeL, eyeR].map((e, i) => (
						<g key={i}>
							<ellipse cx={e[0]} cy={e[1]} rx={13} ry={3.2} fill={accent} transform={`rotate(${i === 0 ? 14 : -14} ${e[0]} ${e[1]})`} filter={`url(#g${id})`} />
							<ellipse cx={e[0]} cy={e[1]} rx={12} ry={2.4} fill={skin.eye ?? '#E8FBFF'} transform={`rotate(${i === 0 ? 14 : -14} ${e[0]} ${e[1]})`} />
						</g>
					))}
				</>
			) : (
				<>
					{topknot ? (
						<g fill={skin.outline?.color ?? face}>
							<ellipse cx={hx - 8} cy={hy - HEAD_R - 8} rx={22} ry={14} />
							<rect x={hx - 30} y={hy - HEAD_R - 6} width={40} height={10} rx={4} />
						</g>
					) : null}
					{skin.outline ? body(skin.outline.color, skin.outline.width) : null}
					{body(fill, 0)}
					{skin.hollow ? body(skin.hollow.color, -skin.hollow.inset) : null}
					{headband ? (
						<g fill="none" stroke={skin.headband ?? C.headband} strokeLinecap="round">
							<path d={`M${hx - 58},${hy - 24} Q${hx},${hy - 38} ${hx + 58},${hy - 24}`} strokeWidth={13} />
							<path
								d={`M${hx - 56},${hy - 26} q-30,${8 + Math.sin(frame / 4) * 8} -62,${4 + Math.sin(frame / 4 + 1) * 12}`}
								strokeWidth={8}
							/>
							<path
								d={`M${hx - 56},${hy - 22} q-26,${18 + Math.sin(frame / 4 + 2) * 8} -50,${22 + Math.sin(frame / 4 + 3) * 10}`}
								strokeWidth={7}
							/>
						</g>
					) : null}
					<g fill={face} stroke={face} strokeLinecap="round">
						<circle cx={eyeL[0]} cy={eyeL[1]} r={6} stroke="none" />
						<circle cx={eyeR[0]} cy={eyeR[1]} r={6} stroke="none" />
						<line
							x1={eyeL[0] - 11} y1={eyeL[1] + by} x2={eyeL[0] + 11} y2={eyeL[1] + by}
							strokeWidth={6}
							transform={`rotate(${p.browL} ${eyeL[0]} ${eyeL[1] + by})`}
						/>
						<line
							x1={eyeR[0] - 11} y1={eyeR[1] + by} x2={eyeR[0] + 11} y2={eyeR[1] + by}
							strokeWidth={6}
							transform={`rotate(${-p.browR} ${eyeR[0]} ${eyeR[1] + by})`}
						/>
						<path
							d={`M${hx + 14 + lx},${hy + 26} Q${hx + 26 + lx},${hy + 26 + p.mouth * 12} ${hx + 40 + lx},${hy + 26}`}
							fill="none"
							strokeWidth={5}
						/>
					</g>
				</>
			)}
		</g>
	);
};
