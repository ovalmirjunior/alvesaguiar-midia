// Lip-sync layer: a mouth opening curve (0 to 1) per speaker, a pure function of the shot time t.
// Input: cues.json {lines: [{id, who, t0, t1, words: [[word, start, end], ...]}]} (times in shot seconds).
// Rules (build brief A1 item 5, round B2):
//  - EVERY word start s has its own onset, whatever the gap before it (Whisper word times are contiguous: each end equals the next start):
//    the mouth is closed (0) for 0.034 s up to 0.012 s before s, starts to open at s - 0.012 and reaches the first peak (0.7 to 1.0) 0.022 s after s (the first 30 fps frame at or after s is >= 0.15);
//  - one pulse per vowel group inside the word (a simple PT-BR syllable count: a e i o u á é í ó ú â ê ô ã õ à y);
//  - the end of a word closes the mouth over about 0.036 s, finishing 0.046 s before the next word start (or at the word end when the gap is longer than that);
//  - closed (0) outside speech and after the last word.
// No clock, no state: mouthOf(who, t) depends only on the cues and t.

const VOWELS = 'aeiouáéíóúâêôãõàyAEIOUÁÉÍÓÚÂÊÔÃÕÀY';
// how wide each vowel opens the mouth (open vowels wider); the peak stays inside 0.7 to 1.0
const OPEN = { a: 1.0, á: 1.0, à: 1.0, â: 0.95, ã: 0.9, e: 0.85, é: 0.9, ê: 0.8, o: 0.85, ó: 0.9, ô: 0.8, õ: 0.8, u: 0.72, ú: 0.72, i: 0.7, í: 0.7, y: 0.7 };
const FLOOR = 0.3;        // fraction of the peak kept between two pulses of one word
const ATTACK0 = 0.034;    // seconds from a word start to its first peak
const ATTACK = 0.06;      // seconds from the start of a later pulse to its peak
const LEAD = 0.012;       // the opening starts this long before the word start, so the first frame at or after the start is already >= 0.15
const HOLD = 0.034;       // closed time kept before that opening starts
const CLOSE = 0.036;      // time taken by the closing at the end of a word
const CLOSE_LAST = 0.05;  // closing after the last word

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// vowel groups of a word: returns the peak (0.7 to 1.0) of each group, at least one
export function syllables(word) {
  const peaks = []; let cur = -1;
  for (const ch of word) {
    if (VOWELS.includes(ch)) { const p = OPEN[ch.toLowerCase()] ?? 0.8; cur = cur < 0 ? p : Math.max(cur, p); }
    else if (cur >= 0) { peaks.push(cur); cur = -1; }
  }
  if (cur >= 0) peaks.push(cur);
  return peaks.length ? peaks : [0.8];
}

// flat word list of one speaker with the segments precomputed: pulses over [s, cs], closing over [cs, cEnd], closed until the next start
function prepare(lines) {
  const words = [];
  for (const L of lines) for (const [w, s, e] of L.words) words.push({ w, s, e });
  words.sort((a, b) => a.s - b.s);
  words.forEach((x, i) => {
    const next = words[i + 1];
    x.gapAfter = next ? next.s - x.e : Infinity;
    x.sa = x.s - LEAD;                                          // start of the opening
    x.cEnd = Math.max(x.sa + 0.02, next ? Math.min(x.e, next.s - LEAD - HOLD) : x.e);
    const D = x.cEnd - x.sa;
    x.tClose = Math.min(next ? CLOSE : CLOSE_LAST, 0.4 * D);
    x.cs = x.cEnd - x.tClose;
    x.peaks = syllables(x.w);
  });
  return words;
}

function pulseValue(x, t) {
  const n = x.peaks.length, L = (x.cs - x.sa) / n;
  const i = Math.max(0, Math.min(n - 1, Math.floor((t - x.sa) / L)));
  const a = x.sa + i * L, b = a + L, pk = x.peaks[i];
  const start = i > 0 ? FLOOR * x.peaks[i - 1] : 0, end = FLOOR * pk;
  const att = Math.min(i === 0 ? ATTACK0 : ATTACK, 0.45 * L);
  if (t < a + att) return start + (pk - start) * sm((t - a) / att);
  return end + (pk - end) * (1 - sm((t - (a + att)) / Math.max(1e-6, b - a - att)));
}

function valueAt(words, t) {
  let lo = 0, hi = words.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (words[m].sa <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  if (k < 0) return 0;
  const x = words[k];
  if (t >= x.cEnd) return 0;
  if (t < x.cs) return pulseValue(x, t);
  return pulseValue(x, x.cs - 1e-9) * (1 - sm((t - x.cs) / x.tClose));
}

export function createLipSync(cues) {
  const by = {};
  for (const L of cues.lines) (by[L.who] = by[L.who] || []).push(L);
  const words = {}; for (const who of Object.keys(by)) words[who] = prepare(by[who]);
  const mouthOf = (who, t) => words[who] ? valueAt(words[who], t) : 0;
  const MOUTH = t => ({ capybara: mouthOf('capybara', t), tortoise: mouthOf('tortoise', t) });
  return { mouthOf, MOUTH, words };
}
