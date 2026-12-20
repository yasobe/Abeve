// The 10-second test scene as pure data: every art style reads the same
// state for a frame, so the timing and story beats are identical in every style.
import {Easing, interpolate} from 'remotion';
import {Pose, standPose} from '../shared/Figure';

export const TEST_DURATION = 300; // 10 s at 30 fps
export const HERO_X = 880;
export const LAMP_X = 700;
export const SHADOW_X = 1360;
export const REPS = [84, 120, 156]; // start frame of each jump (36 frames each)
export const SLAM = 232; // big final jump starts here
export const IMPACT = SLAM + 26;
export const SHADOW_IN = 180;
export const DAY_AT = 16;

export const NARRATION = [
	{text: 'Day one. Three jumps.', from: 22, to: 82},
	{text: "He wasn't quitting today.", from: IMPACT + 6, to: 300},
];
export const SHADOW_TEXT = {text: "That's all?", from: SHADOW_IN + 20, to: SLAM};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.inOut(Easing.cubic);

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
		return {
			c: interpolate(r, [crouchEnd, air0 + 2 * k], [1, 0], clamp),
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

export type SceneState = {
	lampOn: number;
	hero: {pose: Pose; y: number; sx: number; sy: number};
	shadow: {visible: boolean; pose: Pose; x: number; scale: number; sx: number; sy: number; opacity: number; glow: number; rise: number};
	push: number;
	fadeOut: number;
};

export const getState = (frame: number): SceneState => {
	// Lamp: off, click on with a flicker, dims when the shadow arrives.
	const flicker = [0, 1, 0.2, 1, 0.5][Math.min(4, Math.max(0, frame - 7))] ?? 1;
	const lampOn =
		frame < 8 ? 0 : frame < 12 ? flicker : interpolate(frame, [SHADOW_IN, SHADOW_IN + 10, SHADOW_IN + 40], [1, 0.55, 0.8], clamp);

	const rep = REPS.find((s) => frame >= s && frame <= s + 36);
	let j = rep !== undefined ? jump(frame - rep, 190) : jump(-1, 0);
	if (frame >= SLAM && frame <= SLAM + 40) j = jump(frame - SLAM, 330, 40);
	const pose = standPose(j.c, j.arms, (Math.sin(frame / 12) + 1) / 2, j.tuck);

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

	return {
		lampOn,
		hero: {pose, y: j.y, sx: j.sx, sy: j.sy},
		shadow: {
			visible: frame >= SHADOW_IN,
			pose: shadowPose,
			x: SHADOW_X + hit * 30,
			scale: shrink,
			sx: 1 + 0.2 * hit,
			sy: 1.2 * rise * (1 - 0.18 * hit),
			opacity: Math.min(1, rise * 1.3),
			glow: 0.8 + 0.2 * Math.sin(frame / 3),
			rise,
		},
		push: interpolate(frame, [SHADOW_IN, IMPACT], [1, 1.07], {...clamp, easing: ease}),
		fadeOut: interpolate(frame, [285, 299], [0, 1], clamp),
	};
};
