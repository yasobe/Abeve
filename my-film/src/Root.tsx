import {Composition, Folder} from 'remotion';
import {Again, AGAIN_DURATION} from './archive/again/Again';
import {TEST_DURATION, TestChalk, TestFilm, TestInk, TestNeon, TestPaper, TestPixel} from './archive/test/TestFilm';
import {DEMO_DURATION} from './styles/demo';
import {AgainFilm, DURATION as AGAIN_TEST_DURATION} from './films/again/AgainFilm';
import {DrawnDemo} from './archive/styles/drawn/DrawnDemo';
import {PaintedDemo} from './styles/painted/PaintedDemo';

const tests = [
	['TestFilm', TestFilm],
	['TestPixel', TestPixel],
	['TestPaper', TestPaper],
	['TestChalk', TestChalk],
	['TestNeon', TestNeon],
	['TestInk', TestInk],
] as const;

const HD = {fps: 30, width: 1920, height: 1080} as const;

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Folder name="Films">
				<Composition id="AgainTest30" component={AgainFilm} durationInFrames={AGAIN_TEST_DURATION} {...HD} />
			</Folder>
			<Folder name="StyleTest">
				<Composition id="OptionPainted" component={PaintedDemo} durationInFrames={DEMO_DURATION} {...HD} />
			</Folder>
			<Folder name="Archive">
				<Composition id="OptionDrawn" component={DrawnDemo} durationInFrames={DEMO_DURATION} {...HD} />
				<Composition id="Again" component={Again} durationInFrames={AGAIN_DURATION} {...HD} />
				{tests.map(([id, component]) => (
					<Composition key={id} id={id} component={component} durationInFrames={TEST_DURATION} {...HD} />
				))}
			</Folder>
		</>
	);
};
