// AGAIN (the 200 eggs), narrated version. 30-second test: lines, shots, cuts and sounds.
import timingJson from '../../../public/voice/again/timing.json';
import script from '../../../voice/again.json';
import {cueEnd, msToFrames, placeLines, Timing} from '../../core/voice';
import type {Move} from '../../core/Camera';

export const FILM = 'again';
export const timing = timingJson as unknown as Timing;
export const lines: Record<string, string> = Object.fromEntries(script.lines.map((l) => [l.id, l.text]));

// Narration l1..l6, then black, then l7 ("Again.") over the title.
export const cues = placeLines(timing, ['l1', 'l2', 'l3', 'l4', 'l5', 'l6'], 8, [10, 12, 6, 10, 10]);
const byId = Object.fromEntries(cues.map((c) => [c.id, c]));
const word = (id: string, w: number) => byId[id].at + msToFrames(timing[id].words[w][1]) - 2;

export const BLACK = cueEnd(timing, byId.l6) + 8; // cut to black: everything stops
export const TITLE = BLACK + 30; // a beat of silence, then the title fades in
export const titleCue = {id: 'l7', at: TITLE + 14};
export const FADE_START = TITLE + 30 + 150; // title holds about 5 s after it is fully in
export const DURATION = FADE_START + 40;

export type Shot = {
	from: number;
	img: string;
	move: Move;
	brightness?: number | [number, number];
	shake?: number;
	dawn?: boolean; // warm night light turns cold blue (time passing)
	steam?: [number, number, number]; // x, y, width
	embers?: [number, number, number, number];
	sizzle?: boolean;
	tick?: boolean; // quick montage cut: soft tap
};

export const shots: Shot[] = [
	// l1 "Every night, after the kitchen closed, | he cooked the same egg."
	{from: 0, img: 'wide', move: {from: [1.02, 0, 0], to: [1.12, -2, 1]}, steam: [1200, 720, 200], embers: [1000, 820, 400, 120]},
	{from: word('l1', 6), img: 'pan', move: {from: [1.15, 1, 0], to: [1.04, -1, 0]}, steam: [1050, 650, 500], embers: [500, 850, 1300, 230], sizzle: true},
	// l2 "And every night, the master tasted it, and said one word."
	{from: byId.l2.at - 3, img: 'master', move: {from: [1.03, 0, 0], to: [1.15, 2, -1]}},
	// l3 "So he started over."
	{from: byId.l3.at - 3, img: 'face', move: {from: [1.05, 0, 0], to: [1.16, -3, 2]}, steam: [1500, 900, 400]},
	// l4 "Ten tries. | Fifty. | A hundred."  quick cuts
	{from: byId.l4.at - 2, img: 'pan', move: {from: [1.7, -12, 4], to: [1.85, -14, 5]}, steam: [900, 500, 400], sizzle: true, tick: true},
	{from: word('l4', 2), img: 'hands', move: {from: [1.12, 0, 0], to: [1.24, 3, 0]}, steam: [1500, 500, 300], sizzle: true, tick: true},
	{from: word('l4', 3), img: 'pile', move: {from: [1.05, 0, -2], to: [1.2, -4, 2]}, tick: true},
	// l5 "Months went by. | His wrists ached. | The lanterns burned down to nothing."
	{from: byId.l5.at - 3, img: 'wide', move: {from: [1.25, 8, 4], to: [1.15, 6, 2]}, dawn: true},
	{from: word('l5', 3), img: 'hands', move: {from: [1.9, 20, 6], to: [2.05, 22, 8]}, sizzle: true},
	{from: word('l5', 6), img: 'master', move: {from: [2.0, -24, 18], to: [2.3, -26, 20]}, brightness: [1, 0.15]},
	// l6 "And still, the master only shook his head."
	{from: byId.l6.at - 3, img: 'master', move: {from: [1.5, 10, 18], to: [1.75, 13, 20]}, shake: 1.2},
];

export const shotEnd = (i: number) => (i + 1 < shots.length ? shots[i + 1].from : BLACK);
