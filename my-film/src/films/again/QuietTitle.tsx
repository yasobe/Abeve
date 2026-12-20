import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {TITLE_FONT} from '../../core/fonts';
import {Embers} from '../../core/Particles';

// "AGAIN." comes in quietly out of black: a slow fade and a slight settle, no flash.
export const QuietTitle: React.FC = () => {
	const frame = useCurrentFrame();
	const o = interpolate(frame, [0, 30], [0, 1], {easing: Easing.out(Easing.quad), extrapolateRight: 'clamp'});
	const s = interpolate(frame, [0, 200], [1.04, 1], {easing: Easing.out(Easing.quad), extrapolateRight: 'clamp'});
	const spacing = interpolate(frame, [0, 200], [0.1, 0.16], {extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
			<AbsoluteFill style={{opacity: o * 0.5}}>
				<Embers area={[500, 500, 920, 400]} count={10} rise={300} size={3} />
			</AbsoluteFill>
			<div
				style={{
					fontFamily: TITLE_FONT,
					fontWeight: 700,
					fontSize: 200,
					letterSpacing: `${spacing}em`,
					color: '#EBD5AE',
					opacity: o,
					transform: `scale(${s})`,
					textShadow: '0 0 50px rgba(255,170,80,0.3)',
				}}
			>
				AGAIN.
			</div>
		</AbsoluteFill>
	);
};
