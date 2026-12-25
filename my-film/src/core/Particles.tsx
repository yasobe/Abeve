import {AbsoluteFill, random, useCurrentFrame} from 'remotion';

// Rising steam wisps from a point.
export const Steam: React.FC<{x: number; y: number; width?: number; count?: number; opacity?: number; scale?: number}> = ({
	x,
	y,
	width = 120,
	count = 10,
	opacity = 0.35,
	scale = 1,
}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>
			{Array.from({length: count}).map((_, i) => {
				const life = 70 + random(`sl${i}`) * 40;
				const t = ((frame + random(`so${i}`) * life) % life) / life;
				const px = x + (random(`sx${i}`) - 0.5) * width + Math.sin(t * 5 + i) * 30 * scale;
				const py = y - t * 320 * scale;
				const r = (40 + t * 120) * scale;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: px - r,
							top: py - r,
							width: r * 2,
							height: r * 2,
							borderRadius: '50%',
							background: 'radial-gradient(circle, rgba(255,240,220,0.9), rgba(255,240,220,0) 70%)',
							opacity: opacity * Math.sin(t * Math.PI),
							filter: 'blur(8px)',
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};

// Glowing embers drifting up (fire) or dust floating in light.
export const Embers: React.FC<{area: [number, number, number, number]; count?: number; color?: string; rise?: number; size?: number}> = ({
	area,
	count = 24,
	color = '#FFB347',
	rise = 260,
	size = 4,
}) => {
	const frame = useCurrentFrame();
	const [x0, y0, w, h] = area;
	return (
		<AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>
			{Array.from({length: count}).map((_, i) => {
				const life = 90 + random(`el${i}`) * 90;
				const t = ((frame + random(`eo${i}`) * life) % life) / life;
				const px = x0 + random(`ex${i}`) * w + Math.sin(t * 6 + i * 2) * 18;
				const py = y0 + h - random(`ey${i}`) * h * 0.3 - t * rise;
				const s = size * (0.5 + random(`es${i}`));
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: px,
							top: py,
							width: s,
							height: s,
							borderRadius: '50%',
							background: color,
							boxShadow: `0 0 ${s * 3}px ${color}`,
							opacity: Math.sin(t * Math.PI) * (0.5 + 0.5 * Math.sin(frame * 0.4 + i)),
						}}
					/>
				);
			})}
		</AbsoluteFill>
	);
};
