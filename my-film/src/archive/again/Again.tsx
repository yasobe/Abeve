// AGAIN – the 200 eggs. A 2½-minute film in the channel's ink style.
import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Counter, Flash, Letterbox, Narrator, RepPop, SpeedLines} from '../shared/Hud';
import {Fibers, INK, InkDefs, textStyle} from '../shared/ink';
import {Sfx} from '../shared/Props';
import {TitleCard} from '../shared/TitleCard';
import {FLOOR_Y} from '../shared/theme';
import {HERO_TABLE} from './kitchen';
import {FaceShot, PanShot, PlateShot, Wide} from './shots';
import {counter, hits, narration, pops, shadowLines, shots, sounds, TITLE_ACCENT, TITLE_FROM, TITLE_LINE, WORD} from './story';

export {DURATION as AGAIN_DURATION} from './story';

// The headband is the kept item: tied in the 'tie' shot, worn from then on.
const tie = shots.find((s) => s.kind === 'wide' && s.action === 'tie');
const HEADBAND_AT = tie ? tie.from + 52 : Infinity;

const Picture: React.FC = () => {
	const f = useCurrentFrame();
	const s = shots.find((x) => f >= x.from && f < x.from + x.dur);
	if (!s || s.kind === 'title') return null;
	const r = f - s.from;
	const headband = f >= HEADBAND_AT;
	switch (s.kind) {
		case 'wide':
			return <Wide s={s} r={r} f={f} headband={headband} lines={shadowLines.filter((l) => l.from < s.from + s.dur && l.to > s.from)} />;
		case 'pan':
			return <PanShot kind={s.pan} r={r} d={s.dur} f={f} />;
		case 'plate':
			return <PlateShot kind={s.plate} r={r} d={s.dur} hesitate={s.hesitate ?? 0} />;
		case 'face':
			return <FaceShot mood={s.mood} r={r} d={s.dur} f={f} tired={s.tired} headband={headband} />;
	}
};

const Hud: React.FC = () => {
	const f = useCurrentFrame();
	if (f >= TITLE_FROM) return null;
	const c = [...counter].reverse().find((x) => x.at <= f);
	return (
		<AbsoluteFill>
			{c ? <Counter label="TRY" n={c.n} changedAt={c.at} firstAt={counter[0].at} style={textStyle.counter} /> : null}
			<Narrator lines={narration} style={textStyle.narrator} />
			{pops.map((p) => (
				<RepPop key={p.at} n={p.n} at={p.at} x={1460} y={330} hold={40} style={textStyle.pop} />
			))}
		</AbsoluteFill>
	);
};

export const Again: React.FC = () => {
	const f = useCurrentFrame();
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<InkDefs frame={f} />
			<Picture />
			{hits.map((h) => (
				<React.Fragment key={h}>
					<SpeedLines at={h} cx={HERO_TABLE + 30} cy={FLOOR_Y - 300} color={INK} filter="url(#ink)" dur={18} />
					<Flash at={h} color="#FFF8E8" dur={10} />
				</React.Fragment>
			))}
			<Sequence from={TITLE_FROM} layout="none">
				<TitleCard word={WORD} line={TITLE_LINE} accent={TITLE_ACCENT} />
			</Sequence>
			<Hud />
			<Fibers />
			<Letterbox />
			{/* quiet charcoal fire under the whole kitchen */}
			<Sfx at={0} name="fire" volume={0.18} loop dur={TITLE_FROM} />
			{sounds.map((s, i) => (
				<Sfx key={i} at={s.at} name={s.name} volume={s.volume} loop={s.loop} dur={s.dur} />
			))}
		</AbsoluteFill>
	);
};
