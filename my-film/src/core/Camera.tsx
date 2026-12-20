import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export type Move = {from?: [number, number, number]; to?: [number, number, number]}; // [scale, x%, y%]

// A still painting brought to life: slow push / pan over the shot's length.
export const Painting: React.FC<{src: string; move?: Move; brightness?: number; blur?: number}> = ({src, move = {}, brightness = 1, blur = 0}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const [s0, x0, y0] = move.from ?? [1.05, 0, 0];
	const [s1, x1, y1] = move.to ?? [1.15, 0, 0];
	const t = interpolate(frame, [0, durationInFrames], [0, 1], {easing: Easing.inOut(Easing.sin), extrapolateRight: 'clamp'});
	const s = s0 + (s1 - s0) * t;
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: 'black'}}>
			<Img
				src={staticFile(src)}
				style={{
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					transform: `scale(${s}) translate(${x0 + (x1 - x0) * t}%, ${y0 + (y1 - y0) * t}%)`,
					filter: `brightness(${brightness}) blur(${blur}px)`,
				}}
			/>
		</AbsoluteFill>
	);
};

// Camera for drawn scenes: layers further away (depth > 1) move less than near ones.
export const useCam = (from: [number, number, number], to: [number, number, number]) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const t = interpolate(frame, [0, durationInFrames], [0, 1], {easing: Easing.inOut(Easing.sin), extrapolateRight: 'clamp'});
	return {zoom: from[0] + (to[0] - from[0]) * t, x: from[1] + (to[1] - from[1]) * t, y: from[2] + (to[2] - from[2]) * t};
};

export const Layer: React.FC<{cam: {zoom: number; x: number; y: number}; depth: number; blur?: number; children: React.ReactNode}> = ({
	cam,
	depth,
	blur = 0,
	children,
}) => {
	const k = 1 / depth;
	const z = 1 + (cam.zoom - 1) * k;
	return (
		<AbsoluteFill
			style={{
				transform: `translate(${-cam.x * k}px, ${-cam.y * k}px) scale(${z})`,
				transformOrigin: '50% 55%',
				filter: blur ? `blur(${blur}px)` : undefined,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};
