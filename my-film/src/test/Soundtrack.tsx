import React from 'react';
import {Sfx} from '../shared/Props';
import {IMPACT, REPS, SHADOW_IN, SLAM} from './timeline';

// Sound effects for the test scene: all synthesized in code (scripts/make-sfx.mjs).
export const Soundtrack: React.FC = () => (
	<>
		<Sfx at={8} name="click" volume={0.8} />
		<Sfx at={10} name="hum" volume={0.35} loop dur={290} />
		<Sfx at={16} name="pop" volume={0.35} />
		<Sfx at={22} name="blip" />
		{REPS.map((s) => (
			<React.Fragment key={s}>
				<Sfx at={s + 8} name="whoosh" volume={0.7} />
				<Sfx at={s + 26} name="thud" volume={0.8} />
				<Sfx at={s + 27} name="pop" volume={0.6} />
			</React.Fragment>
		))}
		<Sfx at={SHADOW_IN - 2} name="drone" volume={0.8} />
		<Sfx at={SHADOW_IN + 20} name="shadowTalk" volume={0.9} />
		<Sfx at={SLAM + 9} name="whoosh" volume={1} />
		<Sfx at={IMPACT} name="boom" volume={1} />
		<Sfx at={IMPACT + 6} name="blip" />
	</>
);
