import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {Figure, standPose} from '../shared/Figure';
import {DayCounter, Flash, Letterbox, Narrator, RepPop, ShadowLine, SpeedLines} from '../shared/Hud';
import {Floor, Glow, Lamp, LightCone, Sfx, Stage, WobbleDefs} from '../shared/Props';
import {C, FLOOR_Y, H, W} from '../shared/theme';

export const TEST_DURATION = 300; // 10 s at 30 fps

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.inOut(Easing.cubic);

const HERO_X = 880;
const LAMP_X = 700;
const SHADOW_X = 1360;

const REPS = [84, 120, 156]; // start frame of each jump (36 frames each)
const SLAM = 232; // big final jump starts here
const IMPACT = SLAM + 26;
const SHADOW_IN = 180;

// One jump with squash & stretch. r = frames since the jump started.
const jump = (r: number, height: number, len = 36) => {
	const k = len / 36;
	const crouchEnd = 8 * k;
	const air0 = 10 * k;
	const land = 26 * k;
	if (r < 0 || r > len) return {c: 0, arms: 0, tuck: 0, y: 0, sx: 1, sy: 1};
	if (r < crouchEnd) {
		const c = ease(r / crouchEnd);
		return {c, arms: -0.1 * c, tuck: 0, y: 0, sx: 1 + 0.1 * c, sy: 1 - 0.14 * c};
	}
	if (r < land) {
		const u = Math.max(0, (r - air0) / (land - air0));
		const launch = interpolate(r, [crouchEnd, air0 + 2 * k], [1, 0], clamp);
		return {
			c: launch,
			arms: interpolate(r, [crouchEnd, air0 + 3 * k], [0, 1], clamp),
			tuck: Math.sin(Math.PI * u) * 0.7,
			y: -height * 4 * u * (1 - u),
			sx: interpolate(u, [0, 0.35], [0.88, 1], clamp),
			sy: interpolate(u, [0, 0.35], [1.16, 1], clamp),
		};
	}
	const v = (r - land) / (len - land);
	return {
		c: interpolate(v, [0, 1], [0.8, 0], clamp),
		arms: interpolate(v, [0, 1], [0.4, 0], clamp),
		tuck: 0,
		y: 0,
		sx: interpolate(v, [0, 0.4, 1], [1.24, 0.96, 1], clamp),
		sy: interpolate(v, [0, 0.4, 1], [0.76, 1.04, 1], clamp),
	};
};

export const TestFilm: React.FC = () => {
	const frame = useCurrentFrame();

	// Lamp: off, click on with a flicker, dims when the shadow arrives.
	const flicker = [0, 1, 0.2, 1, 0.5][Math.min(4, Math.max(0, frame - 7))] ?? 1;
	const lampOn =
		frame < 8 ? 0 : frame < 12 ? flicker : interpolate(frame, [SHADOW_IN, SHADOW_IN + 10, SHADOW_IN + 40], [1, 0.55, 0.8], clamp);

	// Hero jump state.
	const rep = REPS.find((s) => frame >= s && frame <= s + 36);
	let j = rep !== undefined ? jump(frame - rep, 190) : jump(-1, 0);
	if (frame >= SLAM && frame <= SLAM + 40) j = jump(frame - SLAM, 330, 40);
	const breath = (Math.sin(frame / 12) + 1) / 2;
	const pose = standPose(j.c, j.arms, breath, j.tuck);

	// Eyebrows carry the emotion.
	const worried = interpolate(frame, [SHADOW_IN + 5, SHADOW_IN + 20, 222, 230], [0, 1, 1, 0], clamp);
	const angry = interpolate(frame, [224, 232], [0, 1], clamp);
	const proud = interpolate(frame, [IMPACT + 8, IMPACT + 20], [0, 1], clamp);
	const brow = 6 - 22 * worried + 18 * angry - 20 * proud;
	pose.browL = brow;
	pose.browR = brow;
	pose.browY = -6 * worried + 4 * angry - 4 * proud;
	pose.mouth = 0.4 - 1.1 * worried - 0.4 * angry + 1.0 * proud;
	pose.lookX = interpolate(frame, [SHADOW_IN, SHADOW_IN + 15], [0, 6], clamp);

	// Shadow rises out of the floor, then gets knocked smaller by the slam.
	const rise = interpolate(frame, [SHADOW_IN, SHADOW_IN + 25], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.4))});
	const hit = interpolate(frame, [IMPACT, IMPACT + 4, IMPACT + 24], [0, 1, 0], clamp);
	const shrink = interpolate(frame, [IMPACT, IMPACT + 20], [1.25, 0.85], {...clamp, easing: Easing.out(Easing.cubic)});
	const shadowPose = standPose(0.1 * hit, 0, (Math.sin(frame / 9) + 1) / 2);
	shadowPose.lookX = 4;

	// Slow push-in on the emotional moment.
	const push = interpolate(frame, [SHADOW_IN, IMPACT], [1, 1.07], {...clamp, easing: ease});
	const fadeOut = interpolate(frame, [285, 299], [0, 1], clamp);

	return (
		<Stage>
			<AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: '1100px 620px'}}>
				<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
					<WobbleDefs />
					<Floor />
					<Lamp x={LAMP_X} on={lampOn} />
					{frame >= SHADOW_IN ? (
						<Figure
							variant="shadow"
							pose={shadowPose}
							x={SHADOW_X + hit * 30}
							y={FLOOR_Y}
							flip
							scale={shrink}
							sy={1.2 * rise * (1 - 0.18 * hit)}
							sx={1 + 0.2 * hit}
							opacity={Math.min(1, rise * 1.3)}
							glow={0.8 + 0.2 * Math.sin(frame / 3)}
						/>
					) : null}
					<Figure pose={pose} x={HERO_X} y={FLOOR_Y + j.y} sx={j.sx} sy={j.sy} frame={frame} />
				</svg>
				<LightCone x={LAMP_X + 2} topY={FLOOR_Y - 360} spread={280} o={lampOn} />
				<Glow x={LAMP_X + 2} y={FLOOR_Y - 366} r={560} color="#FFD890" o={0.5 * lampOn} />
				<Glow x={SHADOW_X} y={FLOOR_Y - 260} r={340} color={C.accent} o={0.22 * rise * shrink} />
			</AbsoluteFill>

			<SpeedLines at={IMPACT} cx={HERO_X} cy={FLOOR_Y - 160} />
			<Flash at={IMPACT} />

			{REPS.map((s, i) => (
				<RepPop key={s} n={i + 1} at={s + 26} x={HERO_X + 190} y={FLOOR_Y - 430} />
			))}
			<DayCounter day={1} changedAt={16} />
			<Narrator
				lines={[
					{text: 'Day one. Three jumps.', from: 22, to: 82},
					{text: "He wasn't quitting today.", from: IMPACT + 6, to: 300},
				]}
			/>
			<ShadowLine text="That's all?" from={SHADOW_IN + 20} to={SLAM} x={SHADOW_X + 110} y={FLOOR_Y - 520} />

			<AbsoluteFill style={{background: '#000', opacity: fadeOut}} />
			<Letterbox />

			{/* Sound effects: all synthesized in code (scripts/make-sfx.mjs) */}
			<Sfx at={8} name="click" volume={0.8} />
			<Sfx at={10} name="hum" volume={0.35} loop dur={290} />
			<Sfx at={16} name="pop" volume={0.35} />
			<Sfx at={22} name="blip" />
			{REPS.map((s) => (
				<React.Fragment key={s}>
					<Sfx at={s + 8} name="whoosh" volume={0.7} />
					<Sfx at={s + 26} name="thud" volume={0.8} />
					<Sfx at={s + 27} name="pop" volume={0.6} />
				</React.Fragment>
			))}
			<Sfx at={SHADOW_IN - 2} name="drone" volume={0.8} />
			<Sfx at={SHADOW_IN + 20} name="shadowTalk" volume={0.9} />
			<Sfx at={SLAM + 9} name="whoosh" volume={1} />
			<Sfx at={IMPACT} name="boom" volume={1} />
			<Sfx at={IMPACT + 6} name="blip" />
		</Stage>
	);
};
