// AGAIN – the 200 eggs. Story beats as pure data: which shot plays when, the
// counter, the text and every sound. The drawing lives in shots.tsx.
// Inspired by sushi apprentice Daisuke Nakazawa, who says he made the egg
// sushi (tamago) about 200 times before his master approved it.

export type PanKind = 'pour' | 'roll' | 'flip' | 'burnt' | 'perfect';
export type PlateKind = 'reject' | 'taste-reject' | 'accept';
export type WideAction = 'intro' | 'cook' | 'judge' | 'serve' | 'lowpoint' | 'tie' | 'nod';
export type FaceMood = 'hurt' | 'tired' | 'resolve' | 'tears';

export type Shot =
	| {kind: 'wide'; from: number; dur: number; action: WideAction; tired: number; shadow: number; master: boolean; night: number; hesitate?: number}
	| {kind: 'pan'; from: number; dur: number; pan: PanKind}
	| {kind: 'plate'; from: number; dur: number; plate: PlateKind; hesitate?: number}
	| {kind: 'face'; from: number; dur: number; mood: FaceMood; tired: number}
	| {kind: 'title'; from: number; dur: number};

export type Snd = {at: number; name: string; volume?: number; dur?: number; loop?: boolean};
export type TextLine = {text: string; from: number; to: number};

export const shots: Shot[] = [];
export const counter: {at: number; n: number}[] = [];
export const narration: TextLine[] = [];
export const shadowLines: TextLine[] = [];
export const pops: {at: number; n: number}[] = [];
export const sounds: Snd[] = [];
export const hits: number[] = [];

let t = 0;
const sfx = (at: number, name: string, volume = 1, extra: Partial<Snd> = {}) => sounds.push({at, name, volume, ...extra});
const say = (text: string, from: number, len: number) => {
	narration.push({text, from, to: from + len});
	sfx(from, 'blip', 0.8);
};
const shadowSay = (text: string, from: number, len: number) => {
	shadowLines.push({text, from, to: from + len});
	sfx(from, 'shadowTalk', 0.8);
};
const setTry = (n: number, at: number) => {
	counter.push({at, n});
	if (counter.length > 1) sfx(at, 'blip', 0.6);
};
const milestone = (n: number, at: number) => {
	pops.push({at, n});
	sfx(at, 'pop', 0.7);
};

type WideOpts = {tired?: number; shadow?: number; master?: boolean; night?: number; hesitate?: number};
const wide = (action: WideAction, dur: number, o: WideOpts = {}) => {
	const s: Shot = {kind: 'wide', from: t, dur, action, tired: o.tired ?? 0, shadow: o.shadow ?? 0, master: o.master ?? true, night: o.night ?? 0, hesitate: o.hesitate};
	shots.push(s);
	if (action === 'cook') {
		// a toss every 30 frames (faster shots toss once)
		for (let r = 6; r < dur - 6; r += 30) sfx(t + r + 4, 'whoosh', 0.35);
	}
	t += dur;
	return s;
};
const pan = (k: PanKind, dur: number) => {
	shots.push({kind: 'pan', from: t, dur, pan: k});
	sfx(t, 'sizzle', k === 'perfect' ? 0.25 : 0.35, {loop: true, dur});
	if (k === 'pour') {
		sfx(t + 2, 'crack', 0.8);
		if (dur > 60) sfx(t + 16, 'crack', 0.7);
	}
	if (k === 'roll' || k === 'perfect') for (let r = 14; r < dur - 10; r += 28) sfx(t + r, 'tap', 0.5);
	if (k === 'flip') {
		sfx(t + 3, 'whoosh', 0.45);
		sfx(t + Math.round(dur * 0.62), 'thud', 0.25);
	}
	t += dur;
};
// Returns the frame the plate is pushed back (or the slice is accepted).
const plate = (k: PlateKind, dur: number, hesitate = 0) => {
	shots.push({kind: 'plate', from: t, dur, plate: k, hesitate});
	const push = t + Math.round(dur * (k === 'reject' ? 0.45 : 0.72));
	if (k !== 'accept') sfx(push, 'slide', 0.7);
	else {
		sfx(t + 24, 'heartbeat', 0.7, {loop: true, dur: dur - 50});
		sfx(t + Math.round(dur * 0.82), 'tap', 0.6);
	}
	t += dur;
	return push;
};
const face = (mood: FaceMood, dur: number, tired = 0) => {
	shots.push({kind: 'face', from: t, dur, mood, tired});
	t += dur;
};

// ---------------------------------------------------------------- A. Opening
{
	const s = wide('intro', 280);
	sfx(s.from + 14, 'click', 0.7);
	say('A kitchen. A master. An apprentice.', s.from + 40, 110);
	say('His one task: the egg.', s.from + 165, 105);
	setTry(1, s.from + 250);
}

// ---------------------------------------------------------------- B. Try 1, slowly
pan('pour', 130);
pan('roll', 100);
wide('serve', 150);
{
	const push = plate('taste-reject', 150);
	say('Again.', push + 8, 70);
}
face('hurt', 90);

// ---------------------------------------------------------------- C. Montage 1 (tries 2–60)
const PANS1: PanKind[] = ['roll', 'flip', 'pour', 'roll', 'flip', 'roll', 'pour', 'flip', 'roll'];
const TRIES1 = [2, 4, 7, 11, 16, 23, 32, 44, 60];
TRIES1.forEach((n, i) => {
	setTry(n, t);
	pan(PANS1[i], 30);
	const tired = i / 18;
	const shadow = i >= 5 ? 0.45 + (i - 5) * 0.08 : 0;
	const w = wide(i % 2 ? 'judge' : 'cook', 30, {tired, shadow});
	if (i === 6) shadowSay('He\u2019ll never say yes.', w.from, 30);
	const push = plate('reject', 30);
	if (i === 2) say('Again.', push, 28);
	if (i === 5) say('Again.', push, 28);
	if (n === 60) milestone(60, push + 2);
});

// ---------------------------------------------------------------- D. Alone at night
setTry(61, t);
{
	const s = wide('cook', 200, {tired: 0.55, shadow: 0.8, master: false, night: 1});
	shadowSay('Give up.', s.from + 70, 80);
	setTry(75, s.from + 100);
	setTry(97, s.from + 160);
}

// ---------------------------------------------------------------- E. Montage 2 (tries 98–150), faster, darker
const PANS2: PanKind[] = ['flip', 'roll', 'burnt', 'flip', 'roll', 'flip', 'pour', 'flip', 'roll'];
const TRIES2 = [98, 103, 109, 116, 122, 129, 136, 143, 150];
TRIES2.forEach((n, i) => {
	setTry(n, t);
	pan(PANS2[i], 20);
	if (i === 4) face('tired', 40, 0.8);
	const tired = 0.6 + i * 0.045;
	const w = wide(i % 2 ? 'cook' : 'judge', 20, {tired, shadow: 0.9 + i * 0.07, night: 0.4});
	if (i === 2) shadowSay('Not good enough.', w.from, 40);
	const push = plate('reject', 20);
	if (n === 100) milestone(100, push);
	if (n === 150) milestone(150, push + 2);
});
// a longer last wide shot so the shadow's line can be read
{
	const s = wide('judge', 40, {tired: 1, shadow: 1.5, night: 0.4});
	shadowSay('Not good enough.', s.from, 40);
}

// ---------------------------------------------------------------- F. Low point → standing up
{
	const s = wide('lowpoint', 470, {tired: 1, shadow: 1.5, night: 0.6});
	sfx(s.from + 90, 'drone', 0.6);
	shadowSay('Quit.', s.from + 150, 90);
	shadowSay('Go home.', s.from + 260, 100);
	sfx(s.from + 120, 'heartbeat', 0.45, {loop: true, dur: 230});
	sfx(s.from + 390, 'whoosh', 0.3);
}
face('resolve', 70, 0.6);
{
	const s = wide('tie', 110, {tired: 0.2, shadow: 1, night: 0.6});
	sfx(s.from + 30, 'whoosh', 0.5);
	sfx(s.from + 52, 'thud', 0.4);
	sfx(s.from + 54, 'pop', 0.4);
}

// ---------------------------------------------------------------- G. Montage 3 (tries 151–199), confident
const PANS3: PanKind[] = ['flip', 'roll', 'flip', 'pour', 'flip', 'roll', 'flip', 'roll', 'flip', 'roll'];
const TRIES3 = [151, 157, 163, 169, 175, 181, 186, 191, 195, 199];
TRIES3.forEach((n, i) => {
	setTry(n, t);
	pan(PANS3[i], 24);
	const shadow = Math.max(0, 0.75 - i * 0.16);
	wide(i % 2 ? 'judge' : 'cook', 24, {tired: 0, shadow, hesitate: i / 9});
	const push = plate('reject', 24, i / 9);
	if (i === 7) say('Again.', push, 30);
});

// ---------------------------------------------------------------- H. Try 200
setTry(200, t);
pan('perfect', 130);
wide('serve', 150, {hesitate: 1});
{
	const accept = plate('accept', 170);
	void accept;
}
{
	const s = wide('nod', 130, {hesitate: 1});
	hits.push(s.from + 46);
	sfx(s.from + 46, 'boom', 0.9);
	sfx(s.from + 50, 'bell', 0.6);
	milestone(200, s.from + 48);
}
{
	const from = t;
	face('tears', 190);
	say('Two hundred eggs. One nod.', from + 40, 140);
}

// ---------------------------------------------------------------- Title card
export const TITLE_FROM = t;
shots.push({kind: 'title', from: t, dur: 360});
t += 360;

export const DURATION = t;
export const WORD = 'AGAIN';
export const TITLE_LINE = 'Inspired by a true story.';
export const TITLE_ACCENT = 'Try again.';
