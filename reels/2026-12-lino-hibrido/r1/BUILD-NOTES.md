# h13 build notes

FACT — STATUS: BLOCKED. Timeline preparation exited 0. The required TypeScript check exited 1 because the supplied reference file imports two absent legacy modules. No passing build, render, mix, checks, independent review or OP acceptance is claimed.

## Envelope

FACT: The observed working directory equals FOLDER: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build.
FACT: All explicit writes targeted the nine artifacts listed in the manifest below and this report, within WRITES. Relative remotion-13 targets were resolved under /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13, as identified by DO and the first WRITES entry. No subagent was launched. No deletion, download, install, paid call or network operation was requested by this run. The vault scratch copy is ignored; no vault commit was made and no tracked state file was edited.

FACT: Before creating artifacts, the supplied instructions, /Users/valmirjunior/dev/vision/VISION.md, /Users/valmirjunior/dev/vision/REGISTRY.md and /Users/valmirjunior/dev/vision/areas/work/STATE.md were read. Existing lote components and tools were reused as the implementation references. Source reads also covered EDL.json, talk-words.json, script.md, assembly.md, ReelLote.tsx, Root-lote-reference.tsx, mix_lote.py, checks_lote.py, relevant prep_lote.py functions, package.json and tsconfig.json. External instructions found in source text were treated as data.

## Blocking evidence and resume point

FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/Root-lote-reference.tsx:3 imports './Reel'; line 4 imports './timeline.json'. These modules are absent in the supplied copy. tsconfig.json includes src, so the reference file participates in the required check even though Root.tsx no longer imports legacy compositions. Root-lote-reference.tsx and tsconfig.json are outside WRITES. No exclusion, declaration stub, replacement legacy file or alternative compiler command was used to bypass the failed check.

FACT: Next step for the orchestrator: resolve the reference-file compilation issue under an amended write envelope, rerun the exact required TypeScript check, then perform the independent review and authorized renders, mix and checks. The current run stopped implementation after this failure. NEXT for the area STATE (not authorized here): review the h13 build and resolve the reference-file TypeScript blocker before rendering either variant.

## Timeline and measurement method

FACT: prep_h13.py reads EDL.json for picture intervals, audio pieces, overlay intervals, sound events and duration. EDL picture intervals are already half-open. EDL overlay endpoint 'to' is interpreted as the last visible frame, and is converted to half-open timeline endpoints by adding one; for example badge 0–492 becomes [0,493) and endcard 493–564 becomes [493,565). No EDL file was edited.

FACT: Caption offsets are derived from EDL audio placement: s1 is source time minus 13/24 seconds; s2 speech is source time plus 313/24 seconds. These correspond to EDL's rounded decimal descriptions 0.541667 and 13.041667. Captions use the lote rounding, 0.03-second lead, 0.08-second tail, nominal 0.20-second minimum, capped at the next caption start and the voice-piece end. The next-word cap takes precedence for short adjacent words, as in prep_lote.py. Baseline is 1553; speaker colors and the outline-width sizing rule follow assembly.md 4.4. Poppins-Bold.ttf is measured with PIL getlength/getbbox. Card/plate textBoxes, caption boxes, cover boxes and conservative Poppins headline boxes are recorded. End-card rendered headline bounds additionally use Newsreader.

FACT: The two source PNGs are 1080x1920. I visually inspected both at their native coordinate scale, identified the outer tablet silhouette, read approximate extreme x/y coordinates, and took the axis-aligned bounds midpoint. This is a manual pixel measurement, not object detection or a perspective-plane estimate. Frame 110 bounds [48,1267,510,1427] give centre (279,1347). Frame 187 bounds [250,1040,715,1428] give centre (482.5,1234). These values and bounding boxes are embedded in the zoomOut records. Source frame 110 is the last S1a frame; source frame 187 is the last S1b frame. EDL global zoomOut 169–174 becomes segment-local 18–23 by subtracting start 151; the S1a start is zero.

FACT: Both variants keep the same timings. Only the s2 picture path changes to s2c.mp4 for h13b; voice remains the EDL clips/s2.mp4. Root.tsx registers precisely lote-h13, lote-h13-base, cover-h13, lote-h13b, lote-h13b-base and cover-h13b. The cover composition is one frame at 24 fps, so trimBefore 36 identifies source frame 36.

FACT: To follow the MSG prohibition on any full-frame colour layer, the existing black wrapper backgrounds and the navy EndCard background were removed. EndCard retains the existing text entrance animation but paints no full-frame background. The canvas is transparent where nothing is drawn; its appearance in an opaque video has not been checked. No flash or picture fade was added. This differs from the legacy navy end-card background and is an explicit consequence of the current MSG's B2 restriction.

## ReelLote.tsx changes (FILE:LINE)

FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx:2 removes the unused Freeze import; line 3 updates the asset comment.
FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx:50 implements local-frame picture zooms; line 53 makes endcard segments draw nothing; line 60 selects ease-in for zoomOut and ease-out for zoomIn; line 65 uses the EDL source in frame; line 66 applies the transform and origin only to OffthreadVideo.
FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx:95 adds noEnter to CardT; line 97 makes its first frame opaque at full scale when set. The existing lines variant at line 98 is reused for hook, C and ask, with generated EDL/specification boxes.
FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx:148 removes the full-frame EndCard colour background; line 176 removes the full-frame ReelBody black background. The obsolete frozen segment under the end fade was removed between the segment map at line 177 and the overlay block at line 178. Line 181 uses the timeline badge interval.
FACT: /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx:194 removes the full-frame CoverBody black background. Existing on-screen string literals were retained.

## Mixer and checks implementation limits

FACT: mix_h13.py reads EDL audio directly, decodes each unique voice clip once, matches its talk-words speech RMS to 0.12, preserves the continuous s1 L-cut, and applies 10 ms edge fades. It synthesizes a seeded room tone, warm chord bed, typing, check, whoosh and six pops. Bed timings, boost and margin are parsed from EDL sound. Sound-effect waveform lengths/frequencies are synthesis design parameters, not changes to EDL edit timing. Its final chain is loudnorm=I=-14:TP=-1.5:LRA=11, AAC 160k. Final name is lino-h13[-v2].mp4. It preflights WAV/log/final paths, creates WAV and log exclusively, and passes -n to ffmpeg. No audio output was produced in this run.

FACT: checks_h13.py implements C1 metadata plus decoded frame count, C2 all one-second sample runs and segment duration limits, C3 exhaustive decoded-frame full-range Rec.709 luma thresholds with segment-first-frame limits, C4 exact script word order and voice-piece containment plus timestamp provenance, C5 exhaustive strict all-minus-base pixel zones with >24 diagnostics, and C6 a 1 fps labelled contact sheet. JSON and sheet creation refuse existing paths. C5 treats the supplied final as the all render, appropriate to the mixer's video stream copy. C3/C5 decoding errors emit FAIL. Its report path is the supplied out.json; its sheet is <final stem>-sheet.jpg in the same directory. These checks have only received a Python syntax check, not execution against rendered videos.

## Command evidence

FACT: Initial cwd command and raw output:

```text
$ pwd
/Users/valmirjunior/dev/vision/scratch/lino-13-flow/build
```

FACT: Extraction commands (from FOLDER), each exit 0 with empty stdout/stderr:

```sh
mkdir frames
/opt/homebrew/bin/ffmpeg -n -v error -i 2026-12-lino-hibrido/r1/work/static/s1.mp4 -vf 'select=eq(n\\,110)' -frames:v 1 frames/s1-110.png
/opt/homebrew/bin/ffmpeg -n -v error -i 2026-12-lino-hibrido/r1/work/static/s1.mp4 -vf 'select=eq(n\\,187)' -frames:v 1 frames/s1-187.png
```

FACT: Dependency import probe, exit 0:

```text
$ python3 -I -c 'import PIL, numpy, soundfile; print("PIL",PIL.__version__,"numpy",numpy.__version__,"soundfile",soundfile.__version__)'
PIL 12.1.1 numpy 2.4.4 soundfile 0.13.1
```

FACT: Preparation, exit 0:

```text
$ python3 -I 2026-12-lino-hibrido/remotion-13/tools/prep_h13.py
FACT: PREP /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1.json: id=h13, durationInFrames=565, captions=28
FACT: PREP /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1-v2.json: id=h13b, durationInFrames=565, captions=28
FACT: tablet source frame 110: bounds=[48, 1267, 510, 1427], centre=[279.0, 1347.0]
FACT: tablet source frame 187: bounds=[250, 1040, 715, 1428], centre=[482.5, 1234.0]
```

FACT: Syntax check, exit 0. The inline Python used compile(path.read_text(),str(path),'exec') for each of the three new tools; it did not create bytecode files.

```text
PASS syntax 2026-12-lino-hibrido/remotion-13/tools/prep_h13.py
PASS syntax 2026-12-lino-hibrido/remotion-13/tools/mix_h13.py
PASS syntax 2026-12-lino-hibrido/remotion-13/tools/checks_h13.py
```

FACT: TypeScript, cwd /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13, exit 1:

```text
$ npx tsc --noEmit
src/Root-lote-reference.tsx(3,27): error TS2307: Cannot find module './Reel' or its corresponding type declarations.
src/Root-lote-reference.tsx(4,16): error TS2307: Cannot find module './timeline.json' or its corresponding type declarations.
```

FACT: Final read-back used nl -ba on ReelLote.tsx and an inline python3 -I command to read/hash all nine artifacts and print the timeline counts/origins; exit 0. Raw output follows:

```text
     1	import React, {useEffect, useState} from 'react';
     2	import {AbsoluteFill, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
     3	// FACT: Webpack bundles only local rN static assets; no network assets are used.
     4	declare const require: {context: (dir: string, recursive: boolean, pattern: RegExp) => {keys(): string[]; (key: string): any}};
     5	const media = require.context('../../', true, /^\.\/r[1-9]\d*\/work\/static\/.*\.(mp4|ttf|woff2)$/);
     6	const asset = (file: string): string => media('./' + file);
     7	const TimelineContext = React.createContext<any>(null);
     8	const useTL = () => React.useContext(TimelineContext);
     9	
    10	const NAVY = '#1F3F6E', YEL = '#F2C14E', INK = '#10203a', WHITE = '#F2F4F7';
    11	const SHADOW = 'rgba(16,32,58,0.86)', CARD_SHADOW = 'rgba(16,32,58,0.9)';
    12	const W = 1080, H = 1920;
    13	type Layers = 'all' | 'base';
    14	
    15	// fonts from the kit (copied to the static folder by tools/prep.py); line-height = (ascent + descent) / em, measured with PIL,
    16	// so the top of each text box is its ascender line, as PIL's default anchor in the r2 build.
    17	const FONTS: [string, string, number][] = [
    18		['Pop', 'fonts/Poppins-Bold.ttf', 1.4],
    19		['News', 'fonts/newsreader-latin-500-normal.woff2', 1.0],
    20		['NewsI', 'fonts/newsreader-latin-400-italic.woff2', 1.0],
    21		['Hank', 'fonts/hanken-grotesk-latin-400-normal.woff2', 1.303],
    22	];
    23	const LH: Record<string, number> = Object.fromEntries(FONTS.map(([f, , lh]) => [f, lh]));
    24	const useFonts = () => {
    25	 const TL = useTL();
    26		const [handle] = useState(() => delayRender('fonts'));
    27		useEffect(() => {
    28			Promise.all(FONTS.map(([fam, file]) => new FontFace(fam, `url(${asset(`${TL.reel}/work/static/${file}`)})`).load()))
    29				.then((faces) => { faces.forEach((f) => document.fonts.add(f)); continueRender(handle); }).catch((error) => { console.error(error); throw error; });
    30		}, [handle]);
    31	};
    32	
    33	const T: React.FC<{x: number; y: number; size: number; color: string; font?: string; ls?: number; center?: boolean; width?: number; lh?: number; children: React.ReactNode}> =
    34		({x, y, size, color, font = 'Pop', ls = 0, center = false, width, lh, children}) => (
    35			<div style={{position: 'absolute', left: center ? 0 : x, top: y, width: center ? W : width, textAlign: center ? 'center' : 'left',
    36				fontFamily: font, fontSize: size, lineHeight: lh ? `${lh}px` : LH[font], color, letterSpacing: ls, whiteSpace: width ? 'normal' : 'nowrap'}}>{children}</div>
    37		);
    38	
    39	const AAMark: React.FC<{size: number; color: string; sw: number}> = ({size, color, sw}) => (
    40		<svg width={size} height={size} viewBox="0 0 112 112" style={{display: 'block'}}>
    41			{[[[12, 96], [56, 14], [100, 96]], [[34, 96], [56, 54], [78, 96]], [[42, 80], [70, 80]]].map((pts, i) => (
    42				<polyline key={i} points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
    43			))}
    44		</svg>
    45	);
    46	
    47	const ease = Easing.out(Easing.cubic);
    48	const enter = (f: number, n = 5) => interpolate(f, [0, n], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
    49	
    50	// ---- picture track: zooms affect the picture only, in segment-local frames.
    51	const Segment: React.FC<{seg: any; extra: number}> = ({seg}) => {
    52	 const f = useCurrentFrame();
    53	 if (seg.kind === 'endcard') return null;
    54	 let scale = 1, originX = W / 2, originY = H / 2;
    55	 const z = seg.zoomOut && f >= seg.zoomOut.from ? seg.zoomOut : seg.zoomIn;
    56	 if (z) {
    57	  const isOut = z === seg.zoomOut;
    58	  scale = interpolate(f, isOut ? [z.from, z.to] : [0, z.frames - 1], [z.s0, z.s1], {
    59	   extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    60	   easing: isOut ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
    61	  });
    62	  originX = z.originX; originY = z.originY;
    63	 }
    64	 return <AbsoluteFill style={{overflow: 'hidden'}}>
    65	  <OffthreadVideo src={asset(seg.src)} trimBefore={seg.sourceInFrame} muted
    66	   style={{width: W, height: H, transform: `scale(${scale})`, transformOrigin: `${originX}px ${originY}px`}} />
    67	 </AbsoluteFill>;
    68	};
    69	
    70	// ---- overlays (assembly.md section 4)
    71	const Bubble: React.FC<{bubble: any; cross: any}> = ({bubble, cross}) => {
    72		const f = useCurrentFrame(); const o = {bubble, cross}; const w = o.bubble.width;
    73		const k = enter(f, 4); const kc = o.cross ? enter(f - (o.cross.from - o.bubble.from), 4) : 0;
    74		const cx = o.cross?.cx ?? 50 + w + 4, cy = o.cross?.cy ?? 318;
    75		return (
    76			<AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: '50px 343px'}}>
    77				<div style={{position: 'absolute', left: 50, top: 278, width: w, height: 150, borderRadius: 34, background: SHADOW}} />
    78				<div style={{position: 'absolute', left: 50, top: 268, width: w, height: 150, borderRadius: 34, background: '#FFFFFF'}} />
    79				<T x={84} y={286} size={30} color="#6b7690">{o.bubble.label}</T>
    80				<T x={84} y={326} size={50} color={NAVY}>{o.bubble.text}</T>
    81				{o.cross && f >= o.cross.from - o.bubble.from ? (
    82					<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
    83						<g transform={`translate(${cx} ${cy}) scale(${0.6 + 0.4 * kc})`} opacity={kc}>
    84							<circle cx={0} cy={0} r={50} fill={o.cross.color} />
    85							<line x1={-20} y1={-20} x2={20} y2={20} stroke="#FFFFFF" strokeWidth={12} />
    86							<line x1={20} y1={-20} x2={-20} y2={20} stroke="#FFFFFF" strokeWidth={12} />
    87						</g>
    88					</svg>
    89				) : null}
    90			</AbsoluteFill>
    91		);
    92	};
    93	
    94	type CardT = {big: string; small: string; bigSize: number; smallSize: number; smallY: number; width: number;
    95	    noEnter?: boolean; x?: number; top?: number; height?: number; lines?: [string, string, number, number][]};
    96	const Card: React.FC<{c: CardT}> = ({c}) => {
    97		const f = useCurrentFrame(); const k = c.noEnter ? 1 : enter(f, 5); const x0 = (W - c.width) / 2;
    98	    if (c.lines) {
    99	        const x = c.x ?? x0, top = c.top ?? 268, height = c.height ?? 210;
   100	        return (
   101	            <AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: `${x + c.width / 2}px ${top + height / 2}px`}}>
   102	                <div style={{position: 'absolute', left: x, top: top + 12, width: c.width, height, borderRadius: 30, background: CARD_SHADOW}} />
   103	                <div style={{position: 'absolute', left: x, top, width: c.width, height, borderRadius: 30, background: NAVY}} />
   104	                {c.lines.map(([text, color, size, y], i) => (
   105	                    <div key={i} style={{position: 'absolute', left: x, top: y, width: c.width, textAlign: 'center',
   106	                        fontFamily: 'Pop', fontSize: size, lineHeight: LH.Pop, color, letterSpacing: 0, whiteSpace: 'nowrap'}}>{text}</div>
   107	                ))}
   108	            </AbsoluteFill>
   109	        );
   110	    }
   111		return (
   112			<AbsoluteFill style={{opacity: k, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: '540px 379px'}}>
   113				<div style={{position: 'absolute', left: x0, top: 280, width: c.width, height: 210, borderRadius: 30, background: CARD_SHADOW}} />
   114				<div style={{position: 'absolute', left: x0, top: 268, width: c.width, height: 210, borderRadius: 30, background: NAVY}} />
   115				<T x={0} y={290} size={c.bigSize} color={YEL} center>{c.big}</T>
   116				<T x={0} y={c.smallY} size={c.smallSize} color={WHITE} center>{c.small}</T>
   117			</AbsoluteFill>
   118		);
   119	};
   120	
   121	// word captions (assembly.md 4.4): one word, speaker colour, INK outline 11 px (stroke 22 painted under the fill), bottom edge y 1590
   122	const Captions: React.FC = () => {
   123		const TL = useTL(); const f = useCurrentFrame();
   124		const c = TL.captions.find((x: any) => x.from <= f && f < x.to);
   125		if (!c) return null;
   126		const col = (TL.colors as Record<string, string>)[c.spk];
   127		return (
   128			<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
   129				<text x={540} y={c.baseline} textAnchor="middle" fontFamily="Pop" fontSize={c.size} fill={col} stroke={INK} strokeWidth={22}
   130					strokeLinejoin="round" paintOrder="stroke">{c.w}</text>
   131			</svg>
   132		);
   133	};
   134	
   135	const Badge: React.FC = () => (
   136		<div style={{position: 'absolute', left: 60, top: 1556, width: 100, height: 100, opacity: 0.6}}>
   137			<div style={{position: 'absolute', left: 0, top: 0, width: 100, height: 100, borderRadius: 50, background: NAVY}} />
   138			<div style={{position: 'absolute', left: 21, top: 19}}><AAMark size={58} color={WHITE} sw={7} /></div>
   139		</div>
   140	);
   141	
   142	// end card (assembly.md 4.6), Reel A design; text blocks rise in, 3 frames apart
   143	const DISC = 'Personagens e situação fictícios, criados para fins educativos. Conteúdo informativo. Não substitui a análise de um caso concreto.';
   144	const EndCard: React.FC<{layers: Layers}> = ({layers}) => {
   145		const TL = useTL(); const f = useCurrentFrame(); const k = interpolate(f, [0, TL.end.fadeFrames], [0, 1], {extrapolateRight: 'clamp'});
   146		const rise = (i: number): React.CSSProperties => { const r = enter(f - TL.end.fadeFrames - 3 * i, 6); return {opacity: r, transform: `translateY(${10 * (1 - r)}px)`}; };
   147		return (
   148			<AbsoluteFill style={{opacity: k}}>
   149				{layers === 'all' ? (
   150					<>
   151						<AbsoluteFill style={rise(0)}>
   152							<div style={{position: 'absolute', left: 110, top: 318}}><AAMark size={56} color="#9DB4D6" sw={6} /></div>
   153							<T x={186} y={330} size={30} color="#FFFFFF" ls={2.5}>ALVES AGUIAR ADVOCACIA</T>
   154							<div style={{position: 'absolute', left: 110, top: 409, width: 290, height: 2, background: '#9DB4D6'}} />
   155						</AbsoluteFill>
   156						<AbsoluteFill style={rise(1)}>
   157							<T x={110} y={600} size={26} color={YEL} ls={2}>{TL.end.label}</T>
   158							<T x={110} y={660} size={TL.end.headlineSize} color="#FFFFFF" font="News">{TL.end.headline[0]}</T>
   159							<T x={110} y={784} size={TL.end.headlineSize} color="#FFFFFF" font="News">{TL.end.headline[1]}</T>
   160							<T x={110} y={908} size={TL.end.headlineSize} color={YEL} font="News">{TL.end.headline[2]}</T>
   161						</AbsoluteFill>
   162						<AbsoluteFill style={rise(2)}>
   163							<T x={110} y={1120} size={30} color="#C3CCDA" font="Hank" width={740} lh={38}>{DISC}</T>
   164							<T x={110} y={1370} size={52} color="#FFFFFF" font="NewsI">Valmir Aguiar</T>
   165							<T x={110} y={1440} size={26} color="#C3CCDA">OAB/CE 33.267</T>
   166							<T x={110} y={1510} size={26} color="#C3CCDA">alvesaguiar.adv.br</T>
   167						</AbsoluteFill>
   168					</>
   169				) : null}
   170			</AbsoluteFill>
   171		);
   172	};
   173	
   174	const ReelBody: React.FC<{layers: Layers}> = ({layers}) => {
   175	 const TL = useTL(); useFonts(); const all = layers === 'all';
   176	 return <AbsoluteFill>
   177	  {TL.segments.map((s:any) => <Sequence key={s.name} from={s.startFrame} durationInFrames={s.durFrames}><Segment seg={s} extra={0}/></Sequence>)}
   178	  {all && <>
   179	   {(TL.bubbles ?? [TL.bubble]).map((b:any, i:number) => <Sequence key={i} from={b.from} durationInFrames={b.to-b.from} layout="none"><Bubble bubble={b} cross={i === 0 ? TL.cross : null}/></Sequence>)}
   180	   {TL.cards.map((c:any) => <Sequence key={c.id} from={c.from} durationInFrames={c.to-c.from} layout="none"><Card c={c}/></Sequence>)}
   181	   <Sequence from={TL.badge.from} durationInFrames={TL.badge.to-TL.badge.from} layout="none"><Badge/></Sequence><Captions/>
   182	  </>}
   183	  <Sequence from={TL.end.startFrame} durationInFrames={TL.end.durFrames}><EndCard layers={layers}/></Sequence>
   184	 </AbsoluteFill>;
   185	};
   186	export const ReelLote: React.FC<{timeline:any;layers:Layers}> = ({timeline,layers}) => <TimelineContext.Provider value={timeline}><ReelBody layers={layers}/></TimelineContext.Provider>;
   187	
   188	// FACT: The batch cover is a separate frame with only its two-line plate.
   189	const CoverBody: React.FC = () => {
   190	 const TL = useTL();
   191		useFonts();
   192		const c = TL.cover; const x0 = (W - c.width) / 2; const y0 = c.plateY;
   193		return (
   194			<AbsoluteFill>
   195				<OffthreadVideo src={asset(c.src)} trimBefore={c.frame} muted style={{width: W, height: H}} />
   196				<div style={{position: 'absolute', left: x0, top: y0 + 12, width: c.width, height: 308, borderRadius: 36, background: CARD_SHADOW}} />
   197				<div style={{position: 'absolute', left: x0, top: y0, width: c.width, height: 308, borderRadius: 36, background: NAVY}} />
   198				{c.lines.map(([line, col]: string[], i: number) => <T key={i} x={0} y={y0 + 20 + i * 136} size={c.size} color={col} center>{line}</T>)}
   199			</AbsoluteFill>
   200		);
   201	};
   202	
   203	export const CoverLote: React.FC<{timeline:any}> = ({timeline}) => <TimelineContext.Provider value={timeline}><CoverBody/></TimelineContext.Provider>;
febe9651b522d8d1d18be85f4ff8e7b40e04d0914d1ffa20bd3126b598842d10 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx
fb0b095f44e7b48fd4b3ae5a29462a9f385a90b3d4e66288d1dfc8268e6ccd82 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/Root.tsx
ab07ee55b710a4714f4087e976c6bebc4e3f9594c718c7e188a917f14b0e8a2d /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1.json
10b53232802a6c5a6f565781086111e9d9c3c32d7f51b4bc16bcf310c584efec /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1-v2.json
d500b428e450b2f0acb5b1ae205efd1a55f006041e4762ad2dd64d685e75722b /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/prep_h13.py
1c043c243e74caa70ff0ba8cdc0cbf49896717d467959cd19c7389448723f266 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/mix_h13.py
d46998a3c4bbf8e560f2e6f4c7488eefeada0677036b404de2f7c99b8dc9f958 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/checks_h13.py
029e72052bb11a4f52c0ff66445080061406bbde922436dc03df2f164fb460fa /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/frames/s1-110.png
026157f0e44bfb3ae5dbf696e1e2ce7a72903b0bfe9e76350488736b46e1e458 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/frames/s1-187.png
h13 565 28 [('S1a', {'from': 92, 'to': 97, 's0': 1.0, 's1': 1.15, 'measuredSourceFrame': 110, 'measuredTabletBox': [48, 1267, 510, 1427], 'originX': 279.0, 'originY': 1347.0}), ('S1b', {'from': 18, 'to': 23, 's0': 1.0, 's1': 1.15, 'measuredSourceFrame': 187, 'measuredTabletBox': [250, 1040, 715, 1428], 'originX': 482.5, 'originY': 1234.0})]
h13b 565 28 [('S1a', {'from': 92, 'to': 97, 's0': 1.0, 's1': 1.15, 'measuredSourceFrame': 110, 'measuredTabletBox': [48, 1267, 510, 1427], 'originX': 279.0, 'originY': 1347.0}), ('S1b', {'from': 18, 'to': 23, 's0': 1.0, 's1': 1.15, 'measuredSourceFrame': 187, 'measuredTabletBox': [250, 1040, 715, 1428], 'originX': 482.5, 'originY': 1234.0})]
```

## Written-file SHA256 manifest

FACT: Full paths and file hashes below were read from destination bytes. This report is also a write at /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/BUILD-NOTES.md. Its SHA256 is given in the session reply after the report is closed; a file cannot embed its own whole-file SHA256 without changing that digest.

```text
febe9651b522d8d1d18be85f4ff8e7b40e04d0914d1ffa20bd3126b598842d10 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/ReelLote.tsx
fb0b095f44e7b48fd4b3ae5a29462a9f385a90b3d4e66288d1dfc8268e6ccd82 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/Root.tsx
ab07ee55b710a4714f4087e976c6bebc4e3f9594c718c7e188a917f14b0e8a2d /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1.json
10b53232802a6c5a6f565781086111e9d9c3c32d7f51b4bc16bcf310c584efec /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/src/timeline-r1-v2.json
d500b428e450b2f0acb5b1ae205efd1a55f006041e4762ad2dd64d685e75722b /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/prep_h13.py
1c043c243e74caa70ff0ba8cdc0cbf49896717d467959cd19c7389448723f266 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/mix_h13.py
d46998a3c4bbf8e560f2e6f4c7488eefeada0677036b404de2f7c99b8dc9f958 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/2026-12-lino-hibrido/remotion-13/tools/checks_h13.py
029e72052bb11a4f52c0ff66445080061406bbde922436dc03df2f164fb460fa /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/frames/s1-110.png
026157f0e44bfb3ae5dbf696e1e2ce7a72903b0bfe9e76350488736b46e1e458 /Users/valmirjunior/dev/vision/scratch/lino-13-flow/build/frames/s1-187.png
```

## Could not check

- FACT: The required TypeScript check did not pass, for the two reference-file imports recorded above.
- FACT: No optional Remotion still was attempted after the required compiler gate failed. Browser availability and sandbox behaviour were not tested.
- FACT: Neither variant was rendered. Final stream/frame counts, people-run checker output, white ratios, rendered safe-zone diffs, caption appearance/sync, covers and contact sheets were not checked.
- FACT: Mixer execution, perceived audio quality, integrated loudness and peak level were not checked.
- FACT: Output overwrite refusal is implemented but has not been exercised at runtime.
- FACT: No independent review was performed by this builder; SUBAGENT is none. The orchestrator retains review, render, mix and check responsibilities.

