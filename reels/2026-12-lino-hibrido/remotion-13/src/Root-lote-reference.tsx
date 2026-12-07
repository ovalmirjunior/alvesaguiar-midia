import React from 'react';
import {Composition, Still} from 'remotion';
import {Cover, Reel} from './Reel';
import TL from './timeline.json';
import {CoverLote, ReelLote} from './ReelLote';
declare const require: {context: (dir:string, recursive:boolean, pattern:RegExp) => {keys():string[]; (key:string):any}};
const lote = require.context('./', false, /^\.\/timeline-r[1-9]\d*(-v[1-9]\d*)?\.json$/);
const timelines = lote.keys().sort().map((key) => lote(key));

// reel13o3d-r3       the Reel (picture, overlays, word captions, end card); sound is mixed after the render (tools/mix.py)
// reel13o3d-r3-base  the same picture with no overlay, caption, badge or end-card text (for the safe-zone diff of the checks)
// cover-r3           the cover still (skill reel-mesa step 10)
export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="reel13o3d-r3" component={Reel} durationInFrames={TL.durationInFrames} fps={TL.fps} width={TL.width} height={TL.height}
			defaultProps={{layers: 'all' as const}} />
		<Composition id="reel13o3d-r3-base" component={Reel} durationInFrames={TL.durationInFrames} fps={TL.fps} width={TL.width} height={TL.height}
			defaultProps={{layers: 'base' as const}} />
		<Still id="cover-r3" component={Cover} width={TL.width} height={TL.height} />
		{/* A <Still> runs at 1 fps, so trimBefore (frames) acts as seconds: cover-r3 and cover-r3b both show the last frame of s3
		    (7.958 s). cover-r3c is a one-frame Composition at 24 fps, so frame 38 is s3 at 1.58 s. */}
		<Still id="cover-r3b" component={Cover} width={TL.width} height={TL.height} defaultProps={{frame: 38}} />
		<Composition id="cover-r3c" component={Cover} durationInFrames={1} fps={TL.fps} width={TL.width} height={TL.height} defaultProps={{frame: 38}} />
        {timelines.map((t:any) => <React.Fragment key={t.id ?? t.reel}>
            <Composition id={`lote-${t.id ?? t.reel}`} component={ReelLote} durationInFrames={t.durationInFrames} fps={t.fps} width={t.width} height={t.height} defaultProps={{timeline:t,layers:'all' as const}} />
            <Composition id={`lote-${t.id ?? t.reel}-base`} component={ReelLote} durationInFrames={t.durationInFrames} fps={t.fps} width={t.width} height={t.height} defaultProps={{timeline:t,layers:'base' as const}} />
            <Composition id={(t.id ?? t.reel) === 'r3' ? 'cover-lote-r3' : `cover-${t.id ?? t.reel}`} component={CoverLote} durationInFrames={1} fps={t.fps} width={t.width} height={t.height} defaultProps={{timeline:t}} />
        </React.Fragment>)}
	</>
);
