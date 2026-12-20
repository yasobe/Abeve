import {Composition, Folder} from 'remotion';
import {TEST_DURATION, TestChalk, TestFilm, TestInk, TestNeon, TestPaper, TestPixel} from './test/TestFilm';

const tests = [
	['TestFilm', TestFilm],
	['TestPixel', TestPixel],
	['TestPaper', TestPaper],
	['TestChalk', TestChalk],
	['TestNeon', TestNeon],
	['TestInk', TestInk],
] as const;

export const RemotionRoot: React.FC = () => {
	return (
		<Folder name="StyleTests">
			{tests.map(([id, component]) => (
				<Composition key={id} id={id} component={component} durationInFrames={TEST_DURATION} fps={30} width={1920} height={1080} />
			))}
		</Folder>
	);
};
