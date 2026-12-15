// lino-r7 insert i07: phone glass with a photo of a shelf label, then a banner with the till result.
// Base: ../i05-phone-divida-paga/glass-i05.js (lino-r6). Canvas 1160 x about 2459. Every word goes through txt() at 104 canvas px or more, Poppins Bold.
// Words: "Etiqueta", "da prateleira"; banner "No caixa:" / "mais caro". The label drawing has no word, digit, amount, brand or logo.
import { NOITE, CLARO, TINTA, MUTEDL, MARINHO, AMBAR, ramp as getRamp } from 'kit/core/palette.js';
import { txt, rr } from 'kit/core/text.js';
import { sm } from 'kit/core/timing.js';

function labelPhoto(g, w, hl) {
  // a photo of a supermarket shelf edge, y 318 to 968: a plain coffee pack above a yellow shelf label; no word, no digit
  g.fillStyle = '#d9dce2'; g.fillRect(0, 318, w, 650);
  g.fillStyle = '#5a3a24'; rr(g, 430, 360, 300, 330, 26); g.fill();            // a plain brown coffee pack, no print
  g.fillStyle = '#6d4a31'; rr(g, 470, 400, 220, 60, 14); g.fill();
  g.fillStyle = '#9aa1ad'; g.fillRect(0, 700, w, 40);                          // the shelf edge
  g.fillStyle = AMBAR[4]; rr(g, 330, 740, 500, 190, 18); g.fill();            // the yellow shelf label
  g.fillStyle = '#c9a23a';
  for (let i = 0; i < 2; i++) { rr(g, 370, 775 + i * 50, i ? 170 : 230, 22, 11); g.fill() }   // grey-gold bars instead of words
  g.fillStyle = TINTA; rr(g, 620, 772, 170, 120, 16); g.fill();                // a dark price box with no digit
  g.fillStyle = '#3a4250'; for (let i = 0; i < 3; i++) { rr(g, 640, 795 + i * 30, 130, 14, 7); g.fill() }
  if (hl > 0) {                                                                // a ring that marks the label
    g.save(); g.globalAlpha = hl; g.strokeStyle = AMBAR[3]; g.lineWidth = 14;
    rr(g, 310, 720, 540, 230, 30); g.stroke(); g.restore();
  }
}

export function glassI07(g, w, h, o = {}) {
  const R = getRamp(o.ramp || 'tijolo'), hl = o.hl || 0, kb = o.kb || 0;
  g.fillStyle = CLARO; g.fillRect(0, 0, w, h);
  g.fillStyle = MARINHO; g.fillRect(0, 0, w, 318);
  g.fillStyle = '#000'; rr(g, w / 2 - 170, 44, 340, 98, 49); g.fill(); g.fillStyle = '#0c1626'; g.beginPath(); g.arc(w / 2 + 104, 93, 24, 0, 7); g.fill(); g.fillStyle = '#1b2c4a'; g.beginPath(); g.arc(w / 2 + 104, 93, 11, 0, 7); g.fill();
  labelPhoto(g, w, sm(hl));
  txt(g, 'Etiqueta', 70, 1080, '700 104px P', MARINHO);
  txt(g, 'da prateleira', 70, 1330, '700 104px P', MUTEDL);
  // the till result: a Noite banner that slides up into place, clipped to the glass
  if (kb > 0) {
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const dy = (1 - kb) * (h - 1700); g.translate(0, dy);
    g.fillStyle = NOITE; rr(g, 54, 1700, 1052, 400, 44); g.fill();
    if (1820 + dy < h - 160) txt(g, 'No caixa:', 100, 1820, '700 104px P', R[4]);
    if (1975 + dy < h - 70) txt(g, 'mais caro', 100, 1975, '700 116px P', '#F2F4F7');
    g.restore();
  }
  g.fillStyle = 'rgba(15,23,34,.35)'; rr(g, w / 2 - 190, h - 64, 380, 18, 9); g.fill();
}
