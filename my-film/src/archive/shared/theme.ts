import {continueRender, delayRender, staticFile} from 'remotion';

// Comic Neue (SIL Open Font License) is stored in public/fonts so renders never need the internet.
export const FONT = 'Comic Neue';
if (typeof document !== 'undefined') {
	const handle = delayRender('Loading Comic Neue');
	Promise.all(
		(['400', '700'] as const).map((w) =>
			new FontFace(FONT, `url(${staticFile(`fonts/ComicNeue-${w}.woff2`)}) format('woff2')`, {weight: w}).load().then((f) => {
				document.fonts.add(f);
			}),
		),
	).then(() => continueRender(handle));
}

export const C = {
	hero: '#F2A33A',
	heroDark: '#C97F1E',
	accent: '#3DDCFF',
	bg: '#07080B',
	floor: '#4A4D55',
	outline: '#8A8D96',
	propFill: '#101217',
	face: '#1A1206',
	white: '#FFFFFF',
	headband: '#E5383B',
};

export const W = 1920;
export const H = 1080;
export const FLOOR_Y = 820;
export const BAR = 56; // letterbox bar height
