import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {TITLE_FONT} from '../core/fonts';

// The one-word slam at the end of the test scene.
export const AgainTitle: React.FC<{hit: number}> = ({hit}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = spring({frame: frame - hit, fps, config: {damping: 11, stiffness: 160}});
	const flash = interpolate(frame - hit, [0, 2, 12], [0, 0.85, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const spacing = interpolate(frame - hit, [0, 40], [0.06, 0.16], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
			<div
				style={{
					fontFamily: TITLE_FONT,
					fontWeight: 700,
					fontSize: 230,
					letterSpacing: `${spacing}em`,
					color: '#F4D9A6',
					opacity: frame < hit ? 0 : 1,
					transform: `scale(${1.6 - 0.6 * s})`,
					textShadow: '0 0 40px rgba(255,170,80,0.55), 0 10px 30px rgba(0,0,0,0.9)',
				}}
			>
				AGAIN.
			</div>
			<AbsoluteFill style={{background: '#FFE9C8', opacity: flash, mixBlendMode: 'screen'}} />
		</AbsoluteFill>
	);
};
