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


// --- Kitchen sounds (film: AGAIN) ------------------------------------------

// Egg crack: two sharp brittle snaps and a tiny wet tail.
const crack = () => {
	const b = buffer(0.25);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		const s1 = noise() * Math.exp(-t * 260);
		const t2 = t - 0.035;
		const s2 = t2 > 0 ? noise() * Math.exp(-t2 * 320) * 0.7 : 0;
		const wet = t > 0.06 ? Math.sin(2 * Math.PI * (300 - 600 * (t - 0.06)) * t) * Math.exp(-(t - 0.06) * 40) * 0.15 : 0;
		b[i] = s1 + s2 + wet;
	}
	const hp = Float32Array.from(b, (v, i) => v - (i ? b[i - 1] : 0) * 0.85);
	return normalize(hp, 0.6);
};

// Sizzle: bright crackly noise, loops at 2 seconds.
const sizzle = () => {
	const len = 2;
	const b = buffer(len);
	for (let i = 0; i < b.length; i++) {
		const pop = rand() < 0.0009 ? 1 : 0;
		b[i] = noise() * (0.35 + 0.15 * Math.sin((2 * Math.PI * i) / b.length * 3)) + pop * noise() * 3;
	}
	const hp = Float32Array.from(b, (v, i) => v - (i ? b[i - 1] : 0) * 0.95);
	const lp = lowpass(hp, 7000);
	return normalize(lp, 0.35);
};

// Charcoal fire: low rumble with sparse crackles, loops at 2 seconds.
const fire = () => {
	const b = buffer(2);
	const rumble = lowpass(Float32Array.from(b, () => noise()), 180);
	let crackle = 0;
	for (let i = 0; i < b.length; i++) {
		if (rand() < 0.0004) crackle = 1;
		crackle *= 0.995;
		b[i] = rumble[i] * 2 + noise() * crackle * 0.6;
	}
	return normalize(b, 0.4);
};

// Plate sliding on wood: grainy low-passed noise with a scrape pitch.
const slide = () => {
	const len = 0.45;
	const raw = buffer(len);
	for (let i = 0; i < raw.length; i++) {
		const t = i / SR;
		raw[i] = noise() * (0.7 + 0.3 * Math.sin(2 * Math.PI * 70 * t));
	}
	const f = lowpass(raw, 1400);
	for (let i = 0; i < f.length; i++) {
		const t = i / SR;
		f[i] *= Math.min(1, t / 0.03) * Math.exp(-t * 4) * Math.min(1, (len - t) / 0.08);
	}
	return normalize(f, 0.5);
};

// Chopsticks / letter tap: a tiny woody knock.
const tap = () => {
	const b = buffer(0.07);
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		b[i] = (Math.sin(2 * Math.PI * 1100 * t) * 0.7 + Math.sin(2 * Math.PI * 1730 * t) * 0.3) * Math.exp(-t * 90) + noise() * Math.exp(-t * 600) * 0.3;
	}
	return normalize(b, 0.4);
};

// Heartbeat: lub-dub, one beat per second (loops).
const heartbeat = () => {
	const b = buffer(1);
	const beat = (t0, amp) => {
		for (let i = 0; i < b.length; i++) {
			const t = i / SR - t0;
			if (t < 0) continue;
			b[i] += Math.sin(2 * Math.PI * (50 + 30 * Math.exp(-t * 30)) * t) * Math.exp(-t * 18) * amp;
		}
	};
	beat(0, 1);
	beat(0.22, 0.7);
	return normalize(lowpass(b, 300), 0.8);
};

// Temple-style bell: inharmonic partials with a long decay.
const bell = () => {
	const len = 3.5;
	const b = buffer(len);
	const parts = [[392, 1, 1.2], [392 * 2.01, 0.5, 1.8], [392 * 2.76, 0.35, 2.4], [392 * 5.4, 0.15, 4], [196, 0.4, 1]];
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		let v = 0;
		for (const [f, a, d] of parts) v += Math.sin(2 * Math.PI * f * t) * a * Math.exp(-t * d);
		b[i] = v * Math.min(1, t / 0.004);
	}
	return normalize(b, 0.55);
};

// Soft, deep hit for a quiet title: a low sine that swells in fast and fades slowly,
// with a little breath of filtered noise. No click, no sharp attack.
const softHit = () => {
	const len = 3.2;
	const b = buffer(len);
	const air = lowpass(buffer(len).map(() => noise()), 300);
	let ph = 0;
	for (let i = 0; i < b.length; i++) {
		const t = i / SR;
		const f = 42 + 18 * Math.exp(-t * 3);
		ph += (2 * Math.PI * f) / SR;
		const env = Math.min(1, t / 0.035) * Math.exp(-t * 1.3);
		b[i] = (Math.sin(ph) + 0.25 * Math.sin(ph * 2) + air[i] * 0.6 * Math.exp(-t * 2)) * env;
	}
	return normalize(b, 0.6);
};

mkdirSync(OUT, {recursive: true});
const all = {click, hum, whoosh, thud, pop, drone, boom, shadowTalk, blip, crack, sizzle, fire, slide, tap, heartbeat, bell, softHit};
for (const [name, fn] of Object.entries(all)) writeWav(name, fn());
