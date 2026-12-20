import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Figure, Skin} from '../shared/Figure';
import {DayCounter, Flash, Letterbox, Narrator, RepPop, ShadowLine, SpeedLines} from '../shared/Hud';
import {FLOOR_Y, H, W} from '../shared/theme';
import {Soundtrack} from './Soundtrack';
import {DAY_AT, getState, HERO_X, IMPACT, LAMP_X, NARRATION, REPS, SceneState, SHADOW_TEXT, SHADOW_X} from './timeline';

// Everything that makes an art style. The story, timing and sound never change.
export type Look = {
	defs?: (frame: number) => React.ReactNode; // SVG <filter>s etc. (shared by every svg via a hidden svg)
	background: (frame: number, s: SceneState) => React.ReactNode; // HTML/SVG layer behind the scene
	floor: (frame: number) => React.ReactNode; // inside the scene svg
	lamp: (on: number, frame: number) => React.ReactNode; // inside the scene svg
	lights: (s: SceneState, frame: number) => React.ReactNode; // HTML layer over the scene
	heroSkin: Skin;
	shadowSkin: Skin;
	reflection?: boolean; // wet-floor mirror image of the figures
	lightsBehind?: boolean; // draw the light pool behind the figures (keeps dark outlines crisp)
	overlay?: (frame: number) => React.ReactNode; // grain, scanlines, vignette, on top of the scene
	sceneFilter?: string; // CSS filter on the whole scene (e.g. pixelation)
	hudFilter?: string; // CSS filter on the text layer
	text: {
		narrator?: React.CSSProperties;
		day?: React.CSSProperties;
		shadow?: React.CSSProperties;
		rep?: React.CSSProperties;
	};
	speedColor?: string;
	speedFilter?: string;
	flashColor?: string;
};

export const StyledScene: React.FC<{look: Look}> = ({look}) => {
	const frame = useCurrentFrame();
	const s = getState(frame);
	const {hero, shadow} = s;

	const figures = (
		<>
			{shadow.visible ? (
				<Figure
					variant="shadow"
					pose={shadow.pose}
					x={shadow.x}
					y={FLOOR_Y}
					flip
					scale={shadow.scale}
					sy={shadow.sy}
					sx={shadow.sx}
					opacity={shadow.opacity}
					glow={shadow.glow}
					skin={look.shadowSkin}
				/>
			) : null}
			<Figure pose={hero.pose} x={HERO_X} y={FLOOR_Y + hero.y} sx={hero.sx} sy={hero.sy} frame={frame} skin={look.heroSkin} />
		</>
	);

	return (
		<AbsoluteFill style={{background: '#000'}}>
			{/* filter definitions, referenced by url(#id) from svg and CSS */}
			<svg width={0} height={0} style={{position: 'absolute'}}>
				<defs>{look.defs?.(frame)}</defs>
			</svg>

			<AbsoluteFill style={{filter: look.sceneFilter}}>
				<AbsoluteFill style={{transform: `scale(${s.push})`, transformOrigin: '1100px 620px'}}>
					{look.background(frame, s)}
					{look.lightsBehind ? look.lights(s, frame) : null}
					<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
						{look.floor(frame)}
						{look.lamp(s.lampOn, frame)}
						{look.reflection ? (
							<g transform={`translate(0 ${FLOOR_Y * 2}) scale(1 -1)`} opacity={0.22} filter="url(#reflectBlur)">
								{figures}
							</g>
						) : null}
						{figures}
					</svg>
					{look.lightsBehind ? null : look.lights(s, frame)}
				</AbsoluteFill>

				<SpeedLines at={IMPACT} cx={HERO_X} cy={FLOOR_Y - 160} color={look.speedColor} filter={look.speedFilter} />
				{look.overlay?.(frame)}
				<Flash at={IMPACT} color={look.flashColor} />
			</AbsoluteFill>

			<AbsoluteFill style={{filter: look.hudFilter}}>
				{REPS.map((r, i) => (
					<RepPop key={r} n={i + 1} at={r + 26} x={HERO_X + 190} y={FLOOR_Y - 430} style={look.text.rep} />
				))}
				<DayCounter day={1} changedAt={DAY_AT} style={look.text.day} />
				<Narrator lines={NARRATION} style={look.text.narrator} />
				<ShadowLine {...SHADOW_TEXT} x={SHADOW_X + 110} y={FLOOR_Y - 520} style={look.text.shadow} />
			</AbsoluteFill>

			<AbsoluteFill style={{background: '#000', opacity: s.fadeOut}} />
			<Letterbox />
			<Soundtrack />
		</AbsoluteFill>
	);
};

export {HERO_X, LAMP_X, SHADOW_X};
