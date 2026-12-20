// Synthesizes every sound effect from pure math (oscillators, noise, envelopes)
// and writes 16-bit WAV files to public/sfx. No samples, no downloads:
// every sound is original, so it is safe to use on YouTube.
// Run: node scripts/make-sfx.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const SR = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sfx');

// Deterministic noise so the files are identical on every run.
let seed = 12345;
const rand = () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
};
const noise = () => rand() * 2 - 1;

const buffer = (seconds) => new Float32Array(Math.round(seconds * SR));

// One-pole low-pass filter whose cutoff (Hz) can change per sample.
const lowpass = (input, cutoff) => {
	const out = new Float32Array(input.length);
	let y = 0;
	for (let i = 0; i < input.length; i++) {
		const fc = typeof cutoff === 'function' ? cutoff(i / SR) : cutoff;
		const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
		y += a * (input[i] - y);
		out[i] = y;
	}
	return out;
};

const normalize = (buf, peak = 0.9) => {
	let max = 0;
	for (const v of buf) max = Math.max(max, Math.abs(v));
	if (max > 0) for (let i = 0; i < buf.length; i++) buf[i] = (buf[i] / max) * peak;
	return buf;
};

const writeWav = (name, data) => {
	const pcm = Buffer.alloc(data.length * 2);
	for (let i = 0; i < data.length; i++) {
		const s = Math.max(-1, Math.min(1, data[i]));
		pcm.writeInt16LE(Math.round(s * 32767), i * 2);
	}
	const h = Buffer.alloc(44);
	h.write('RIFF', 0);
	h.writeUInt32LE(36 + pcm.length, 4);
	h.write('WAVE', 8);
	h.write('fmt ', 12);
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20); // PCM
	h.writeUInt16LE(1, 22); // mono
	h.writeUInt32LE(SR, 24);
	h.writeUInt32LE(SR * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write('data', 36);
	h.writeUInt32LE(pcm.length, 40);
	writeFileSync(join(OUT, `${name}.wav`), Buffer.concat([h, pcm]));
	console.log(`wrote sfx/${name}.wav (${(data.length / SR).toFixed(2)}s)`);
};

// --- The sounds -----------------------------------------------------------

// Lamp switch: a tiny noise snap plus a short high tick.
const click = () => {
	const b = buffer(0.08);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		b[i] = noise() * Math.exp(-t * 400) * 0.6 + Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 120) * 0.5;
	}
	return normalize(b, 0.6);
};

// Soft electric hum of the lamp, loops cleanly at 1 second.
const hum = () => {
	const b = buffer(1);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		b[i] = Math.sin(2 * Math.PI * 60 * t) * 0.6 + Math.sin(2 * Math.PI * 120 * t) * 0.3 + Math.sin(2 * Math.PI * 180 * t) * 0.1;
	}
	return normalize(b, 0.15);
};

// Whoosh: noise through a sweeping low-pass with a rise-and-fall envelope.
const whoosh = () => {
	const len = 0.35;
	const raw = buffer(len);
	for (let i = 0; i < raw.length; i++) raw[i] = noise();
	const f = lowpass(raw, (t) => 400 + 3000 * Math.sin((Math.PI * t) / len));
	for (let i = 0; i < f.length; i++) f[i] *= Math.sin((Math.PI * i) / f.length) ** 2;
	return normalize(f, 0.5);
};

// Landing thud: a sine that drops in pitch, plus a muffled transient.
const thud = () => {
	const b = buffer(0.3);
	let phase = 0;
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		phase += (2 * Math.PI * (45 + 110 * Math.exp(-t * 30))) / SR;
		b[i] = Math.sin(phase) * Math.exp(-t * 14);
	}
	const tr = lowpass(Float32Array.from(b, (_, i) => noise() * Math.exp(-(i / SR) * 90)), 900);
	for (let i = 0; i < b.length; i++) b[i] += tr[i] * 0.8;
	return normalize(b, 0.8);
};

// Game "pop" for rep counters: a quick upward pitch blip.
const pop = () => {
	const b = buffer(0.12);
	let phase = 0;
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		phase += (2 * Math.PI * (500 + 900 * Math.min(1, t / 0.04))) / SR;
		b[i] = (Math.sin(phase) + 0.3 * Math.sin(phase * 2)) * Math.exp(-t * 35);
	}
	return normalize(b, 0.55);
};

// Shadow appears: low detuned drone that swells, slightly gritty.
const drone = () => {
	const len = 1.6;
	const b = buffer(len);
	const saw = (p) => 2 * (p - Math.floor(p + 0.5));
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		const env = Math.min(1, t / 0.9) * Math.min(1, (len - t) / 0.4);
		b[i] = (saw(55 * t) + saw(55.7 * t) + 0.5 * saw(41.2 * t)) * env;
	}
	return normalize(lowpass(b, (t) => 200 + 500 * Math.min(1, t / 1.2)), 0.6);
};

// Big hit: noise blast + deep pitch-drop boom, soft-clipped for punch.
const boom = () => {
	const b = buffer(1.1);
	let phase = 0;
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		phase += (2 * Math.PI * (30 + 90 * Math.exp(-t * 8))) / SR;
		b[i] = Math.tanh(2.5 * Math.sin(phase) * Math.exp(-t * 4));
	}
	const blast = lowpass(Float32Array.from(b, (_, i) => noise() * Math.exp(-(i / SR) * 18)), 2500);
	for (let i = 0; i < b.length; i++) b[i] = b[i] * 0.8 + blast[i] * 0.7;
	return normalize(b, 0.95);
};

// Shadow speaking: a short warbly low tone (no words, no voice).
const shadowTalk = () => {
	const b = buffer(0.5);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		const f = 90 + 15 * Math.sin(2 * Math.PI * 9 * t);
		b[i] = Math.sin(2 * Math.PI * f * t) * Math.sin((Math.PI * t) / 0.5) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 14 * t));
	}
	return normalize(lowpass(b, 600), 0.5);
};

// Text appearing: a very soft high blip.
const blip = () => {
	const b = buffer(0.06);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		b[i] = Math.sin(2 * Math.PI * 1500 * t) * Math.exp(-t * 70);
	}
	return normalize(b, 0.25);
};

mkdirSync(OUT, {recursive: true});
const all = {click, hum, whoosh, thud, pop, drone, boom, shadowTalk, blip};
for (const [name, fn] of Object.entries(all)) writeWav(name, fn());
