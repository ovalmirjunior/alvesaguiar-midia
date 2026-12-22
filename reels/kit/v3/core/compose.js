// Builds the path-tracer fragment shader from the parts that a scene holds.
// A part gives text for named slots. A part that is not in the list adds nothing.
import { HEAD, RND, ENV, HITS, RECT, traceFn, shadowFn, directFn, clearBlock, pathFn, MAIN } from './glsl.js';

// order inside trace() and shadow(); ties between surfaces resolve in this order
const TRACE_SLOTS = ['floor', 'sheet', 'pen', 'card', 'slab', 'glass'];
const SHADOW_SLOTS = ['pen', 'card', 'sheet', 'slab', 'glass'];
const ORDER = { table: 0, stand: 1, glass: 2, sheet: 3, pen: 4 };

export function compose(parts, light) {
  if (!parts.some(p => p.kind === 'table')) throw new Error('a scene needs the table part');
  for (const k of ['table', 'stand', 'glass', 'pen']) if (parts.filter(p => p.kind === k).length > 1) throw new Error(`only one ${k} part is supported`);
  if (parts.filter(p => p.kind === 'sheet').length > 2) throw new Error('at most 2 sheets');
  let n = 0;
  const list = [...parts].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]).map(p => p.glsl(p.kind === 'sheet' ? n++ : 0));
  const text = k => list.map(g => g[k] || '').join('');
  const slots = (key, names) => names.map(s => list.map(g => (g[key] && g[key][s]) || '').join('')).join('');
  const need = new Set(list.flatMap(g => g.needs || []));
  const clear = list.some(g => g.medium);
  const shade = list.flatMap(g => g.shade || []).sort((a, b) => a.order - b.order).map(s => s.code).join('\n    else ');
  const medium = !clear ? '' : `
float medium(vec3 p){
${['glass', 'stand'].map(k => list.map(g => g.kind === k ? g.medium : '').join('')).join('')}  return 1.;
}
`;
  return HEAD
    + [...new Set(list.map(g => g.shared || ''))].join('')
    + text('decl')
    + light.decl
    + RND + ENV
    + Object.keys(HITS).filter(k => need.has(k)).map(k => HITS[k]).join('')
    + text('funcs')
    + medium
    + RECT
    + traceFn(slots('trace', TRACE_SLOTS))
    + shadowFn(slots('shadow', SHADOW_SLOTS))
    + directFn(light.pool)
    + pathFn(clear ? clearBlock({ absorb: text('absorb'), scatter: text('scatter'), see: text('see') }) : '', shade)
    + MAIN;
}
