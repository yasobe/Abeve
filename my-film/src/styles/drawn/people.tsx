// Drawn people with depth: side-profile heads and bodies built from shaded SVG shapes.
// Light comes from the front-right (the stove's fire) unless `light` says otherwise.

export type Look = {
	skin: [string, string, string]; // shadow, mid, lit
	hair: string;
	hairLight: string;
	robe: [string, string]; // shadow, lit
	inner: string; // under-robe collar
	headband?: string;
	grey?: boolean; // older: grey hair, lines
};

export const APPRENTICE: Look = {
	skin: ['#6E4028', '#B87A52', '#F0B98C'],
	hair: '#120C0A',
	hairLight: '#4A3426',
	robe: ['#0E1424', '#2C3A5E'],
	inner: '#D9CDB8',
	headband: '#EFE6D6',
};

export const MASTER: Look = {
	skin: ['#5E3824', '#A06A48', '#DDA47C'],
	hair: '#8E8A84',
	hairLight: '#D8D2C8',
	robe: ['#151515', '#3C3A38'],
	inner: '#BFB4A2',
	grey: true,
};

export type Face = {
	brow?: number; // -1 sad/worried .. 0 neutral .. 1 angry/stern
	lid?: number; // 0 open .. 1 closed
	lookY?: number; // -1 up .. 1 down
	mouth?: number; // -1 frown .. 1 smile
	open?: number; // mouth open 0..1
};

const HEAD = `M -10 95 C -60 95 -98 60 -100 0 C -102 -70 -60 -125 0 -125 C 50 -125 72 -90 74 -45 L 80 -30
C 78 -20 76 -14 80 -5 L 102 14 C 104 20 96 25 86 25 C 84 30 84 34 88 40 C 90 44 85 47 80 48
C 86 52 86 58 80 62 C 76 66 74 72 80 84 C 78 96 60 104 40 104 C 20 104 5 100 -10 95 Z`;

/** A head in profile facing right, centred near (0,0), about 230 units tall. */
export const Head: React.FC<{id: string; look: Look; face?: Face; light?: number}> = ({id, look, face = {}, light = 1}) => {
	const {brow = 0, lid = 0, lookY = 0, mouth = 0, open = 0} = face;
	const [sk0, sk1, sk2] = look.skin;
	const lidY = -27 + lid * 10 + Math.max(0, lookY) * 3;
	return (
		<g>
			<defs>
				<linearGradient id={`${id}-skin`} x1="0" x2="1" y1="0.2" y2="0">
					<stop offset="0" stopColor={sk0} />
					<stop offset="0.55" stopColor={sk1} />
					<stop offset="1" stopColor={sk2} />
				</linearGradient>
				<radialGradient id={`${id}-rim`} cx="0.95" cy="0.55" r="0.5">
					<stop offset="0" stopColor="#FFD9A0" stopOpacity={0.55 * light} />
					<stop offset="1" stopColor="#FFD9A0" stopOpacity={0} />
				</radialGradient>
				<linearGradient id={`${id}-hair`} x1="0" x2="1" y1="0" y2="0">
					<stop offset="0" stopColor={look.hair} />
					<stop offset="1" stopColor={look.hairLight} />
				</linearGradient>
				<filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation="10" />
				</filter>
				<clipPath id={`${id}-clip`}>
					<path d={HEAD} />
				</clipPath>
			</defs>
			{/* neck */}
			<path d="M -62 70 C -60 110 -58 130 -66 150 L 34 150 C 28 130 26 110 30 92 Z" fill={sk0} />
			<path d="M 0 96 C 10 120 22 135 30 150 L 34 150 C 28 130 26 110 30 92 Z" fill={sk1} opacity={0.7} />
			{/* head */}
			<path d={HEAD} fill={`url(#${id}-skin)`} />
			<g clipPath={`url(#${id}-clip)`}>
				<rect x="-110" y="-130" width="230" height="240" fill={`url(#${id}-rim)`} />
				{/* cheek and jaw shading */}
				<g filter={`url(#${id}-soft)`}>
					<ellipse cx="-10" cy="60" rx="50" ry="40" fill={sk0} opacity={0.35} />
					<ellipse cx="50" cy="22" rx="20" ry="14" fill="#E0846A" opacity={0.25} />
					<ellipse cx="55" cy="-62" rx="30" ry="18" fill="#FFE2BE" opacity={0.25 * light} />
				</g>
				{look.grey ? (
					<g stroke={sk0} strokeWidth={2.2} fill="none" opacity={0.75} strokeLinecap="round">
						<path d="M 40 -58 Q 55 -62 68 -58" />
						<path d="M 38 -50 Q 52 -53 64 -50" />
						<path d="M 70 4 Q 62 30 70 50" />
						<path d="M 34 -8 Q 30 0 34 6" />
						<path d="M 26 64 Q 40 80 62 82" opacity={0.6} />
					</g>
				) : null}
				{look.grey ? <path d="M 20 70 C 40 100 70 100 82 80 L 82 110 L 10 110 Z" fill={look.hairLight} opacity={0.35} /> : null}
			</g>
			{/* ear */}
			<ellipse cx="-28" cy="8" rx="15" ry="24" fill={sk1} />
			<path d="M -24 -6 C -36 0 -36 18 -26 24" stroke={sk0} strokeWidth={3} fill="none" />
			{/* hair */}
			{look.grey ? (
				<path
					d="M -104 20 C -116 -80 -50 -140 10 -132 C 46 -128 64 -108 64 -86 C 30 -100 -10 -94 -36 -74 C -48 -50 -52 -24 -58 -4 C -66 18 -88 34 -104 20 Z"
					fill={`url(#${id}-hair)`}
				/>
			) : (
				<path
					d="M -106 14 C -114 -86 -52 -142 12 -134 C 52 -130 72 -104 68 -74 C 40 -88 2 -84 -30 -64 C -44 -36 -50 -12 -58 6 C -68 24 -92 32 -106 14 Z"
					fill={`url(#${id}-hair)`}
				/>
			)}
			{look.grey ? <ellipse cx="-70" cy="-110" rx="26" ry="20" fill={`url(#${id}-hair)`} /> : null}
			{look.headband ? (
				<g>
					<path d="M -104 -42 L 70 -80 L 74 -56 L -100 -14 Z" fill={look.headband} />
					<path d="M -100 -14 L 74 -56 L 74 -52 L -100 -8 Z" fill="#000" opacity={0.18} />
					<path d="M -104 -30 C -130 -20 -140 0 -150 24 L -136 26 C -128 8 -118 -6 -100 -14 Z" fill={look.headband} />
					<path d="M -104 -34 C -126 -44 -144 -40 -160 -26 L -150 -14 C -136 -26 -120 -28 -102 -22 Z" fill="#CFC4B2" />
				</g>
			) : null}
			{/* eye */}
			<path d="M 40 -22 Q 53 -31 66 -21 Q 53 -14 40 -22 Z" fill="#EDE3D6" />
			<circle cx={58} cy={-21 + lookY * 2} r={5.5} fill="#1A110C" />
			<circle cx={59.5} cy={-23 + lookY * 2} r={1.6} fill="#fff" opacity={0.85} />
			{/* upper lid (closes over the eye) */}
			<path d={`M 38 -24 Q 53 ${lidY - 8} 68 -22 L 68 -34 L 38 -34 Z`} fill={sk1} />
			<path d={`M 38 -24 Q 53 ${lidY - 8} 68 -22`} stroke="#1A110C" strokeWidth={3.2} fill="none" strokeLinecap="round" />
			{/* brow */}
			<g transform={`rotate(${brow * 10} 52 -42) translate(0 ${brow * 4 - Math.max(0, -brow) * 4})`}>
				<path d="M 32 -40 Q 50 -48 70 -42" stroke={look.grey ? look.hairLight : look.hair} strokeWidth={look.grey ? 7 : 6} fill="none" strokeLinecap="round" />
			</g>
			{/* mouth */}
			<path d={`M 64 ${48 - mouth * 2} Q 74 ${48 + mouth * 3 + open * 6} 82 ${48 - mouth * 1}`} stroke="#4A2418" strokeWidth={3} fill="none" strokeLinecap="round" />
			{open > 0.05 ? <ellipse cx={76} cy={50 + open * 3} rx={6} ry={open * 6} fill="#2A120C" /> : null}
			{/* nostril */}
			<path d="M 86 18 Q 90 21 94 19" stroke={sk0} strokeWidth={2.5} fill="none" strokeLinecap="round" />
		</g>
	);
};

/** Upper body in a wrapped robe, under a Head at (0,0). arm: 0..1 rolling motion of the right arm. */
export const Body: React.FC<{id: string; look: Look; arm?: number; holding?: 'pan' | 'none'}> = ({id, look, arm = 0, holding = 'none'}) => {
	const [r0, r1] = look.robe;
	const [sk0, sk1] = look.skin;
	const ex = 120 + arm * 10;
	const ey = 360 - arm * 8;
	const hx = 250 + arm * 26;
	const hy = 330 - arm * 22;
	return (
		<g transform="translate(0 -60)">
			<defs>
				<linearGradient id={`${id}-robe`} x1="0" x2="1" y1="0" y2="0">
					<stop offset="0" stopColor={r0} />
					<stop offset="1" stopColor={r1} />
				</linearGradient>
			</defs>
			{/* torso */}
			<path d="M -120 210 C -60 175 40 172 90 196 C 130 240 140 380 130 560 L -150 560 C -160 420 -160 280 -120 210 Z" fill={`url(#${id}-robe)`} />
			{/* collar */}
			<path d="M -40 188 C -10 250 20 300 40 360 L 58 352 C 40 290 20 240 4 184 Z" fill={look.inner} />
			<path d="M 4 184 C 30 230 60 250 90 260 L 92 240 C 62 230 40 210 30 186 Z" fill={r0} opacity={0.6} />
			{/* folds */}
			<g stroke={r0} strokeWidth={6} fill="none" opacity={0.65} strokeLinecap="round">
				<path d="M -90 300 C -96 380 -94 460 -100 540" />
				<path d="M 70 380 C 64 440 70 500 66 550" />
				<path d="M -30 420 C -20 470 -30 520 -24 556" />
			</g>
			{/* back arm hint */}
			<path d="M -130 240 C -170 320 -160 420 -120 480" stroke={r0} strokeWidth={40} fill="none" strokeLinecap="round" />
			{/* front arm: wide sleeve then forearm */}
			<path d={`M 40 220 C 90 260 ${ex + 10} ${ey - 60} ${ex} ${ey}`} stroke={r1} strokeWidth={78} fill="none" strokeLinecap="round" />
			<path d={`M 40 220 C 90 260 ${ex + 10} ${ey - 60} ${ex} ${ey}`} stroke={r0} strokeWidth={78} fill="none" strokeLinecap="round" opacity={0.45} transform="translate(-6 8)" />
			<path d={`M ${ex} ${ey} Q ${(ex + hx) / 2} ${ey + 4} ${hx} ${hy}`} stroke={sk1} strokeWidth={34} fill="none" strokeLinecap="round" />
			<path d={`M ${ex} ${ey + 10} Q ${(ex + hx) / 2} ${ey + 14} ${hx} ${hy + 10}`} stroke={sk0} strokeWidth={10} fill="none" strokeLinecap="round" opacity={0.5} />
			{/* sleeve cuff */}
			<ellipse cx={ex + 4} cy={ey} rx={30} ry={42} fill={r1} transform={`rotate(-20 ${ex} ${ey})`} />
			{holding === 'pan' ? <Pan x={hx} y={hy} tilt={-6 + arm * 10} /> : null}
			{/* hand */}
			<ellipse cx={hx} cy={hy} rx={24} ry={20} fill={sk1} />
			<path d={`M ${hx - 10} ${hy - 14} q 18 -4 26 8`} stroke={sk0} strokeWidth={3} fill="none" opacity={0.7} />
		</g>
	);
};

/** Square tamagoyaki pan, handle starting at (x,y). */
export const Pan: React.FC<{x: number; y: number; tilt?: number}> = ({x, y, tilt = 0}) => (
	<g transform={`rotate(${tilt} ${x} ${y})`}>
		<rect x={x - 6} y={y - 7} width={120} height={14} rx={6} fill="#3B2A1C" />
		<path d={`M ${x + 110} ${y - 14} L ${x + 330} ${y - 14} L ${x + 316} ${y + 26} L ${x + 124} ${y + 26} Z`} fill="#2A2522" />
		<path d={`M ${x + 110} ${y - 14} L ${x + 330} ${y - 14}`} stroke="#8C847C" strokeWidth={4} />
		<path d={`M ${x + 150} ${y - 16} Q ${x + 200} ${y - 34} ${x + 260} ${y - 18}`} fill="#F2C14E" />
		<path d={`M ${x + 150} ${y - 16} Q ${x + 200} ${y - 30} ${x + 260} ${y - 18}`} stroke="#FFE7A0" strokeWidth={3} fill="none" />
	</g>
);
