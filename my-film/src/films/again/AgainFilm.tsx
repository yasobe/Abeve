import {AbsoluteFill, interpolate, Sequence, useCurrentFrame} from 'remotion';
import '../../core/fonts';
import {Atmosphere} from '../../core/Atmosphere';
import {Painting} from '../../core/Camera';
import {flicker, Grain, Letterbox, Vignette} from '../../core/Grade';
import {Steam, Embers} from '../../core/Particles';
import {Sfx} from '../../core/Sfx';
import {BottomShade, makeChunks, Subtitles} from '../../core/Subtitles';
import {Narration} from '../../core/voice';
import {QuietTitle} from './QuietTitle';
import {BLACK, cues, DURATION, FADE_START, FILM, lines, Shot, shotEnd, shots, timing, TITLE, titleCue} from './story';

const chunks = makeChunks(timing, cues, lines);

const ShotView: React.FC<{shot: Shot; seed: number}> = ({shot, seed}) => {
	const frame = useCurrentFrame();
	const f = shot.dawn ? 1 : flicker(frame, seed, 0.06);
	const dawn = shot.dawn ? interpolate(frame, [0, 50], [0, 0.6], {extrapolateRight: 'clamp'}) : 0;
	return (
		<AbsoluteFill style={{filter: `brightness(${f})`}}>
			<Painting src={`paint/${FILM}/${shot.img}.png`} move={shot.move} brightness={shot.brightness} shake={shot.shake} />
			{shot.dawn ? (
				<>
					<AbsoluteFill style={{background: '#4F78B0', mixBlendMode: 'color', opacity: dawn}} />
					<AbsoluteFill style={{background: '#9DB8E0', mixBlendMode: 'soft-light', opacity: dawn * 0.6}} />
				</>
			) : null}
			{shot.steam ? <Steam x={shot.steam[0]} y={shot.steam[1]} width={shot.steam[2]} opacity={0.22} count={10} /> : null}
			{shot.embers ? <Embers area={shot.embers} count={12} /> : null}
		</AbsoluteFill>
	);
};

export const AgainFilm: React.FC = () => {
	const frame = useCurrentFrame();
	const fadeOut = interpolate(frame, [FADE_START, DURATION - 4], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const fadeIn = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{background: 'black'}}>
			<AbsoluteFill style={{opacity: fadeIn * fadeOut}}>
				{shots.map((s, i) => (
					<Sequence key={i} from={s.from} durationInFrames={shotEnd(i) - s.from}>
						<ShotView shot={s} seed={i + 1} />
					</Sequence>
				))}
				<Sequence durationInFrames={BLACK}>
					<Atmosphere />
				</Sequence>
				<Sequence from={TITLE}>
					<QuietTitle />
				</Sequence>
				<Vignette strength={0.6} />
				<Grain opacity={0.07} />
				<BottomShade />
				<Subtitles chunks={chunks} />
			</AbsoluteFill>
			<Letterbox />
			<Narration film={FILM} cues={[...cues, titleCue]} />
			<FilmSound />
		</AbsoluteFill>
	);
};

const FilmSound: React.FC = () => (
	<>
		{/* fire bed for the whole story; it stops dead at the cut to black */}
		<Sfx at={0} name="fire" loop volume={0.2} frames={BLACK} />
		{shots.map((s, i) =>
			s.sizzle ? <Sfx key={`s${i}`} at={s.from} name="sizzle" loop volume={0.14} frames={shotEnd(i) - s.from} /> : null,
		)}
		{shots.map((s, i) => (s.tick ? <Sfx key={`t${i}`} at={s.from} name="tap" volume={0.3} /> : null))}
		{/* the title: one soft, deep hit that fades away with the picture */}
		<Sfx at={TITLE} name="softHit" volume={0.55} fadeOut={[FADE_START, DURATION - 4]} />
		<Sfx at={TITLE} name="drone" volume={0.08} fadeOut={[FADE_START, DURATION - 4]} />
	</>
);

export {DURATION};
