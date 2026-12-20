// Style option A: everything drawn in code, people with shading and depth.
import {AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import '../../core/fonts';
import {Layer, useCam} from '../../core/Camera';
import {Captions} from '../../core/Captions';
import {FadeIn, flicker, Grain, Letterbox, Vignette} from '../../core/Grade';
import {Embers, Steam} from '../../core/Particles';
import {Sfx} from '../../core/Sfx';
import {Narration} from '../../core/voice';
import {AgainTitle} from '../AgainTitle';
import {CUT_AGAIN, CUT_FACE, CUT_MASTER, cues, DEMO_DURATION, HIT, timing, WORD_ONE} from '../demo';
import {APPRENTICE, Body, Head, MASTER} from './people';

const Glow: React.FC<{x: number; y: number; r: number; color?: string; o?: number}> = ({x, y, r, color = '255,170,80', o = 1}) => (
	<div
		style={{
			position: 'absolute',
			left: x - r,
			top: y - r,
			width: r * 2,
			height: r * 2,
			borderRadius: '50%',
			background: `radial-gradient(circle, rgba(${color},${0.55 * o}) 0%, rgba(${color},${0.18 * o}) 40%, rgba(${color},0) 70%)`,
			mixBlendMode: 'screen',
		}}
	/>
);

const Lantern: React.FC<{x: number; y: number; s?: number; f: number}> = ({x, y, s = 1, f}) => (
	<>
		<Glow x={x} y={y} r={260 * s} o={f} />
		<svg style={{position: 'absolute', left: x - 60 * s, top: y - 140 * s}} width={120 * s} height={220 * s} viewBox="0 0 120 220">
			<line x1="60" y1="0" x2="60" y2="50" stroke="#1A1008" strokeWidth="3" />
			<rect x="38" y="44" width="44" height="10" rx="3" fill="#1A1008" />
			<ellipse cx="60" cy="110" rx="46" ry="60" fill="#FF9A3C" />
			<ellipse cx="60" cy="110" rx="30" ry="46" fill="#FFD27A" opacity={0.8 * f} />
			{[80, 100, 120, 140].map((yy) => (
				<path key={yy} d={`M 18 ${yy} Q 60 ${yy + 8} 102 ${yy}`} stroke="#B8561C" strokeWidth="2" fill="none" opacity="0.6" />
			))}
			<rect x="38" y="166" width="44" height="10" rx="3" fill="#1A1008" />
		</svg>
	</>
);

/** The back of the kitchen: wooden slats, shelves with jars, hanging tools. */
const BackWall: React.FC = () => (
	<svg width="1920" height="1080" style={{position: 'absolute'}}>
		<defs>
			<linearGradient id="wall" x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stopColor="#120A06" />
				<stop offset="0.6" stopColor="#2A190E" />
				<stop offset="1" stopColor="#1A0F08" />
			</linearGradient>
		</defs>
		<rect width="1920" height="1080" fill="url(#wall)" />
		{Array.from({length: 26}).map((_, i) => (
			<rect key={i} x={i * 76} y={0} width={3} height={1080} fill="#0A0503" opacity={0.7} />
		))}
		{[300, 520].map((y) => (
			<g key={y}>
				<rect x="0" y={y} width="1920" height="16" fill="#3A2414" />
				<rect x="0" y={y + 16} width="1920" height="10" fill="#0A0503" opacity={0.6} />
				{Array.from({length: 18}).map((_, i) => {
					const w = 40 + ((i * 37) % 30);
					const h = 60 + ((i * 53) % 50);
					return <rect key={i} x={60 + i * 105} y={y - h} width={w} height={h} rx={w / 3} fill={i % 3 ? '#21140B' : '#2E1D10'} />;
				})}
			</g>
		))}
		{[1240, 1330, 1420].map((x, i) => (
			<g key={x}>
				<line x1={x} y1={560} x2={x} y2={620} stroke="#0A0503" strokeWidth="3" />
				<circle cx={x} cy={650 + i * 6} r={30 + i * 4} fill="#1C120A" />
			</g>
		))}
	</svg>
);

const Stove: React.FC<{f: number}> = ({f}) => (
	<svg width="1920" height="1080" style={{position: 'absolute'}}>
		<defs>
			<linearGradient id="counter" x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stopColor="#6A4426" />
				<stop offset="0.08" stopColor="#3A2414" />
				<stop offset="1" stopColor="#140B06" />
			</linearGradient>
			<radialGradient id="coals" cx="0.5" cy="0.3" r="0.7">
				<stop offset="0" stopColor="#FFE08A" />
				<stop offset="0.4" stopColor="#FF7A1A" />
				<stop offset="1" stopColor="#5A1404" />
			</radialGradient>
		</defs>
		<rect x="0" y="800" width="1920" height="280" fill="url(#counter)" />
		<rect x="1060" y="760" width="420" height="320" rx="10" fill="#1E1714" />
		<rect x="1090" y="770" width="360" height="56" rx="8" fill="url(#coals)" opacity={0.75 + 0.25 * f} />
		<rect x="1090" y="770" width="360" height="56" rx="8" fill="none" stroke="#000" strokeWidth="6" opacity="0.6" />
		{Array.from({length: 9}).map((_, i) => (
			<circle key={i} cx={1115 + i * 40} cy={798 + (i % 2) * 8} r={14} fill="#2A0C04" opacity={0.55} />
		))}
	</svg>
);

/** Shot 1: wide. The apprentice cooks alone at night. */
const WideShot: React.FC = () => {
	const frame = useCurrentFrame();
	const cam = useCam([1.0, 0, 0], [1.08, 60, 20]);
	const f = flicker(frame, 1, 0.08);
	const roll = (Math.sin(frame * 0.12) + 1) / 2;
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<Layer cam={cam} depth={3} blur={4}>
				<BackWall />
				<Lantern x={360} y={240} s={0.9} f={f} />
				<Lantern x={1700} y={200} s={0.8} f={flicker(frame, 2, 0.08)} />
			</Layer>
			<Layer cam={cam} depth={1}>
				<Stove f={f} />
				<Glow x={1260} y={760} r={520} o={0.9 * f} />
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<g transform="translate(760 330) scale(0.95)">
						<Body id="wa" look={APPRENTICE} arm={roll} holding="pan" />
						<Head id="wa" look={APPRENTICE} face={{brow: 0.2, lookY: 1, lid: 0.25}} light={f} />
					</g>
				</svg>
				<Steam x={1240} y={640} width={160} opacity={0.3} />
				<Embers area={[1090, 600, 360, 200]} count={18} rise={300} />
			</Layer>
			<Layer cam={cam} depth={0.6} blur={10}>
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<ellipse cx="160" cy="1060" rx="300" ry="120" fill="#0A0604" />
					<rect x="1680" y="860" width="260" height="260" rx="40" fill="#0D0805" />
				</svg>
			</Layer>
		</AbsoluteFill>
	);
};

/** Shot 2: close-up of his face over the fire. */
const FaceShot: React.FC = () => {
	const frame = useCurrentFrame();
	const cam = useCam([1.0, 0, 0], [1.1, -30, 10]);
	const f = flicker(frame, 3, 0.1);
	const blink = frame > 30 && frame < 36 ? 1 : 0;
	return (
		<AbsoluteFill style={{background: '#070403'}}>
			<Layer cam={cam} depth={3} blur={16}>
				<BackWall />
				<Lantern x={1500} y={260} s={1.4} f={f} />
				<Lantern x={240} y={180} s={1} f={flicker(frame, 4, 0.1)} />
			</Layer>
			<Layer cam={cam} depth={1}>
				<Glow x={1300} y={1100} r={800} o={0.8 * f} />
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<g transform="translate(820 540) scale(2.9)">
						<Body id="fa" look={APPRENTICE} arm={0.5} />
						<Head id="fa" look={APPRENTICE} face={{brow: interpolate(frame, [0, 60], [0, 0.5], {extrapolateRight: 'clamp'}), lookY: 1, lid: blink || 0.3}} light={f * 1.2} />
					</g>
				</svg>
			</Layer>
			<Steam x={1350} y={1080} width={500} count={14} opacity={0.35} scale={2} />
			<Embers area={[900, 700, 900, 380]} count={20} rise={400} size={5} />
		</AbsoluteFill>
	);
};

/** Shot 3: the master tastes, and judges. */
const MasterShot: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const cam = useCam([1.04, 0, 0], [1.14, 40, -10]);
	const f = flicker(frame, 5, 0.06);
	const judge = WORD_ONE - CUT_MASTER;
	const stern = spring({frame: frame - judge + 8, fps, config: {damping: 20}});
	const shake = frame > judge && frame < judge + 30 ? Math.sin((frame - judge) * 0.5) * 3 * (1 - (frame - judge) / 30) : 0;
	return (
		<AbsoluteFill style={{background: '#060403'}}>
			<Layer cam={cam} depth={3} blur={14}>
				<BackWall />
				<Lantern x={1640} y={240} s={1.3} f={f} />
			</Layer>
			<Layer cam={cam} depth={1}>
				<Glow x={1500} y={300} r={700} o={0.55 * f} />
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<g transform={`translate(1080 470) scale(-2.4 2.4) rotate(${shake})`}>
						<Body id="ma" look={MASTER} arm={0} />
						<Head id="ma" look={MASTER} face={{brow: 0.3 + 0.7 * stern, lid: 0.35 + 0.25 * stern, lookY: 1, mouth: -0.6 * stern}} light={f} />
					</g>
				</svg>
			</Layer>
			<Layer cam={cam} depth={0.7} blur={3}>
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<rect x="0" y="930" width="1920" height="150" fill="#2A190E" />
					<ellipse cx="560" cy="960" rx="240" ry="44" fill="#D8CFC0" />
					<ellipse cx="560" cy="954" rx="200" ry="32" fill="#EDE6DA" />
					<rect x="470" y="910" width="180" height="56" rx="10" fill="#E9B649" />
					<path d="M 480 926 L 640 926 M 480 944 L 640 944" stroke="#C98E2A" strokeWidth="3" />
				</svg>
			</Layer>
		</AbsoluteFill>
	);
};

/** Shot 4: AGAIN. */
const AgainShot: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: '#050302'}}>
			<AbsoluteFill style={{opacity: 0.45}}>
				<svg width="1920" height="1080" style={{position: 'absolute'}}>
					<g transform={`translate(${760 - frame * 0.6} 560) scale(3.2)`}>
						<Body id="ag" look={APPRENTICE} arm={0.3} />
						<Head id="ag" look={APPRENTICE} face={{brow: -0.8, lookY: 1, lid: 0.45, mouth: -0.4}} light={0.5} />
					</g>
				</svg>
			</AbsoluteFill>
			<AgainTitle hit={HIT - CUT_AGAIN} />
		</AbsoluteFill>
	);
};

export const DrawnDemo: React.FC = () => (
	<AbsoluteFill style={{background: 'black'}}>
		<Sequence durationInFrames={CUT_FACE}>
			<WideShot />
		</Sequence>
		<Sequence from={CUT_FACE} durationInFrames={CUT_MASTER - CUT_FACE}>
			<FaceShot />
		</Sequence>
		<Sequence from={CUT_MASTER} durationInFrames={CUT_AGAIN - CUT_MASTER}>
			<MasterShot />
		</Sequence>
		<Sequence from={CUT_AGAIN}>
			<AgainShot />
		</Sequence>
		<Vignette />
		<Grain />
		<Captions timing={timing} cues={cues.slice(0, 2)} />
		<Letterbox />
		<FadeIn />
		<Narration film="demo" cues={cues} />
		<DemoSound />
	</AbsoluteFill>
);

export const DemoSound: React.FC = () => (
	<>
		<Sfx at={0} name="fire" loop volume={0.25} frames={CUT_AGAIN} />
		<Sfx at={CUT_FACE} name="sizzle" loop volume={0.2} frames={CUT_MASTER - CUT_FACE} />
		<Sfx at={WORD_ONE} name="tap" volume={0.5} />
		<Sfx at={HIT} name="boom" volume={0.7} />
		<Sfx at={HIT} name="drone" volume={0.3} />
	</>
);

export {DEMO_DURATION};
