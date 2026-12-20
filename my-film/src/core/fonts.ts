import {continueRender, delayRender, staticFile} from 'remotion';

// Fonts are stored in public/fonts (SIL Open Font License) so renders never need the internet.
export const TITLE_FONT = 'Cinzel';
export const CAPTION_FONT = 'Inter';

const faces: [string, string, number][] = [
	['Cinzel', 'Cinzel-500', 500],
	['Cinzel', 'Cinzel-700', 700],
	['Inter', 'Inter-600', 600],
	['Inter', 'Inter-800', 800],
];

if (typeof document !== 'undefined') {
	const h = delayRender('Loading fonts');
	Promise.all(
		faces.map(([family, file, weight]) =>
			new FontFace(family, `url(${staticFile(`fonts/${file}.woff2`)}) format('woff2')`, {weight: String(weight)}).load().then((f) => {
				document.fonts.add(f);
			}),
		),
	).then(() => continueRender(h));
}
