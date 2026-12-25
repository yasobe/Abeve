// The shared 12-second test scene for the style options: same narration, same cuts.
import timingJson from '../../public/voice/demo/timing.json';
import {msToFrames, placeLines, Timing} from '../core/voice';

export const timing = timingJson as unknown as Timing;
export const cues = placeLines(timing, ['l1', 'l2', 'l3'], 10, [10, 14]);
const [l1, l2, l3] = cues;
const wordAt = (cueIdx: number, w: number) => cues[cueIdx].at + msToFrames(timing[cues[cueIdx].id].words[w][1]);

export const CUT_FACE = wordAt(0, 6) - 4; // "he cooked the same egg"
export const CUT_MASTER = l2.at - 4; // "And every night, the master..."
export const WORD_ONE = wordAt(1, 7); // "one word"
export const CUT_AGAIN = l3.at - 8; // "Again."
export const HIT = l3.at;
export const DEMO_DURATION = l3.at + msToFrames(timing[l3.id].ms) + 26;
export {l1};
