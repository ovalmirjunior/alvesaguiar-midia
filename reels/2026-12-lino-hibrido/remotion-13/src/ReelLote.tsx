import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, Freeze, useCurrentFrame} from 'remotion';
// FACT: Webpack bundles only local rN static assets; no network assets are used.
declare const require: {context: (dir: string, recursive: boolean, pattern: RegExp) => {keys(): string[]; (key: string): any}};
const media = require.context('../../', true, /^\.\/r[1-9]\d*\/work\/static\/.*\.(mp4|ttf|woff2)$/);
const asset = (file: string): string => media('./' + file);
const TimelineContext = React.createContext<any>(null);
const useTL = () => React.useContext(TimelineContext);

const NAVY = '#1F3F6E', YEL = '#F2C14E', INK = '#10203a', WHITE = '#F2F4F7';
const SHADOW = 'rgba(16,32,58,0.86)', CARD_SHADOW = 'rgba(16,32,58,0.9)';
const W = 1080, H = 1920;
type Layers = 'all' | 'base';

// fonts from the kit (copied to the static folder by tools/prep.py); line-height = (ascent + descent) / em, measured with PIL,
// so the top of each text box is its ascender line, as PIL's default anchor in the r2 build.
const FONTS: [string, string, number][] = [
	['Pop', 'fonts/Poppins-Bold.ttf', 1.4],
	['News', 'fonts/newsreader-latin-500-normal.woff2', 1.0],
	['NewsI', 'fonts/newsreader-latin-400-italic.woff2', 1.0],
	['Hank', 'fonts/hanken-grotesk-latin-400-normal.woff2', 1.303],
];
const LH: Record<string, number> = Object.fromEntries(FONTS.map(([f, , lh]) => [f, lh]));
const useFonts = () => {
 const TL = useTL();
	const [handle] = useState(() => delayRender('fonts'));
	useEffect(() => {
		Promise.all(FONTS.map(([fam, file]) => new FontFace(fam, `url(${asset(`${TL.reel}/work/static/${file}`)})`).load()))
			.then((faces) => { faces.forEach((f) => document.fonts.add(f)); continueRender(handle); }).catch((error) => { console.error(error); throw error; });
	}, [handle]);
};

const T: React.FC<{x: number; y: number; size: number; color: string; font?: string; ls?: number; center?: boolean; width?: number; lh?: number; children: React.ReactNode}> =
	({x, y, size, color, font = 'Pop', ls = 0, center = false, width, lh, children}) => (
		<div style={{position: 'absolute', left: center ? 0 : x, top: y, width: center ? W : width, textAlign: center ? 'center' : 'left',
			fontFamily: font, fontSize: size, lineHeight: lh ? `${lh}px` : LH[font], color, letterSpacing: ls, whiteSpace: width ? 'normal' : 'nowrap'}}>{children}</div>
	);

const AAMark: React.FC<{size: number; color: string; sw: number}> = ({size, color, sw}) => (
	<svg width={size} height={size} viewBox="0 0 112 112" style={{display: 'block'}}>
		{[[[12, 96], [56, 14], [100, 96]], [[34, 96], [56, 54], [78, 96]], [[42, 80], [70, 80]]].map((pts, i) => (
			<polyline key={i} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
		))}
	</svg>
);

const ease = Easing.out(Easing.cubic);
const enter = (f: number, n = 5) => interpolate(f, [0, n], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});

// ---- picture track: zooms affect the picture only, in segment-local frames.
const Segment: React.FC<{seg: any; extra: number}> = ({seg}) => {
 const f = useCurrentFrame();
 if (seg.kind === 'endcard') return null;
 let scale = 1, originX = W / 2, originY = H / 2;
 const z = seg.zoomOut && f >= seg.zoomOut.from ? seg.zoomOut : seg.zoomIn;
 if (z) {
  const isOut = z === seg.zoomOut;
  scale = interpolate(f, isOut ? [z.from, z.to] : [0, z.frames - 1], [z.s0, z.s1], {
   extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
   easing: isOut ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
  });
  originX = z.originX; originY = z.originY;
 }
 return <AbsoluteFill style={{overflow: 'hidden'}}>
  <OffthreadVideo src={asset(seg.src)} trimBefore={seg.sourceInFrame} muted
   style={{width: W, height: H, transform: `scale(${scale})`, transformOrigin: `${originX}px ${originY}px`}} />
 </AbsoluteFill>;
};

// ---- overlays (assembly.md section 4)
const Bubble: React.FC<{bubble: any; cross: any}> = ({bubble, cross}) => {
	const f = useCurrentFrame(); const o = {bubble, cross}; const w = o.bubble.width;
	const k = enter(f, 4); const kc = o.cross ? enter(f - (o.cross.from - o.bubble.from), 4) : 0;
	const cx = o.cross?.cx ?? 50 + w + 4, cy = o.cross?.cy ?? 318;
	return (
		<AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: '50px 343px'}}>
			<div style={{position: 'absolute', left: 50, top: 278, width: w, height: 150, borderRadius: 34, background: SHADOW}} />
			<div style={{position: 'absolute', left: 50, top: 268, width: w, height: 150, borderRadius: 34, background: '#FFFFFF'}} />
			<T x={84} y={286} size={30} color="#6b7690">{o.bubble.label}</T>
			<T x={84} y={326} size={50} color={NAVY}>{o.bubble.text}</T>
			{o.cross && f >= o.cross.from - o.bubble.from ? (
				<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
					<g transform={`translate(${cx} ${cy}) scale(${0.6 + 0.4 * kc})`} opacity={kc}>
						<circle cx={0} cy={0} r={50} fill={o.cross.color} />
						<line x1={-20} y1={-20} x2={20} y2={20} stroke="#FFFFFF" strokeWidth={12} />
						<line x1={20} y1={-20} x2={-20} y2={20} stroke="#FFFFFF" strokeWidth={12} />
					</g>
				</svg>
			) : null}
		</AbsoluteFill>
	);
};

type CardT = {big: string; small: string; bigSize: number; smallSize: number; smallY: number; width: number;
    noEnter?: boolean; x?: number; top?: number; height?: number; lines?: [string, string, number, number][]};
const Card: React.FC<{c: CardT}> = ({c}) => {
	const f = useCurrentFrame(); const k = c.noEnter ? 1 : enter(f, 5); const x0 = (W - c.width) / 2;
    if (c.lines) {
        const x = c.x ?? x0, top = c.top ?? 268, height = c.height ?? 210;
        return (
            <AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: `${x + c.width / 2}px ${top + height / 2}px`}}>
                <div style={{position: 'absolute', left: x, top: top + 12, width: c.width, height, borderRadius: 30, background: CARD_SHADOW}} />
                <div style={{position: 'absolute', left: x, top, width: c.width, height, borderRadius: 30, background: NAVY}} />
                {c.lines.map(([text, color, size, y], i) => (
                    <div key={i} style={{position: 'absolute', left: x, top: y, width: c.width, textAlign: 'center',
                        fontFamily: 'Pop', fontSize: size, lineHeight: LH.Pop, color, letterSpacing: 0, whiteSpace: 'nowrap'}}>{text}</div>
                ))}
            </AbsoluteFill>
        );
    }
	return (
		<AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: '540px 379px'}}>
			<div style={{position: 'absolute', left: x0, top: 280, width: c.width, height: 210, borderRadius: 30, background: CARD_SHADOW}} />
			<div style={{position: 'absolute', left: x0, top: 268, width: c.width, height: 210, borderRadius: 30, background: NAVY}} />
			<T x={0} y={290} size={c.bigSize} color={YEL} center>{c.big}</T>
			<T x={0} y={c.smallY} size={c.smallSize} color={WHITE} center>{c.small}</T>
		</AbsoluteFill>
	);
};

// word captions (assembly.md 4.4): one word, speaker colour, INK outline 11 px (stroke 22 painted under the fill), bottom edge y 1590
const Captions: React.FC = () => {
	const TL = useTL(); const f = useCurrentFrame();
	const c = TL.captions.find((x: any) => x.from <= f && f < x.to);
	if (!c) return null;
	const col = (TL.colors as Record<string, string>)[c.spk];
	return (
		<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
			<text x={540} y={c.baseline} textAnchor="middle" fontFamily="Pop" fontSize={c.size} fill={col} stroke={INK} strokeWidth={22}
				strokeLinejoin="round" paintOrder="stroke">{c.w}</text>
		</svg>
	);
};

const Badge: React.FC = () => (
	<div style={{position: 'absolute', left: 60, top: 1556, width: 100, height: 100, opacity: 0.6}}>
		<div style={{position: 'absolute', left: 0, top: 0, width: 100, height: 100, borderRadius: 50, background: NAVY}} />
		<div style={{position: 'absolute', left: 21, top: 19}}><AAMark size={58} color={WHITE} sw={7} /></div>
	</div>
);

// end card (assembly.md 4.6), Reel A design; text blocks rise in, 3 frames apart
const DISC = 'Personagens e situação fictícios, criados para fins educativos. Conteúdo informativo. Não substitui a análise de um caso concreto.';
const EndCard: React.FC<{layers: Layers}> = ({layers}) => {
	const TL = useTL(); const f = useCurrentFrame(); const k = interpolate(f, [0, TL.end.fadeFrames], [0, 1], {extrapolateRight: 'clamp'});
	const rise = (i: number): React.CSSProperties => { const r = enter(f - TL.end.fadeFrames - 3 * i, 6); return {opacity: r, transform: `translateY(${10 * (1 - r)}px)`}; };
	return (
		<AbsoluteFill style={{backgroundColor: NAVY, opacity: k}}>
			{layers === 'all' ? (
				<>
					<AbsoluteFill style={rise(0)}>
						<div style={{position: 'absolute', left: 110, top: 318}}><AAMark size={56} color="#9DB4D6" sw={6} /></div>
						<T x={186} y={330} size={30} color="#FFFFFF" ls={2.5}>ALVES AGUIAR ADVOCACIA</T>
						<div style={{position: 'absolute', left: 110, top: 409, width: 290, height: 2, background: '#9DB4D6'}} />
					</AbsoluteFill>
					<AbsoluteFill style={rise(1)}>
						<T x={110} y={600} size={26} color={YEL} ls={2}>{TL.end.label}</T>
						<T x={110} y={660} size={TL.end.headlineSize} color="#FFFFFF" font="News">{TL.end.headline[0]}</T>
						<T x={110} y={784} size={TL.end.headlineSize} color="#FFFFFF" font="News">{TL.end.headline[1]}</T>
						<T x={110} y={908} size={TL.end.headlineSize} color={YEL} font="News">{TL.end.headline[2]}</T>
					</AbsoluteFill>
					<AbsoluteFill style={rise(2)}>
						<T x={110} y={1120} size={30} color="#C3CCDA" font="Hank" width={740} lh={38}>{DISC}</T>
						<T x={110} y={1370} size={52} color="#FFFFFF" font="NewsI">Valmir Aguiar</T>
						<T x={110} y={1440} size={26} color="#C3CCDA">OAB/CE 33.267</T>
						<T x={110} y={1510} size={26} color="#C3CCDA">alvesaguiar.adv.br</T>
					</AbsoluteFill>
				</>
			) : null}
		</AbsoluteFill>
	);
};

const ReelBody: React.FC<{layers: Layers}> = ({layers}) => {
 const TL = useTL(); useFonts(); const all = layers === 'all';
 const lastPic = TL.segments.filter((s:any) => s.kind !== 'endcard').slice(-1)[0];
 return <AbsoluteFill style={{backgroundColor:'#000'}}>
  {TL.segments.map((s:any) => <Sequence key={s.name} from={s.startFrame} durationInFrames={s.durFrames}><Segment seg={s} extra={0}/></Sequence>)}
  <Sequence from={TL.end.startFrame} durationInFrames={TL.end.fadeFrames}><Freeze frame={lastPic.durFrames-1}><Segment seg={lastPic} extra={0}/></Freeze></Sequence>
  {all && <>
   {(TL.bubbles ?? [TL.bubble]).map((b:any, i:number) => <Sequence key={i} from={b.from} durationInFrames={b.to-b.from} layout="none"><Bubble bubble={b} cross={i === 0 ? TL.cross : null}/></Sequence>)}
   {TL.cards.map((c:any) => <Sequence key={c.id} from={c.from} durationInFrames={c.to-c.from} layout="none"><Card c={c}/></Sequence>)}
   <Sequence from={TL.badge.from} durationInFrames={TL.badge.to-TL.badge.from} layout="none"><Badge/></Sequence><Captions/>
  </>}
  <Sequence from={TL.end.startFrame} durationInFrames={TL.end.durFrames}><EndCard layers={layers}/></Sequence>
 </AbsoluteFill>;
};
export const ReelLote: React.FC<{timeline:any;layers:Layers}> = ({timeline,layers}) => <TimelineContext.Provider value={timeline}><ReelBody layers={layers}/></TimelineContext.Provider>;

// FACT: The batch cover is a separate frame with only its two-line plate.
const CoverBody: React.FC = () => {
 const TL = useTL();
	useFonts();
	const c = TL.cover; const x0 = (W - c.width) / 2; const y0 = c.plateY;
	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			<OffthreadVideo src={asset(c.src)} trimBefore={c.frame} muted style={{width: W, height: H}} />
			<div style={{position: 'absolute', left: x0, top: y0 + 12, width: c.width, height: 308, borderRadius: 36, background: CARD_SHADOW}} />
			<div style={{position: 'absolute', left: x0, top: y0, width: c.width, height: 308, borderRadius: 36, background: NAVY}} />
			{c.lines.map(([line, col]: string[], i: number) => <T key={i} x={0} y={y0 + 20 + i * 136} size={c.size} color={col} center>{line}</T>)}
		</AbsoluteFill>
	);
};

export const CoverLote: React.FC<{timeline:any}> = ({timeline}) => <TimelineContext.Provider value={timeline}><CoverBody/></TimelineContext.Provider>;
