import React from 'react';
import {Composition} from 'remotion';
import {CoverLote, ReelLote} from './ReelLote';
import h13 from './timeline-r1.json';
import h13b from './timeline-r1-v2.json';

export const RemotionRoot: React.FC = () => <>
 {([h13, h13b]).map((timeline) => <React.Fragment key={timeline.id}>
  <Composition id={`lote-${timeline.id}`} component={ReelLote} durationInFrames={timeline.durationInFrames}
   fps={timeline.fps} width={timeline.width} height={timeline.height} defaultProps={{timeline, layers: 'all' as const}} />
  <Composition id={`lote-${timeline.id}-base`} component={ReelLote} durationInFrames={timeline.durationInFrames}
   fps={timeline.fps} width={timeline.width} height={timeline.height} defaultProps={{timeline, layers: 'base' as const}} />
  <Composition id={`cover-${timeline.id}`} component={CoverLote} durationInFrames={1}
   fps={timeline.fps} width={timeline.width} height={timeline.height} defaultProps={{timeline}} />
 </React.Fragment>)}
</>;
