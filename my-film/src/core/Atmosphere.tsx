import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Embers} from './Particles';

// A low-opacity living layer over every shot: slow drifting haze, dust in the light, a few embers.
export const Atmosphere: React.FC<{embers?: number; dust?: number; haze?: number}> = ({embers = 8, dust = 26, haze = 0.1}) => {
	const frame = useCurrentFrame();
	const blobs = [
		[0.2, 0.7, 700, 0.6],
		[0.7, 0.5, 900, -0.4],
		[0.45, 0.85, 800, 0.3],
	];
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<AbsoluteFill style={{mixBlendMode: 'screen', opacity: haze}}>
				{blobs.map(([x, y, r, v], i) => (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x * 1920 + Math.sin(frame * 0.004 * (i + 1)) * 160 + frame * v - r,
							top: y * 1080 + Math.cos(frame * 0.005 * (i + 1)) * 60 - r * 0.5,
							width: r * 2,
							height: r,
							borderRadius: '50%',
							background: 'radial-gradient(ellipse, rgba(255,226,190,0.9), rgba(255,226,190,0) 70%)',
							filter: 'blur(30px)',
						}}
					/>
				))}
			</AbsoluteFill>
			<Embers area={[0, 100, 1920, 900]} count={dust} color="#FFE8C8" rise={90} size={2.5} />
			<Embers area={[200, 600, 1500, 480]} count={embers} rise={420} size={3.5} />
		</AbsoluteFill>
	);
};
