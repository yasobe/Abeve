import {Composition} from 'remotion';
import {TEST_DURATION, TestFilm} from './test/TestFilm';

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition id="TestFilm" component={TestFilm} durationInFrames={TEST_DURATION} fps={30} width={1920} height={1080} />
		</>
	);
};
