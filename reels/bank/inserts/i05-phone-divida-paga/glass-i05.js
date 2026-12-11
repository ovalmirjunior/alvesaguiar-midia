// lino-r6 insert i05: phone glass with a paid-debt receipt, then a banner with the name status.
// Base: ../i03-phone-prazo/glass-i03.js (lino-r5). Canvas 1160 x about 2459. Every word goes through txt() at 104 canvas px or more, Poppins Bold.
// Words: "Dívida paga" (with a check that draws), "Comprovante", "integral"; banner "Seu nome:" / "negativado". No amount, date, name, document number, creditor or brand.
import { NOITE, CLARO, TINTA, MUTEDL, MARINHO, VERDE, ramp as getRamp } from 'kit/core/palette.js';
import { txt, rr } from 'kit/core/text.js';
import { clamp, lerp } from 'kit/core/timing.js';

function receipt(g, R) {
  // a plain paper receipt with grey bars and a green seal, y 400 to 900, no word, no number, no logo
  g.fillStyle = '#ffffff'; rr(g, 400, 390, 360, 520, 22); g.fill();
  g.fillStyle = '#c9ced8';
  for (let i = 0; i < 5; i++) { rr(g, 450, 470 + i * 70, i % 2 ? 200 : 260, 22, 11); g.fill() }
  g.fillStyle = VERDE[3]; g.beginPath(); g.arc(690, 820, 52, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CLARO; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(665, 822); g.lineTo(683, 842); g.lineTo(716, 802); g.stroke();
}

export function glassI05(g, w, h, o = {}) {
  const R = getRamp(o.ramp || 'tijolo'), chk = o.chk || 0, kb = o.kb || 0;
  g.fillStyle = CLARO; g.fillRect(0, 0, w, h);
  g.fillStyle = MARINHO; g.fillRect(0, 0, w, 318);
  g.fillStyle = '#000'; rr(g, w / 2 - 170, 44, 340, 98, 49); g.fill(); g.fillStyle = '#0c1626'; g.beginPath(); g.arc(w / 2 + 104, 93, 24, 0, 7); g.fill(); g.fillStyle = '#1b2c4a'; g.beginPath(); g.arc(w / 2 + 104, 93, 11, 0, 7); g.fill();
  g.fillStyle = '#e3e6ec'; g.fillRect(0, 318, w, 650);
  receipt(g, R);
  // paid, with a check that draws with chk
  const wp = txt(g, 'Dívida paga', 70, 1080, '700 104px P', MARINHO);
  const cx = 70 + wp + 100, cy = 1080;
  g.fillStyle = VERDE[3]; g.beginPath(); g.arc(cx, cy, 62, 0, Math.PI * 2); g.fill();
  if (chk > 0) {
    const pts = [[cx - 30, cy + 2], [cx - 9, cy + 25], [cx + 31, cy - 23]], a = Math.min(1, chk / .4), b = clamp((chk - .4) / .6);
    g.strokeStyle = CLARO; g.lineWidth = 17; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    g.lineTo(lerp(pts[0][0], pts[1][0], a), lerp(pts[0][1], pts[1][1], a));
    if (b > 0) g.lineTo(lerp(pts[1][0], pts[2][0], b), lerp(pts[1][1], pts[2][1], b));
    g.stroke();
  }
  txt(g, 'Comprovante', 70, 1330, '700 104px P', MUTEDL);
  txt(g, 'integral', 70, 1490, '700 124px P', TINTA);
  // the name status: a Noite banner that slides up into place, clipped to the glass
  if (kb > 0) {
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const dy = (1 - kb) * (h - 1700); g.translate(0, dy);
    g.fillStyle = NOITE; rr(g, 54, 1700, 1052, 400, 44); g.fill();
    if (1820 + dy < h - 160) txt(g, 'Seu nome:', 100, 1820, '700 104px P', R[4]);
    if (1975 + dy < h - 70) txt(g, 'negativado', 100, 1975, '700 116px P', '#F2F4F7');
    g.restore();
  }
  g.fillStyle = 'rgba(15,23,34,.35)'; rr(g, w / 2 - 190, h - 64, 380, 18, 9); g.fill();
}
