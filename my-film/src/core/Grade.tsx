import {AbsoluteFill, random, useCurrentFrame} from 'remotion';

// The film look laid over every shot: warm vignette, moving film grain, letterbox.
export const Vignette: React.FC<{strength?: number}> = ({strength = 0.75}) => (
	<AbsoluteFill
		style={{background: `radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(0,0,0,${strength}) 100%)`, pointerEvents: 'none'}}
	/>
);

export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.09}) => {
	const frame = useCurrentFrame();
	const seed = Math.floor(frame / 2);
	return (
		<AbsoluteFill style={{mixBlendMode: 'overlay', opacity, pointerEvents: 'none'}}>
			<svg width="100%" height="100%">
				<filter id={`grain${seed}`}>
					<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} />
					<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -0.2" />
				</filter>
				<rect width="100%" height="100%" filter={`url(#grain${seed})`} />
			</svg>
		</AbsoluteFill>
	);
};

export const Letterbox: React.FC<{size?: number}> = ({size = 70}) => (
	<AbsoluteFill style={{pointerEvents: 'none'}}>
		<div style={{position: 'absolute', top: 0, left: 0, right: 0, height: size, background: 'black'}} />
		<div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: size, background: 'black'}} />
	</AbsoluteFill>
);

// Warm flicker of fire or lantern light: multiplies brightness a little, organically.
export const flicker = (frame: number, seed = 1, amount = 0.06) => {
	const a = random(`f${seed}-${Math.floor(frame / 3)}`);
	const b = random(`f${seed}-${Math.floor(frame / 3) + 1}`);
	const t = (frame % 3) / 3;
	return 1 - amount + amount * 2 * (a * (1 - t) + b * t);
};

export const FadeIn: React.FC<{frames?: number}> = ({frames = 12}) => {
	const frame = useCurrentFrame();
	return <AbsoluteFill style={{background: 'black', opacity: Math.max(0, 1 - frame / frames)}} />;
};
