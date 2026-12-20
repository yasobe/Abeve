// The four kinds of shot in AGAIN. Each gets r = frames since the shot started.
import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {Figure, mixPose, Pose, standPose} from '../shared/Figure';
import {ShadowLine} from '../shared/Hud';
import {HERO, heroSkin, INK, InkFloor, LIGHT, LIGHT2, LightPool, otherSkin, PAPER, Paper, shadowSkin, textStyle, WASH} from '../shared/ink';
import {BAR, FLOOR_Y, H, W} from '../shared/theme';
import {BackWall, HERO_HOME, HERO_TABLE, Lantern, LANTERN, MASTER_X, PLATE_X, SHADOW_X, SidePan, SidePlate, Stove, Table, TABLE} from './kitchen';
import {FaceMood, PanKind, PlateKind, Shot, TextLine} from './story';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ip = (x: number, a: number[], b: number[], easing?: (t: number) => number) => interpolate(x, a, b, {...cl, easing});
const ease = Easing.inOut(Easing.cubic);
const breath = (f: number, k = 12) => (Math.sin(f / k) + 1) / 2;

// Eyebrows and mouth carry the emotion. sad 0..1, angry 0..1, joy 0..1, surprise 0..1
const emote = (p: Pose, o: {sad?: number; angry?: number; joy?: number; surprise?: number}) => {
	const {sad = 0, angry = 0, joy = 0, surprise = 0} = o;
	const b = 4 - 22 * sad + 18 * angry - 8 * joy - 4 * surprise;
	p.browL = b;
	p.browR = b;
	p.browY = -8 * sad + 5 * angry - 4 * joy - 14 * surprise;
	p.mouth = 0.2 - 0.9 * sad - 0.3 * angry + 1.0 * joy;
	return p;
};

const slump = (p: Pose, k: number) => {
	// tired: shoulders and head sink forward
	p.chest = [p.chest[0] + 10 * k, p.chest[1] + 14 * k];
	p.head = [p.head[0] + 18 * k, p.head[1] + 24 * k];
	return p;
};

const walkFeet = (p: Pose, ph: number, stride = 34) => {
	p.footL = [-24 + stride * Math.sin(ph), -Math.max(0, Math.cos(ph)) * 22];
	p.footR = [26 - stride * Math.sin(ph), -Math.max(0, -Math.cos(ph)) * 22];
	const bob = Math.abs(Math.sin(ph)) * 6;
	p.hip = [p.hip[0], p.hip[1] - bob];
	p.chest = [p.chest[0], p.chest[1] - bob];
	p.head = [p.head[0], p.head[1] - bob];
	return p;
};

const sitPose = (): Pose => ({
	hip: [0, -50],
	chest: [22, -128],
	head: [56, -168],
	handL: [95, -78],
	handR: [112, -74],
	footL: [112, 0],
	footR: [150, 0],
	browL: 0,
	browR: 0,
	mouth: 0,
});

// ----------------------------------------------------------------- master poses (local, facing +x)
const masterFold = (f: number): Pose => {
	const p = standPose(0, 0, breath(f, 16));
	p.handL = [62, -252];
	p.handR = [56, -236];
	p.browL = 8;
	p.browR = 8;
	p.browY = 2;
	p.mouth = -0.1;
	return p;
};

// ================================================================= WIDE
type WideShot = Extract<Shot, {kind: 'wide'}>;

export const Wide: React.FC<{s: WideShot; r: number; f: number; headband: boolean; lines: TextLine[]}> = ({s, r, f, headband, lines}) => {
	const d = s.dur;
	const tired = s.tired;
	const confident = headband ? 1 : 0;

	// ---- light
	let lantern = 1 - 0.3 * s.night;
	if (s.action === 'intro') {
		const fl = [0, 1, 0.2, 1, 0.5][Math.min(4, Math.max(0, r - 13))] ?? 1;
		lantern = r < 14 ? 0 : r < 18 ? fl : 1;
	}
	const fire = 1;

	// ---- hero
	let hx = HERO_HOME;
	let hp: Pose = standPose(0, 0, breath(f));
	let hsx = 1;
	let hsy = 1;
	let carry = false;
	// ---- pan & plate
	let panLift = 0;
	let panTilt = 0;
	let eggY = 0;
	let eggRot = 0;
	let egg = 1;
	let plateX: number | null = PLATE_X;
	let slices = 3;
	// ---- master
	let mx = MASTER_X;
	let mp = masterFold(f);
	let mFlip = true;
	let mOpacity = s.master ? 1 : 0;
	// ---- shadow
	// story value → on-screen size: while he doubts, the shadow is always taller than him;
	// once he wears the headband it is allowed to shrink below his size.
	let shScale = s.shadow <= 0 ? 0 : headband ? s.shadow : 0.9 + 0.5 * s.shadow;
	let shX = SHADOW_X;
	let shOpacity = s.shadow > 0 ? 1 : 0;
	// ---- camera
	let push = 1;
	let origin = '960px 600px';

	const cookPose = (lift: number) => {
		const p = standPose(0.08 + 0.12 * tired, 0, breath(f));
		p.handR = [125, -225 + lift];
		p.handL = [104, -212 + lift * 0.7];
		p.chest = [p.chest[0] + 8, p.chest[1]];
		p.head = [p.head[0] + 12, p.head[1]];
		p.lookX = 6;
		slump(p, tired * 0.8);
		return emote(p, {sad: tired * 0.9, angry: confident * 0.8});
	};

	const tossAt = (rr: number) => {
		// one toss every 30 frames, starting at frame 6
		const u = (((rr - 6) % 30) + 30) % 30;
		const energy = (1 - 0.6 * tired) * (1 + 0.35 * confident);
		const lift = -38 * energy * Math.sin(Math.PI * ip(u, [0, 10], [0, 1]));
		const v = ip(u, [3, 19], [0, 1]);
		return {
			lift,
			eggY: -120 * energy * Math.sin(Math.PI * v),
			eggRot: 180 * v,
			squash: ip(u, [0, 4, 10, 16], [0, 1, -0.6, 0]),
		};
	};

	const judgePose = (sadK: number) => {
		const p = standPose(0.05 * tired, 0, breath(f));
		p.handL = [-14, -76];
		p.handR = [36, -80];
		p.lookX = 6;
		slump(p, tired * 0.6);
		return emote(p, {sad: Math.max(tired * 0.7, sadK), angry: confident * 0.6 * (1 - sadK)});
	};

	// master tastes then shakes his head. k from 0..1 over the shot.
	const masterJudge = (k: number, shakeAmp: number) => {
		const p = masterFold(f);
		const lean = ip(k, [0, 0.25, 0.45, 0.6], [0, 1, 1, 0]);
		p.chest = [p.chest[0] + 26 * lean, p.chest[1] + 6 * lean];
		p.head = [p.head[0] + 40 * lean, p.head[1] + 10 * lean];
		p.lookX = 4 + 4 * lean;
		const sh = ip(k, [0.5, 0.58, 0.95, 1], [0, 1, 1, 0]) * shakeAmp;
		p.head = [p.head[0] + sh * 12 * Math.sin(k * d * 0.55), p.head[1]];
		p.lookX = (p.lookX ?? 0) + sh * 4 * Math.sin(k * d * 0.55);
		return p;
	};

	switch (s.action) {
		case 'intro': {
			// hero bows to the master, master points at the stove
			const bow = ip(r, [60, 80, 105, 125], [0, 1, 1, 0], ease);
			hp = standPose(0, 0, breath(f));
			hp.chest = [hp.chest[0] + 34 * bow, hp.chest[1] + 22 * bow];
			hp.head = [hp.head[0] + 80 * bow, hp.head[1] + 56 * bow];
			hp.handL = [-6 + 20 * bow, -80 + 10 * bow];
			hp.handR = [34 + 20 * bow, -84 + 10 * bow];
			emote(hp, {surprise: ip(r, [140, 160], [0, 0.6]), sad: 0});
			hp.lookX = ip(r, [150, 175], [6, 2]);
			const point = ip(r, [150, 175, 240, 262], [0, 1, 1, 0], ease);
			mp = masterFold(f);
			mp.handR = [56 + 130 * point, -236 - 70 * point];
			mp.lookX = 6;
			plateX = null;
			egg = 0;
			break;
		}
		case 'cook': {
			const t = tossAt(r);
			hp = cookPose(t.lift);
			panLift = t.lift;
			panTilt = t.lift * 0.08;
			eggY = t.eggY;
			eggRot = t.eggRot;
			hsy = 1 - 0.04 * t.squash;
			hsx = 1 + 0.04 * t.squash;
			plateX = null;
			if (s.master) mp = masterJudge(0.15, 0);
			break;
		}
		case 'judge': {
			hx = HERO_TABLE;
			const h = s.hesitate ?? 0;
			mp = masterJudge(ip(r, [0, d], [0.3, 1]), 1 - 0.75 * h);
			hp = judgePose(ip(r, [d * 0.55, d * 0.8], [0, 0.8 - 0.5 * h]));
			egg = 0;
			slices = 2;
			break;
		}
		case 'serve': {
			// walk the plate from the stove to the table, set it down, wait
			const walkT = ip(r, [8, 70], [0, 1], ease);
			hx = HERO_HOME + (HERO_TABLE - HERO_HOME) * walkT;
			const walking = r > 8 && r < 70;
			const place = ip(r, [72, 90, 100, 115], [0, 1, 1, 0], ease);
			hp = standPose(0.15 * place, 0, breath(f));
			if (walking) walkFeet(hp, (r - 8) * 0.32, 30);
			const carryH: [number, number] = [118, -238];
			const tableH: [number, number] = [PLATE_X - HERO_TABLE - 8, TABLE.top - FLOOR_Y - 20];
			const downH: [number, number] = [36, -80];
			const k = r < 90 ? place : 1;
			const handR: [number, number] =
				r < 100 ? [carryH[0] + (tableH[0] - carryH[0]) * k, carryH[1] + (tableH[1] - carryH[1]) * k] : [tableH[0] + (downH[0] - tableH[0]) * (1 - place), tableH[1] + (downH[1] - tableH[1]) * (1 - place)];
			hp.handR = handR;
			hp.handL = [handR[0] - 30, handR[1] + 8];
			if (r >= 100) hp.handL = [-14 + (handR[0] - 30 + 14) * place, -76 + (handR[1] + 8 + 76) * place];
			hp.lookX = 6;
			emote(hp, {sad: tired * 0.5, angry: confident * 0.4, surprise: ip(r, [110, 130], [0, 0.5])});
			carry = r < 90;
			plateX = carry ? null : PLATE_X;
			egg = 0;
			mp = masterFold(f);
			mp.lookX = ip(r, [60, 100], [4, 8]);
			mp.head = [mp.head[0] + ip(r, [100, 140], [0, 14]), mp.head[1] + ip(r, [100, 140], [0, 8])];
			break;
		}
		case 'nod': {
			hx = HERO_TABLE;
			const nodK = ip(r, [40, 52, 64, 76, 88], [0, 1, 0.2, 1, 0], ease);
			mp = masterFold(f);
			mp.head = [mp.head[0] + 6, mp.head[1] + 18 * nodK];
			mp.lookX = 7;
			mp.browL = ip(r, [44, 70], [8, -2]);
			mp.browR = mp.browL;
			mp.mouth = ip(r, [60, 90], [-0.1, 0.35]);
			const surprise = ip(r, [44, 54], [0, 1]);
			const joy = ip(r, [70, 110], [0, 1]);
			hp = standPose(0, 0, breath(f));
			hp.handL = [-14, -76];
			hp.handR = [36, -80];
			hp.lookX = 6;
			emote(hp, {sad: ip(r, [0, 44], [0.4, 0.4]) * (1 - surprise), surprise: surprise * (1 - joy * 0.6), joy});
			const hop = ip(r, [46, 52, 60, 66], [0, 1, 1, 0]);
			hsy = 1 + 0.06 * hop;
			hsx = 1 - 0.04 * hop;
			egg = 0;
			slices = 2;
			push = ip(r, [0, d], [1, 1.06], ease);
			origin = '1180px 560px';
			break;
		}
		case 'lowpoint': {
			hx = HERO_TABLE;
			// master leaves
			const turn = r > 14;
			mFlip = !turn;
			mx = MASTER_X + ip(r, [16, 120], [0, 700]);
			mp = masterFold(f);
			if (turn && r < 120) walkFeet(mp, (r - 16) * 0.3);
			mOpacity = ip(r, [80, 120], [1, 0]);
			// hero sinks to the floor, later looks at the plate and stands up
			const sit = ip(r, [50, 130], [0, 1], ease) * (1 - ip(r, [385, 455], [0, 1], ease));
			const stand = judgePose(1);
			hp = mixPose(stand, sitPose(), sit);
			const lookUp = ip(r, [330, 370], [0, 1], ease);
			hp.head = [hp.head[0] - 10 * lookUp * sit, hp.head[1] - 22 * lookUp * sit];
			hp.lookX = 6;
			emote(hp, {sad: 1 - 0.5 * lookUp, angry: 0.7 * ip(r, [380, 450], [0, 1])});
			plateX = PLATE_X - 70;
			slices = 3;
			egg = 0;
			// the shadow grows over him, then shrinks back as he stands
			shScale = ip(r, [90, 220, 390, 460], [1.65, 1.8, 1.8, 1.25], ease);
			shX = ip(r, [90, 220, 390, 460], [SHADOW_X, 620, 620, SHADOW_X + 60], ease);
			push = ip(r, [60, 360, 460], [1, 1.12, 1.04], ease);
			origin = '980px 640px';
			break;
		}
		case 'tie': {
			hx = HERO_TABLE;
			const up = ip(r, [10, 34, 66, 90], [0, 1, 1, 0], ease);
			hp = standPose(0, 0, breath(f));
			hp.handL = [-14 + (-40 + 14) * up, -76 + (-300 + 76) * up];
			hp.handR = [36 + (70 - 36) * up, -80 + (-310 + 80) * up];
			const tug = ip(r, [48, 52, 58], [0, 1, 0]);
			hp.handL = [hp.handL[0] - 30 * tug, hp.handL[1]];
			hp.lookX = 6;
			emote(hp, {angry: ip(r, [20, 52], [0.3, 1]), sad: ip(r, [0, 30], [0.4, 0])});
			hsy = 1 + 0.05 * tug;
			hsx = 1 - 0.04 * tug;
			plateX = PLATE_X - 70;
			egg = 0;
			mOpacity = 0;
			shScale = ip(r, [50, 80], [1.05, 0.6], Easing.out(Easing.back(1.6)));
			shOpacity = ip(r, [50, 100], [1, 0.55]);
			break;
		}
	}
	const showHeadband = headband || (s.action === 'tie' && r >= 52);

	const hero = (
		<Figure pose={hp} x={hx} y={FLOOR_Y} sx={hsx} sy={hsy} frame={f} skin={heroSkin} headband={showHeadband} />
	);

	return (
		<AbsoluteFill>
			<AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: origin}}>
				<Paper x={LANTERN.x} y={LANTERN.y + 120} dim={0.35 * s.night} />
				<LightPool x={LANTERN.x} y={LANTERN.y + 150} r={640} o={0.6 * lantern} />
				<LightPool x={830} y={FLOOR_Y - 70} r={240} o={0.45 * fire} />
				<LightPool x={830} y={FLOOR_Y - 70} r={150} o={0.25 * fire} color={HERO} />
				<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
					<BackWall />
					<Lantern on={lantern} sway={Math.sin(f / 40) * 1.2} />
					<InkFloor />
					<Stove frame={f} fire={fire} />
					<SidePan lift={hx === HERO_HOME ? panLift : 0} tilt={hx === HERO_HOME ? panTilt : 0} egg={egg} eggY={eggY} eggRot={eggRot} />
					<Table />
					{plateX !== null ? <SidePlate x={plateX} y={TABLE.top - 6} slices={slices} /> : null}
					{shOpacity > 0 && shScale > 0 ? (
						<Figure
							variant="shadow"
							pose={(() => {
								const p = standPose(0, 0, breath(f, 9));
								p.lookX = 5;
								return p;
							})()}
							x={shX}
							y={FLOOR_Y}
							scale={shScale}
							sy={1.15}
							opacity={shOpacity}
							skin={shadowSkin}
						/>
					) : null}
					{mOpacity > 0 ? <Figure pose={mp} x={mx} y={FLOOR_Y} flip={mFlip} scale={1.06} skin={otherSkin} topknot opacity={mOpacity} /> : null}
					{hero}
					{carry ? <SidePlate x={hx + 128} y={FLOOR_Y - 232} slices={3} /> : null}
				</svg>
			</AbsoluteFill>
			{lines.map((l) => {
				// beside the shadow's head, on the side facing the hero
				const headY = FLOOR_Y - 1.15 * 300 * shScale;
				const top = Math.max(BAR + 40, headY - 130);
				return <ShadowLine key={l.from} text={l.text} from={l.from} to={l.to} x={shX + 70 * shScale + 30} y={top} style={textStyle.shadow} />;
			})}
		</AbsoluteFill>
	);
};

// ================================================================= PAN close-up
const PAN = {top: 380, bot: 820, tl: 620, tr: 1300, bl: 540, br: 1380};

const Capsule: React.FC<{x: number; y: number; w: number; h: number; burnt?: boolean; glint?: number}> = ({x, y, w, h, burnt, glint = 0}) => (
	<g>
		<rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={Math.min(w, h) / 2} fill={burnt ? WASH : HERO} stroke={INK} strokeWidth={10} />
		{[0.25, 0.5, 0.75].map((k) => (
			<line key={k} x1={x - w / 2 + w * k} y1={y - h / 2 + 18} x2={x - w / 2 + w * k} y2={y + h / 2 - 18} stroke={INK} strokeWidth={3} opacity={burnt ? 0.8 : 0.35} />
		))}
		{burnt
			? [[-0.2, -0.2], [0.15, 0.1], [-0.05, 0.3]].map(([a, b], i) => <circle key={i} cx={x + a * w} cy={y + b * h} r={w * 0.12} fill={INK} />)
			: null}
		{glint > 0 ? <rect x={x - w / 2 + 16} y={y - h / 2 + 30} width={14} height={h - 60} rx={7} fill={LIGHT2} opacity={0.7 * glint} /> : null}
	</g>
);

export const PanShot: React.FC<{kind: PanKind; r: number; d: number; f: number}> = ({kind, r, d, f}) => {
	const k = r / d;
	const cx = 960;
	const cy = 600;
	const flick = 0.85 + 0.15 * Math.sin(f / 3);

	// flat egg layer and the roll
	let layer: null | {x0: number; x1: number; w: number} = null;
	let roll: null | {x: number; y: number; w: number; h: number; s: number} = null;
	let stream = 0;
	let bowlTilt = 0;
	let sticks: null | [number, number] = null;
	let smoke = 0;
	let glint = 0;

	if (kind === 'pour') {
		bowlTilt = ip(k, [0, 0.2], [0, 1], ease) * (1 - ip(k, [0.85, 1], [0, 1]));
		stream = ip(k, [0.18, 0.25, 0.8, 0.88], [0, 1, 1, 0]);
		const g = ip(k, [0.22, 0.95], [0.05, 1], Easing.out(Easing.quad));
		layer = {x0: cx - 300 * g, x1: cx + 300 * g, w: g};
	} else if (kind === 'roll' || kind === 'perfect') {
		const g = ip(k, [0.05, 0.9], [0, 1], ease);
		const rx = 1240 - 520 * g;
		layer = {x0: 660, x1: rx, w: 1};
		roll = {x: rx + 20 + 60 * g, y: cy, w: 50 + 130 * g, h: 330, s: 1};
		sticks = [rx + 60 + 60 * g, cy - 150];
		if (kind === 'perfect') glint = ip(k, [0.8, 0.95], [0, 1]);
	} else if (kind === 'flip' || kind === 'burnt') {
		const v = ip(k, [0.12, 0.62], [0, 1]);
		const air = Math.sin(Math.PI * v);
		const landSq = ip(k, [0.62, 0.7, 0.85], [0, 1, 0]);
		roll = {x: cx, y: cy - 200 * air, w: 180 * (1 + 0.12 * landSq), h: 330 * (1 - 0.1 * landSq), s: 1 + 0.25 * air};
		sticks = kind === 'flip' ? [cx + 120, cy - 150 - 200 * air] : null;
		if (kind === 'burnt') {
			roll.y = cy;
			roll.s = 1;
			roll.w = 180;
			roll.h = 330;
			smoke = 1;
		}
	}

	return (
		<AbsoluteFill>
			<Paper x={cx} y={900} rx={1100} ry={700} />
			<LightPool x={cx} y={1000} r={760} o={0.6 * flick} />
			<LightPool x={cx} y={980} r={520} o={0.3 * flick} color={HERO} />
			{kind === 'perfect' ? <LightPool x={roll?.x ?? cx} y={cy} r={360} o={0.55 * glint} color={LIGHT} /> : null}
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<g filter="url(#ink)">
					{/* handle */}
					<line x1={-40} y1={640} x2={PAN.bl + 40} y2={610} stroke={INK} strokeWidth={56} strokeLinecap="round" />
					{/* pan */}
					<path d={`M${PAN.tl},${PAN.top} L${PAN.tr},${PAN.top} L${PAN.br},${PAN.bot} L${PAN.bl},${PAN.bot} Z`} fill={WASH} stroke={INK} strokeWidth={22} strokeLinejoin="round" />
					{layer ? (
						<rect
							x={layer.x0}
							y={cy - 170 * Math.max(layer.w, 0.3)}
							width={Math.max(0, layer.x1 - layer.x0)}
							height={340 * Math.max(layer.w, 0.3)}
							rx={30}
							fill={HERO}
							stroke={INK}
							strokeWidth={8}
						/>
					) : null}
					{roll ? (
						<g transform={`translate(${roll.x} ${roll.y}) scale(${roll.s}) translate(${-roll.x} ${-roll.y})`}>
							<Capsule x={roll.x} y={roll.y} w={roll.w} h={roll.h} burnt={kind === 'burnt'} glint={glint} />
						</g>
					) : null}
					{/* the hero's amber arm holding chopsticks */}
					{sticks ? (
						<g>
							<path d={`M${W + 40},${BAR - 20} Q${sticks[0] + 380},${sticks[1] - 260} ${sticks[0] + 190},${sticks[1] - 150}`} fill="none" stroke={INK} strokeWidth={70} strokeLinecap="round" />
							<path d={`M${W + 40},${BAR - 20} Q${sticks[0] + 380},${sticks[1] - 260} ${sticks[0] + 190},${sticks[1] - 150}`} fill="none" stroke={HERO} strokeWidth={46} strokeLinecap="round" />
							<line x1={sticks[0] + 190} y1={sticks[1] - 150} x2={sticks[0] - 6} y2={sticks[1] + 20} stroke={INK} strokeWidth={10} strokeLinecap="round" />
							<line x1={sticks[0] + 200} y1={sticks[1] - 140} x2={sticks[0] + 24} y2={sticks[1] + 34} stroke={INK} strokeWidth={10} strokeLinecap="round" />
							<circle cx={sticks[0] + 190} cy={sticks[1] - 150} r={34} fill={HERO} stroke={INK} strokeWidth={12} />
						</g>
					) : null}
					{/* bowl and pouring stream */}
					{kind === 'pour' ? (
						<g>
							{stream > 0 ? <line x1={cx - 40} y1={290} x2={cx - 20} y2={290 + 320 * stream} stroke={HERO} strokeWidth={26} strokeLinecap="round" /> : null}
							<g transform={`rotate(${-38 * bowlTilt} ${cx - 140} 230)`}>
								<path d={`M${cx - 300},180 Q${cx - 140},360 ${cx + 20},180 Z`} fill={WASH} stroke={INK} strokeWidth={12} strokeLinejoin="round" />
							</g>
						</g>
					) : null}
				</g>
				{smoke > 0
					? [0, 1, 2, 3].map((i) => {
							const u = ((f * 0.9 + i * 22) % 90) / 90;
							return (
								<circle
									key={i}
									cx={cx + Math.sin(u * 6 + i) * 60 + (i - 1.5) * 40}
									cy={cy - 120 - u * 420}
									r={50 + u * 90}
									fill={WASH}
									opacity={0.45 * (1 - u)}
									filter="url(#softBlur)"
								/>
							);
						})
					: null}
			</svg>
		</AbsoluteFill>
	);
};

// ================================================================= PLATE close-up
const Slice: React.FC<{x: number; y: number}> = ({x, y}) => (
	<g transform={`translate(${x} ${y})`}>
		<path d="M-66,-40 L-36,-84 L84,-84 L54,-40 Z" fill={HERO} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
		<path d="M54,-40 L84,-84 L84,6 L54,50 Z" fill={HERO} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
		<rect x={-66} y={-40} width={120} height={90} fill={HERO} stroke={INK} strokeWidth={7} />
		<path d="M-58,-14 Q-6,-26 46,-14 M-58,10 Q-6,-2 46,10 M-58,32 Q-6,22 46,32" fill="none" stroke={INK} strokeWidth={3} opacity={0.55} />
	</g>
);

export const PlateShot: React.FC<{kind: PlateKind; r: number; d: number; hesitate: number}> = ({kind, r, d, hesitate}) => {
	const k = r / d;
	let px = 960;
	let hand: [number, number] = [2200, 400];
	let lifted: null | [number, number] = null;
	let sticksDown = 0;
	let holding = true;

	if (kind === 'reject') {
		const h = hesitate;
		const pushAmt = 320 * (1 - 0.45 * h);
		const enter = ip(k, [0, 0.25], [0, 1], ease);
		const p = ip(k, [0.38 + 0.1 * h, 0.6], [0, 1], Easing.out(Easing.cubic));
		const leave = ip(k, [0.7, 1], [0, 1], ease);
		px = 960 - pushAmt * p;
		const rest: [number, number] = [px + 470, 640];
		hand = [2200 + (rest[0] - 2200) * enter + 300 * leave, 400 + (rest[1] - 400) * enter - 100 * leave];
		holding = false;
	} else {
		// chopsticks take the middle slice
		const enter = ip(r, [0, 26], [0, 1], ease);
		const grab: [number, number] = [px + 230, 430];
		const lift = ip(r, [32, 62], [0, 1], ease);
		const back = kind === 'taste-reject' ? ip(r, [92, 106], [0, 1], ease) : 0;
		const up = lift * (1 - back);
		hand = [2200 + (grab[0] - 2200) * enter, 300 + (grab[1] - 300) * enter - 520 * up];
		lifted = [px - 14, 690 - 520 * up];
		if (kind === 'taste-reject') {
			const push = d * 0.72;
			const p = ip(r, [push - 6, push + 14], [0, 1], Easing.out(Easing.cubic));
			const leave = ip(r, [push + 18, d], [0, 1], ease);
			px = 960 - 330 * p;
			lifted = [px - 14, 690 - 520 * up];
			if (r > push - 10) {
				holding = false;
				hand = [px + 470 + 300 * leave, 640 - 100 * leave];
			}
		} else {
			// accept: the slice is eaten; the chopsticks are laid down on the plate's edge
			const ret = ip(r, [d * 0.62, d * 0.8], [0, 1], ease);
			const leave = ip(r, [d * 0.84, d], [0, 1], ease);
			if (r > 62) lifted = null;
			hand = [grab[0] + 60 * (1 - ret) + 400 * leave, grab[1] - 520 * (1 - ret) + 140 * ret - 60 * leave];
			if (r > d * 0.82) {
				holding = false;
				sticksDown = 1;
			}
		}
	}

	const slices = [-150, 0, 150];
	return (
		<AbsoluteFill>
			<Paper x={960} y={260} rx={1300} ry={760} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<path d={`M-20,520 L${W + 20},520 L${W + 20},${H} L-20,${H} Z`} fill={WASH} filter="url(#ink)" />
				<path d={`M-20,520 L${W + 20},516`} stroke={INK} strokeWidth={14} filter="url(#ink)" />
			</svg>
			<LightPool x={960} y={560} r={720} o={0.55} />
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<g filter="url(#ink)">
					<ellipse cx={px} cy={700} rx={340} ry={124} fill={PAPER.lit} stroke={INK} strokeWidth={10} />
					<ellipse cx={px} cy={704} rx={256} ry={86} fill="none" stroke={INK} strokeWidth={3} opacity={0.35} />
					{slices.map((dx, i) =>
						i === 1 && (lifted || kind === 'accept' && r > 32) ? null : <Slice key={dx} x={px + dx - 14} y={690} />,
					)}
					{lifted ? <Slice x={lifted[0]} y={lifted[1]} /> : null}
					{sticksDown ? (
						<g>
							<line x1={px + 120} y1={600} x2={px + 400} y2={720} stroke={INK} strokeWidth={11} strokeLinecap="round" />
							<line x1={px + 100} y1={620} x2={px + 380} y2={744} stroke={INK} strokeWidth={11} strokeLinecap="round" />
						</g>
					) : null}
					{/* the master's ink-wash arm */}
					<path d={`M${W + 60},300 Q${hand[0] + 260},${hand[1] - 160} ${hand[0]},${hand[1]}`} fill="none" stroke={INK} strokeWidth={72} strokeLinecap="round" />
					<path d={`M${W + 60},300 Q${hand[0] + 260},${hand[1] - 160} ${hand[0]},${hand[1]}`} fill="none" stroke={WASH} strokeWidth={48} strokeLinecap="round" />
					{holding ? (
						<g>
							<line x1={hand[0]} y1={hand[1]} x2={hand[0] - 244} y2={hand[1] + 196} stroke={INK} strokeWidth={10} strokeLinecap="round" />
							<line x1={hand[0] + 14} y1={hand[1] + 12} x2={hand[0] - 226} y2={hand[1] + 214} stroke={INK} strokeWidth={10} strokeLinecap="round" />
						</g>
					) : null}
					<circle cx={hand[0]} cy={hand[1]} r={40} fill={WASH} stroke={INK} strokeWidth={12} />
				</g>
			</svg>
		</AbsoluteFill>
	);
};

// ================================================================= FACE close-up
const FACE = {x: 934, y: 1340, s: 2.6};

export const FaceShot: React.FC<{mood: FaceMood; r: number; d: number; f: number; tired: number; headband: boolean}> = ({mood, r, d, f, tired, headband}) => {
	const p = standPose(0, 0, breath(f));
	let push = 1;
	let tears = 0;
	switch (mood) {
		case 'hurt': {
			const sad = ip(r, [8, 30], [0, 1]) * (1 - ip(r, [60, 80], [0, 0.7]));
			emote(p, {sad, angry: ip(r, [62, 82], [0, 0.5])});
			p.lookX = ip(r, [20, 40, 62, 72], [6, 0, 0, 6]);
			p.head = [p.head[0], p.head[1] + 8 * sad];
			break;
		}
		case 'tired': {
			emote(p, {sad: 0.9});
			p.browY = (p.browY ?? 0) + 6;
			p.head = [p.head[0] + Math.sin(f / 6) * 3, p.head[1] + 10];
			p.lookX = 2;
			break;
		}
		case 'resolve': {
			const a = ip(r, [10, 50], [0, 1], ease);
			emote(p, {sad: 1 - a, angry: a});
			p.lookX = 6;
			push = ip(r, [0, d], [1, 1.1]);
			break;
		}
		case 'tears': {
			const joy = ip(r, [20, 70], [0, 1], ease);
			emote(p, {surprise: 1 - joy, joy, sad: 0.6 * joy});
			p.mouth = 0.2 + 0.8 * joy + Math.sin(f / 2.2) * 0.12 * joy;
			p.lookX = 6;
			tears = ip(r, [40, 60], [0, 1]);
			push = ip(r, [0, d], [1, 1.08]);
			break;
		}
	}
	slump(p, tired * 0.3);
	const [hx, hy] = p.head;
	const lx = p.lookX ?? 0;
	const eyes = [hx + 12 + lx, hx + 38 + lx];

	return (
		<AbsoluteFill>
			<AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: '960px 560px'}}>
				<Paper x={1400} y={200} rx={1400} ry={900} />
				<LightPool x={1500} y={160} r={760} o={0.55} />
				<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
					<Figure pose={p} x={FACE.x} y={FACE.y} scale={FACE.s} frame={f} skin={heroSkin} headband={headband} />
					{tears > 0 ? (
						<g transform={`translate(${FACE.x} ${FACE.y}) scale(${FACE.s})`} filter="url(#ink)">
							{eyes.map((ex, i) =>
								[0, 1, 2].map((j) => {
									const u = ((r * 1.1 + j * 17 + i * 9) % 50) / 50;
									return (
										<ellipse
											key={`${i}${j}`}
											cx={ex + (i ? 6 : -6) * u}
											cy={hy + 6 + u * 70}
											rx={3.6}
											ry={5}
											fill={LIGHT2}
											stroke={INK}
											strokeWidth={1.4}
											opacity={tears * (1 - u)}
										/>
									);
								}),
							)}
						</g>
					) : null}
				</svg>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};
