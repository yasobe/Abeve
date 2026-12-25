// Style option B: painted frames (made with Canva's image AI) brought to life in code:
// slow camera moves, flickering firelight, steam, embers, grain, captions.
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import '../../core/fonts';
import {Painting} from '../../core/Camera';
import {Captions} from '../../core/Captions';
import {FadeIn, flicker, Grain, Letterbox, Vignette} from '../../core/Grade';
import {Embers, Steam} from '../../core/Particles';
import {Narration} from '../../core/voice';
import {AgainTitle} from '../AgainTitle';
import {CUT_AGAIN, CUT_FACE, CUT_MASTER, cues, HIT, timing, WORD_ONE} from '../demo';
import {Sfx} from '../../core/Sfx';

const Lit: React.FC<{seed: number; children: React.ReactNode}> = ({seed, children}) => {
	const frame = useCurrentFrame();
	return <AbsoluteFill style={{filter: `brightness(${flicker(frame, seed, 0.07)})`}}>{children}</AbsoluteFill>;
};

export const PaintedDemo: React.FC = () => (
	<AbsoluteFill style={{background: 'black'}}>
		<Sequence durationInFrames={CUT_FACE}>
			<Lit seed={1}>
				<Painting src="paint/demo/wide.png" move={{from: [1.02, 0, 0], to: [1.14, -2, 1]}} />
			</Lit>
			<Steam x={1200} y={720} width={200} opacity={0.25} />
			<Embers area={[1000, 820, 400, 120]} count={14} />
		</Sequence>
		<Sequence from={CUT_FACE} durationInFrames={CUT_MASTER - CUT_FACE}>
			<Lit seed={2}>
				<Painting src="paint/demo/pan.png" move={{from: [1.15, 1, 0], to: [1.04, -1, 0]}} />
			</Lit>
			<Steam x={1050} y={650} width={500} count={14} opacity={0.3} scale={1.8} />
			<Embers area={[500, 850, 1300, 230]} count={26} rise={360} size={5} />
		</Sequence>
		<Sequence from={CUT_MASTER} durationInFrames={CUT_AGAIN - CUT_MASTER}>
			<Lit seed={3}>
				<Painting src="paint/demo/master.png" move={{from: [1.03, 0, 0], to: [1.16, 2, -1]}} />
			</Lit>
		</Sequence>
		<Sequence from={CUT_AGAIN}>
			<Painting src="paint/demo/face.png" move={{from: [1.1, 0, 0], to: [1.2, 0, 0]}} brightness={0.35} blur={2} />
			<AgainTitle hit={HIT - CUT_AGAIN} />
		</Sequence>
		<Vignette strength={0.6} />
		<Grain opacity={0.07} />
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
