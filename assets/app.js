(function () {
'use strict';
const D = window.D, M = D.modeles, NM = M.length, P = D.points;
const BR = ['TECNO', 'Infinix', 'itel'];
const BC = { TECNO: '#0064FE', Infinix: '#1F1F24', itel: '#FF073C' };
const SECT = {}; D.secteurs.forEach(s => SECT[s.id] = s);
const PROM = {}; D.promoteurs.forEach(p => PROM[p.id] = p);
const MI = {}; M.forEach((m, i) => MI[m.id] = i);
const CONC = D.conc;
const $ = s => document.querySelector(s);
const nf = new Intl.NumberFormat('fr-FR');
const n0 = v => nf.format(Math.round(v)).replace(/\u202f|\u00a0/g, '\u00a0');
const pc = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + '\u00a0%';
const sg = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v * 100).toFixed(d).replace('.', ',') + '\u00a0%';
const fc = v => n0(v) + '\u00a0F';
const mio = v => v >= 1e9 ? (v / 1e9).toFixed(2).replace('.', ',') + '\u00a0Md' : (v / 1e6).toFixed(1).replace('.', ',') + '\u00a0M';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), k = b.length >> 1; return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
const sum = a => a.reduce((x, y) => x + y, 0);
const ic = (id, cls) => `<svg class="ic${cls ? ' ' + cls : ''}"><use href="#i-${id}"/></svg>`;
const PER_TXT = ['semaine du 16 au 22/11', 'semaine du 23 au 29/11', 'deux semaines du 16 au 29/11'];
const PREV_TXT = ['semaine du 9 au 15/11', 'semaine du 16 au 22/11', 'deux semaines précédentes'];

// ---------- périmètre ----------
const F = { m: '', z: '', p: 1 };
function scope(f) {
  f = f || F;
  const pts = P.filter(p => !f.z || (f.z.startsWith('g:') ? p.g === f.z.slice(2) : f.z.startsWith('s:') ? p.s === f.z.slice(2) : p.z === f.z.slice(2)));
  const sects = D.secteurs.map(s => s.id).filter(id => pts.some(p => p.s === id));
  const mods = M.map((m, i) => i).filter(i => !f.m || M[i].m === f.m);
  const days = f.p == 2 ? [...Array(14).keys()] : f.p == 1 ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
  const wks = f.p == 2 ? [0, 1] : [Number(f.p)];
  return { f, pts, sects, mods, days, wks, endW: wks[wks.length - 1] };
}
function salesBy(S, days, mods) { // unités par modèle
  const out = new Array(NM).fill(0);
  S.pts.forEach(p => days.forEach(j => { const r = p.rp[j]; if (r) (mods || S.mods).forEach(i => out[i] += r.v[i]); }));
  return out;
}
function histWeek(S, w, mods) { // w = 0..5 pour S41..S46
  let t = 0; S.sects.forEach(s => (mods || S.mods).forEach(i => t += D.hist[s][i][w]));
  // historique tenu au secteur : au niveau commune, on le ramène au poids de la commune
  if (S.f.z.startsWith('c:')) t *= communeShare(S);
  return t;
}
function communeShare(S) {
  const all = P.filter(p => p.s === S.sects[0]);
  const tot = a => sum(a.map(p => sum(p.rp.map(r => r ? sum(r.v) : 0))));
  return tot(S.pts) / (tot(all) || 1);
}
function prevSales(S, mods) {
  mods = mods || S.mods;
  if (S.f.p == 1) { const a = salesBy(S, [0, 1, 2, 3, 4, 5, 6], mods); return sum(mods.map(i => a[i])); }
  if (S.f.p == 0) return histWeek(S, 5, mods);
  return histWeek(S, 4, mods) + histWeek(S, 5, mods);
}
function weekly(S, mods) { // 8 semaines S41..S48
  const out = [];
  for (let w = 0; w < 6; w++) out.push(histWeek(S, w, mods));
  const a = salesBy(S, [0, 1, 2, 3, 4, 5, 6], mods), b = salesBy(S, [7, 8, 9, 10, 11, 12, 13], mods);
  out.push(sum(mods.map(i => a[i]))); out.push(sum(mods.map(i => b[i])));
  return out.map(Math.round);
}
function reports(S, days) { let n = 0, e = 0; S.pts.forEach(p => days.forEach(j => { e++; if (p.rp[j]) n++; })); return { n, e }; }
function ruptures(S, days) { // par modèle : nb de rapports où le modèle manquait
  const out = new Array(NM).fill(0); let rep = 0, any = 0;
  S.pts.forEach(p => days.forEach(j => { const r = p.rp[j]; if (!r) return; rep++; let a = 0; r.r.forEach(i => { if (S.mods.includes(i)) { out[i]++; a = 1; } }); any += a; }));
  return { by: out, rep, any };
}
function stockEnd(S) { const out = new Array(NM).fill(0); S.pts.forEach(p => S.mods.forEach(i => out[i] += p.st[S.endW][i])); return out; }
function sellIn(S) { const out = new Array(NM).fill(0); S.pts.forEach(p => S.wks.forEach(w => S.mods.forEach(i => out[i] += p.si[w][i]))); return out; }
function lastWeekDays(S) { return S.endW === 0 ? [0, 1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12, 13]; }
function concPrices(S, k, days) { const v = []; S.pts.forEach(p => days.forEach(j => { const r = p.rp[j]; if (r && r.c[k] != null) v.push({ p: r.c[k], z: p.z }); })); return v; }

// ---------- filtres ----------
function initFilters() {
  const sel = $('#f-z');
  const groups = [['Abidjan', D.secteurs.filter(s => s.id[0] === 'A')], ['Intérieur', D.secteurs.filter(s => s.id[0] === 'I')]];
  groups.forEach(([g, ss]) => {
    const og = document.createElement('optgroup'); og.label = g;
    og.innerHTML = `<option value="g:${g}">${g === 'Abidjan' ? 'Tout Abidjan' : "Tout l'intérieur"}</option>` +
      ss.map(s => `<option value="s:${s.id}">${esc(s.n)}</option>`).join('');
    sel.appendChild(og);
  });
  const og = document.createElement('optgroup'); og.label = 'Communes';
  const zs = [...new Set(P.map(p => p.z))].sort((a, b) => a.localeCompare(b, 'fr'));
  og.innerHTML = zs.map(z => `<option value="c:${esc(z)}">${esc(z)}</option>`).join('');
  sel.appendChild(og);
  const sync = () => {
    F.m = $('#f-m').value; F.z = $('#f-z').value; F.p = Number($('#f-p').value);
    ['#f-m', '#f-z'].forEach(s => $(s).classList.toggle('set', !!$(s).value));
    $('#f-p').classList.toggle('set', F.p !== 1);
    $('#f-reset').hidden = !(F.m || F.z || F.p !== 1);
    render();
  };
  ['#f-m', '#f-z', '#f-p'].forEach(s => $(s).addEventListener('change', sync));
  $('#f-reset').addEventListener('click', () => { $('#f-m').value = ''; $('#f-z').value = ''; $('#f-p').value = '1'; sync(); });
  // filtres dans l'adresse, pour partager une vue
  const q = new URLSearchParams(location.search);
  if (q.get('marque') && BR.includes(q.get('marque'))) $('#f-m').value = q.get('marque');
  if (q.get('zone') && [...sel.options].some(o => o.value === q.get('zone'))) $('#f-z').value = q.get('zone');
  if (['0', '1', '2'].includes(q.get('periode'))) $('#f-p').value = q.get('periode');
  F.m = $('#f-m').value; F.z = $('#f-z').value; F.p = Number($('#f-p').value);
  ['#f-m', '#f-z'].forEach(s => $(s).classList.toggle('set', !!$(s).value));
  $('#f-p').classList.toggle('set', F.p !== 1);
  $('#f-reset').hidden = !(F.m || F.z || F.p !== 1);
}
function zoneTxt(S) {
  const z = S.f.z; if (!z) return "toute la Côte d'Ivoire";
  if (z.startsWith('g:')) return z === 'g:Abidjan' ? 'Abidjan' : "l'intérieur";
  if (z.startsWith('s:')) return 'secteur ' + SECT[z.slice(2)].n;
  return z.slice(2);
}

// ---------- infobulle ----------
const tip = $('#tip');
function showTip(e, html) { tip.innerHTML = html; tip.hidden = false; const r = tip.getBoundingClientRect(); let x = e.clientX + 14, y = e.clientY + 14; if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14; if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px'; }
document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) showTip(e, t.getAttribute('data-tip')); else tip.hidden = true; });
document.addEventListener('touchstart', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { const p = e.touches[0]; showTip({ clientX: p.clientX, clientY: p.clientY }, t.getAttribute('data-tip')); } else tip.hidden = true; }, { passive: true });
document.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

// ---------- graphes ----------
function niceMax(v) { if (v <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
function vbars(el, o) { // o: cats, sub (2e ligne), series [{name,color,vals}], stacked, grouped, h, hl (indices mis en avant), fmt
  const W = Math.max(280, el.clientWidth), H = o.h || 250, L = 44, R = 6, T = 10, B = o.sub ? 40 : 26;
  const n = o.cats.length, pw = W - L - R, ph = H - T - B, bw = pw / n;
  const tot = o.cats.map((c, i) => o.stacked ? sum(o.series.map(s => s.vals[i])) : Math.max(...o.series.map(s => s.vals[i])));
  const mx = niceMax(Math.max(...tot) * 1.05), y = v => T + ph - v / mx * ph;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label || '')}">`;
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4, yy = y(v); s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#ECEEF2"/><text x="${L - 8}" y="${yy + 4}" font-size="11.5" fill="#8A909C" text-anchor="end">${n0(v)}</text>`; }
  const step = n > 10 && W < 520 ? 2 : 1;
  o.cats.forEach((c, i) => {
    const x0 = L + i * bw, gap = Math.min(bw * 0.28, 18), w = bw - gap;
    const dim = o.hl && !o.hl.includes(i) ? 0.35 : 1;
    if (o.stacked) {
      let acc = 0;
      o.series.forEach(se => { const v = se.vals[i]; if (v <= 0) return; const y1 = y(acc + v), y0 = y(acc); acc += v;
        s += `<rect class="hit" x="${x0 + gap / 2}" y="${y1}" width="${w}" height="${Math.max(0, y0 - y1 - 1)}" rx="2.5" fill="${se.color}" opacity="${dim}" data-tip="<b>${esc(o.tipCat ? o.tipCat[i] : c)}</b><br>${esc(se.name)} : ${n0(v)} ${o.unit || ''}"/>`; });
      if (o.topLbl) s += `<text x="${x0 + bw / 2}" y="${y(acc) - 5}" font-size="11.5" font-weight="600" fill="#4B5260" text-anchor="middle" opacity="${dim}">${n0(acc)}</text>`;
    } else {
      const k = o.series.length, gw = w / k;
      o.series.forEach((se, j) => { const v = se.vals[i];
        s += `<rect class="hit" x="${x0 + gap / 2 + j * gw}" y="${y(v)}" width="${Math.max(1, gw - 2)}" height="${Math.max(0, y(0) - y(v))}" rx="2.5" fill="${se.color}" data-tip="<b>${esc(o.tipCat ? o.tipCat[i] : c)}</b><br>${esc(se.name)} : ${n0(v)} ${o.unit || ''}"/>`; });
    }
    if (i % step === 0) {
      s += `<text x="${x0 + bw / 2}" y="${H - B + 16}" font-size="11.5" fill="${dim < 1 ? '#B4B8C0' : '#4B5260'}" text-anchor="middle">${esc(c)}</text>`;
      if (o.sub) s += `<text x="${x0 + bw / 2}" y="${H - B + 31}" font-size="10.5" fill="#8A909C" text-anchor="middle">${esc(o.sub[i])}</text>`;
    }
  });
  if (o.mark != null) { const xm = L + o.mark * bw; s += `<line x1="${xm}" x2="${xm}" y1="${T}" y2="${T + ph}" stroke="#14161B" stroke-dasharray="3 3"/><text x="${xm + 5}" y="${T + 11}" font-size="11" fill="#14161B">${esc(o.markTxt || '')}</text>`; }
  el.innerHTML = s + '</svg>';
}
function lines(el, o) { // o: cats, series [{name,color,vals,w}], mark, markTxt
  const W = Math.max(280, el.clientWidth), H = o.h || 240, L = 40, R = 14, T = 14, B = 40;
  const n = o.cats.length, pw = W - L - R, ph = H - T - B;
  const mx = niceMax(Math.max(...o.series.flatMap(s => s.vals)) * 1.08), x = i => L + i * pw / (n - 1), y = v => T + ph - v / mx * ph;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label || '')}">`;
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4; s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#ECEEF2"/><text x="${L - 8}" y="${y(v) + 4}" font-size="11.5" fill="#8A909C" text-anchor="end">${n0(v)}</text>`; }
  if (o.mark != null) { const xm = x(o.mark); s += `<rect x="${xm}" y="${T}" width="${W - R - xm}" height="${ph}" fill="#F5F9FF"/><line x1="${xm}" x2="${xm}" y1="${T}" y2="${T + ph}" stroke="#0064FE" stroke-dasharray="3 3"/><text x="${xm + 6}" y="${T + 12}" font-size="11.5" font-weight="600" fill="#0064FE">${esc(o.markTxt)}</text>`; }
  o.cats.forEach((c, i) => { s += `<text x="${x(i)}" y="${H - B + 17}" font-size="11.5" fill="#4B5260" text-anchor="middle">${esc(c)}</text>`; if (o.sub) s += `<text x="${x(i)}" y="${H - B + 31}" font-size="10.5" fill="#8A909C" text-anchor="middle">${esc(o.sub[i])}</text>`; });
  o.series.forEach(se => {
    const pts = se.vals.map((v, i) => [x(i), y(v)]).filter((p, i) => se.vals[i] != null);
    s += `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${se.color}" stroke-width="${se.w || 2.4}" stroke-linejoin="round" stroke-linecap="round" ${se.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    se.vals.forEach((v, i) => { s += `<circle class="hit" cx="${x(i)}" cy="${y(v)}" r="4" fill="#fff" stroke="${se.color}" stroke-width="2" data-tip="<b>${esc(o.cats[i])}${o.sub ? ', semaine du ' + esc(o.sub[i]) : ''}</b><br>${esc(se.name)} : ${n0(v)} unités"/>`; });
  });
  el.innerHTML = s + '</svg>';
}
function hbars(el, rows, o) { // rows: {label, sub, val, color, extra, tip}
  o = o || {}; const mx = Math.max(...rows.map(r => r.val), 1);
  el.innerHTML = `<div class="hb">` + rows.map(r => `<div class="hb-r hit" data-tip="${esc(r.tip || '')}"><div class="hb-l"><span class="dot" style="background:${r.color}"></span><span class="hb-t">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span></div><div class="hb-b"><i style="width:${(r.val / mx * 100).toFixed(1)}%;background:${r.color}"></i></div><div class="hb-v"><b>${n0(r.val)}</b>${r.extra || ''}</div></div>`).join('') + `</div>`;
}
function spark(vals, color) {
  const v = vals.filter(x => x != null); if (v.length < 2) return '';
  const W = 200, H = 34, mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const pts = vals.map((x, i) => x == null ? null : [i / (vals.length - 1) * W, H - 3 - (x - mn) / r * (H - 6)]).filter(Boolean);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts.map(p => p.map(z => z.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function dlt(cur, prev, inv) {
  if (!prev) return '<span class="muted">sans comparaison</span>';
  const d = cur / prev - 1, good = inv ? d < 0 : d > 0;
  if (Math.abs(d) < 0.005) return '<span>stable</span>';
  return `<span class="${good ? 'up' : 'dn'}">${ic(d > 0 ? 'up' : 'down')}${sg(d)}</span>`;
}

// ---------- calculs de la vue ----------
function compute(f) {
  const S = scope(f), days = S.days, lw = lastWeekDays(S);
  const sal = salesBy(S, days), units = sum(S.mods.map(i => sal[i]));
  const val = sum(S.mods.map(i => sal[i] * M[i].px));
  const prevU = prevSales(S);
  const prevV = (() => { if (S.f.p == 1) { const a = salesBy(S, [0, 1, 2, 3, 4, 5, 6]); return sum(S.mods.map(i => a[i] * M[i].px)); }
    let t = 0; const ws = S.f.p == 0 ? [5] : [4, 5]; ws.forEach(w => S.mods.forEach(i => t += histWeek(S, w, [i]) * M[i].px)); return t; })();
  const rup = ruptures(S, days), rupPrev = S.f.p == 1 ? ruptures(S, [0, 1, 2, 3, 4, 5, 6]) : null;
  const st = stockEnd(S), lwSal = salesBy(S, lw);
  const stockT = sum(S.mods.map(i => st[i])), lwT = sum(S.mods.map(i => lwSal[i]));
  const rep = reports(S, days);
  const si = sellIn(S), siT = sum(S.mods.map(i => si[i]));
  return { S, sal, units, val, prevU, prevV, rup, rupPrev, st, lwSal, stockT, lwT, jStock: lwT ? stockT / (lwT / 7) : 0, rep, si, siT };
}

function actions(C) {
  const S = C.S, out = [], lw = lastWeekDays(S);
  // 1. stock : modèle le plus exposé (jours de stock faibles et ruptures)
  const cand = S.mods.filter(i => C.lwSal[i] > 0).map(i => { const js = C.st[i] / (C.lwSal[i] / 7); return { i, js, r: C.rup.by[i] }; })
    .sort((a, b) => (a.js - a.r * 0.05) - (b.js - b.r * 0.05));
  if (cand.length) {
    const c = cand[0];
    const bySect = {}; S.pts.forEach(p => S.days.forEach(j => { const r = p.rp[j]; if (r && r.r.includes(c.i)) bySect[p.s] = (bySect[p.s] || 0) + 1; }));
    const top = Object.entries(bySect).sort((a, b) => b[1] - a[1])[0];
    const where = top && S.sects.length > 1 ? ` en priorité ${SECT[top[0]].n}` : '';
    out.push({ t: `Réassortir le ${M[c.i].m} ${M[c.i].n}${where}`, d: `${n0(c.r)} rupture${c.r > 1 ? 's' : ''} signalée${c.r > 1 ? 's' : ''} sur la période et ${c.js.toFixed(1).replace('.', ',')} jours de stock en rayon. Livraison à caler avant jeudi${top && S.sects.length > 1 ? ', avec ' + SECT[top[0]].sup : ''}.` });
  }
  // 2. prix concurrent : plus forte baisse de la dernière semaine, sinon plus grand écart
  const pr = CONC.map(c => {
    const a = concPrices(S, c.id, [0, 1, 2, 3, 4, 5, 6]), b = concPrices(S, c.id, [7, 8, 9, 10, 11, 12, 13]);
    const cur = S.endW === 1 ? b : a, ma = med(a.map(x => x.p)), mb = med(b.map(x => x.p));
    const byZ = {}; cur.forEach(x => (byZ[x.z] = byZ[x.z] || []).push(x.p));
    const zmin = Object.entries(byZ).map(([z, v]) => [z, med(v)]).sort((p, q) => p[1] - q[1])[0];
    const low = cur.filter(x => x.p < 0.95 * c.px).length / (cur.length || 1);
    return { c, ma, mb, zmin, low, drop: S.endW === 1 && ma && mb ? mb / ma - 1 : 0, n: cur.length };
  }).filter(x => x.n);
  const facing = x => x.c.face.map(id => MI[id]).filter(i => S.mods.includes(i));
  const pick = pr.filter(x => facing(x).length).sort((a, b) => (b.low - a.low) || (a.drop - b.drop))[0];
  if (pick) {
    const fi = facing(pick)[0], zm = pick.zmin;
    out.push({ t: `Répondre au ${pick.c.m} ${pick.c.n} vu à ${fc(zm[1])}${S.f.z.startsWith('c:') ? '' : ' à ' + zm[0]}`,
      d: `${pick.low > 0.02 ? pc(pick.low) + ' des relevés sont sous ' + fc(Math.round(pick.c.px * 0.95 / 500) * 500) + ' cette semaine. ' : ''}Face à lui, le ${M[fi].n} est à ${fc(M[fi].px)} : action prix ou bonus vendeur à proposer à la direction commerciale.` });
  }
  // 3. promoteurs peu réguliers
  const prs = {}; S.pts.forEach(p => { const o = prs[p.pr] = prs[p.pr] || { d: new Set(), s: p.s }; lw.forEach(j => { if (p.rp[j]) o.d.add(j); }); });
  const weak = Object.entries(prs).filter(([id, o]) => o.d.size <= 4);
  if (weak.length) {
    const bs = {}; weak.forEach(([id, o]) => bs[o.s] = (bs[o.s] || 0) + 1);
    const t = Object.entries(bs).sort((a, b) => b[1] - a[1])[0];
    out.push({ t: `Relancer ${weak.length} promoteur${weak.length > 1 ? 's' : ''} peu réguliers dans leurs rapports`, d: `Moins de 5 rapports sur 7 jours${S.sects.length > 1 ? `, dont ${t[1]} en secteur ${SECT[t[0]].n} (${SECT[t[0]].sup})` : ` (${SECT[t[0]].sup})`}. Sans rapport, les ruptures et les prix du point ne remontent pas.` });
  } else {
    out.push({ t: 'Garder le rythme des rapports', d: 'Tous les promoteurs du périmètre ont envoyé au moins 5 rapports sur 7 jours.' });
  }
  return out;
}

// ---------- rendu ----------
let SEG_DAYS = 'jour', SEG_PRO = 'top';
function render() {
  const C = compute(), S = C.S;
  const url = new URL(location.href); ['marque', 'zone', 'periode'].forEach(k => url.searchParams.delete(k));
  if (F.m) url.searchParams.set('marque', F.m); if (F.z) url.searchParams.set('zone', F.z); if (F.p !== 1) url.searchParams.set('periode', F.p);
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  const brands = F.m ? [F.m] : BR;
  const ptxt = PER_TXT[F.p], scopeTxt = `${F.m || 'TECNO, Infinix et itel'}, ${zoneTxt(S)}, ${ptxt}`;

  // à faire
  $('#todo').innerHTML = actions(C).map((a, k) => `<li><span class="n">${k + 1}</span><div><b>${esc(a.t)}</b><span>${esc(a.d)}</span></div></li>`).join('');

  // chiffres
  const rr = C.rup.rep ? C.rup.any / C.rup.rep : 0, rrp = C.rupPrev && C.rupPrev.rep ? C.rupPrev.any / C.rupPrev.rep : null;
  $('#kpis').innerHTML = [
    { l: 'Unités vendues', i: 'phone', v: n0(C.units), d: dlt(C.units, C.prevU) + `<span>vs ${PREV_TXT[F.p]}</span>` },
    { l: 'Valeur des ventes', i: 'cash', v: mio(C.val) + '<small>FCFA</small>', d: dlt(C.val, C.prevV) + '<span>au prix public</span>' },
    { l: 'Livré contre vendu', i: 'truck', v: C.units ? pc(C.siT / C.units) : '0\u00a0%', d: `<span>${n0(C.siT)} livrés pour ${n0(C.units)} vendus</span>` },
    { l: 'Rapports avec rupture', i: 'alert', v: pc(rr), d: rrp != null ? dlt(rr, rrp, true) + '<span>vs semaine d’avant</span>' : `<span>${n0(C.rup.any)} rapports sur ${n0(C.rup.rep)}</span>` },
    { l: 'Jours de stock en rayon', i: 'box', v: C.jStock.toFixed(1).replace('.', ','), d: `<span>${n0(C.stockT)} unités au ${S.endW ? '29/11' : '22/11'}</span>` },
  ].map(k => `<div class="kpi"><div class="l">${ic(k.i)}${k.l}</div><div class="v">${k.v}</div><div class="d">${k.d}</div></div>`).join('');

  // ventes par jour / semaine
  const segD = SEG_DAYS;
  $('#seg-days').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === segD));
  if (segD === 'jour') {
    const ser = brands.map(b => ({ name: b, color: BC[b], vals: S.days.map(j => { let t = 0; S.pts.forEach(p => { const r = p.rp[j]; if (r) S.mods.forEach(i => { if (M[i].m === b) t += r.v[i]; }); }); return t; }) }));
    vbars($('#c-days'), { cats: S.days.map(j => D.jours[j]), sub: S.days.map(j => D.jsem[j]), tipCat: S.days.map(j => D.jsem[j] + ' ' + D.jours[j]), series: ser, stacked: true, unit: 'unités', topLbl: S.days.length <= 7, label: 'Ventes par jour' });
    const bd = S.days.map((j, k) => sum(ser.map(s => s.vals[k]))), best = bd.indexOf(Math.max(...bd));
    $('#s-days').textContent = `Unités vendues par jour et par marque, ${zoneTxt(S)}. Meilleur jour : ${D.jsem[S.days[best]]} ${D.jours[S.days[best]]} (${n0(bd[best])}).`;
  } else {
    const ser = brands.map(b => ({ name: b, color: BC[b], vals: weekly(S, S.mods.filter(i => M[i].m === b)) }));
    const hl = F.p == 2 ? [6, 7] : [6 + Number(F.p)];
    vbars($('#c-days'), { cats: D.hsem, sub: D.hdeb, tipCat: D.hsem.map((w, k) => `${w}, semaine du ${D.hdeb[k]}`), series: ser, stacked: true, unit: 'unités', hl, topLbl: true, label: 'Ventes par semaine' });
    $('#s-days').textContent = `Unités vendues par semaine depuis début octobre, ${zoneTxt(S)}. La période choisie est mise en avant.`;
  }
  $('#lg-days').innerHTML = brands.map(b => `<span><i style="background:${BC[b]}"></i>${b}</span>`).join('');

  // ventes par modèle
  const prevMod = S.f.p == 1 ? salesBy(S, [0, 1, 2, 3, 4, 5, 6]) : null;
  const rowsM = S.mods.map(i => ({ i, v: C.sal[i] })).sort((a, b) => b.v - a.v);
  hbars($('#c-mod'), rowsM.map(r => ({ label: M[r.i].n, sub: F.m ? '' : M[r.i].m, val: r.v, color: BC[M[r.i].m],
    extra: prevMod && prevMod[r.i] ? `<small class="${r.v >= prevMod[r.i] ? 'up' : 'dn'}">${sg(r.v / prevMod[r.i] - 1)}</small>` : '',
    tip: `<b>${esc(M[r.i].m + ' ' + M[r.i].n)}</b><br>${n0(r.v)} unités, ${mio(r.v * M[r.i].px)} FCFA<br>Prix public ${fc(M[r.i].px)}` })));
  const top3 = rowsM.slice(0, 3), shareTop = C.units ? sum(top3.map(r => r.v)) / C.units : 0;
  $('#s-mod').textContent = `Les trois premiers modèles font ${pc(shareTop)} des unités${prevMod ? ' ; évolution sur la semaine d’avant à droite' : ''}.`;

  // ventes par zone
  let zrows;
  if (!F.z || F.z.startsWith('g:')) {
    zrows = S.sects.map(s => { const pts = S.pts.filter(p => p.s === s); let v = 0; pts.forEach(p => S.days.forEach(j => { const r = p.rp[j]; if (r) S.mods.forEach(i => v += r.v[i]); })); return { label: SECT[s].n, sub: SECT[s].sup, val: v, np: pts.length }; });
  } else {
    const zs = [...new Set(S.pts.map(p => p.z))];
    zrows = zs.map(z => { const pts = S.pts.filter(p => p.z === z); let v = 0; pts.forEach(p => S.days.forEach(j => { const r = p.rp[j]; if (r) S.mods.forEach(i => v += r.v[i]); })); return { label: z, sub: '', val: v, np: pts.length }; });
    if (zs.length === 1) { // une commune : détail par point de vente
      zrows = S.pts.map(p => { let v = 0; S.days.forEach(j => { const r = p.rp[j]; if (r) S.mods.forEach(i => v += r.v[i]); }); return { label: p.n, sub: PROM[p.pr].n, val: v, np: 1 }; });
    }
  }
  zrows.sort((a, b) => b.val - a.val);
  hbars($('#c-zone'), zrows.map(r => ({ label: r.label, sub: r.sub, val: r.val, color: F.m ? BC[F.m] : '#0064FE', extra: r.np > 1 ? `<small>${n0(r.val / r.np)} par point</small>` : '',
    tip: `<b>${esc(r.label)}</b><br>${n0(r.val)} unités${r.np > 1 ? `<br>${r.np} points de vente, ${n0(r.val / r.np)} unités par point` : ''}` })));
  $('#s-zone').textContent = zrows.length && zrows[0].np === 1 && zrows.length === S.pts.length && F.z.startsWith('c:') ? `Unités vendues par point de vente à ${F.z.slice(2)}.` : `Unités vendues ${!F.z || F.z.startsWith('g:') ? 'par secteur commercial, avec son chef de secteur' : 'par commune'}, ${PER_TXT[F.p]}.`;

  // livré contre vendu
  const sioCats = F.m ? S.mods : BR.map(b => b);
  const sioIn = F.m ? S.mods.map(i => C.si[i]) : BR.map(b => sum(S.mods.filter(i => M[i].m === b).map(i => C.si[i])));
  const sioOut = F.m ? S.mods.map(i => C.sal[i]) : BR.map(b => sum(S.mods.filter(i => M[i].m === b).map(i => C.sal[i])));
  vbars($('#c-sio'), { cats: F.m ? S.mods.map(i => M[i].n.replace(/ Pro\+?$/, m => m)) : BR, series: [{ name: 'Livré aux points', color: '#C9D3E3', vals: sioIn }, { name: 'Vendu aux clients', color: F.m ? BC[F.m] : '#0064FE', vals: sioOut }], unit: 'unités', h: 230, label: 'Livré contre vendu' });
  const ratio = C.units ? C.siT / C.units : 0;
  const worst = (F.m ? S.mods.map((i, k) => ({ n: M[i].n, r: sioOut[k] ? sioIn[k] / sioOut[k] : 0, o: sioOut[k] })) : BR.map((b, k) => ({ n: b, r: sioOut[k] ? sioIn[k] / sioOut[k] : 0, o: sioOut[k] }))).filter(x => x.o > 20).sort((a, b) => a.r - b.r)[0];
  $('#n-sio').innerHTML = `Les points ont reçu <b>${n0(C.siT)}</b> unités pour <b>${n0(C.units)}</b> vendues (${pc(ratio)}) : ${ratio < 0.95 ? 'le stock des points se vide' : ratio > 1.1 ? 'le stock des points gonfle' : 'livraisons et ventes sont équilibrées'}.${worst && ratio < 1.1 ? ` Le plus en retard : <b>${esc(worst.n)}</b>, livré à ${pc(worst.r)} de ses ventes.` : ''}`;

  // ruptures et stock
  const lw = lastWeekDays(S), rupLw = ruptures(S, lw);
  const strow = S.mods.map(i => { const js = C.lwSal[i] ? C.st[i] / (C.lwSal[i] / 7) : null; return { i, rr: C.rup.rep ? C.rup.by[i] / C.rup.rep : 0, nr: C.rup.by[i], st: C.st[i], js, v: C.sal[i] }; })
    .sort((a, b) => (a.js == null ? 999 : a.js) - (b.js == null ? 999 : b.js));
  const mxr = Math.max(...strow.map(r => r.rr), 0.01);
  $('#t-stock').innerHTML = `<thead><tr><th>Modèle</th><th class="r">Vendus</th><th>Rapports avec rupture</th><th class="r">Stock au ${S.endW ? '29/11' : '22/11'}</th><th class="r">Jours de stock</th><th>État</th></tr></thead><tbody>` +
    strow.map(r => { const js = r.js; const st = js == null ? ['p-n', 'Pas de vente'] : js < 6 ? ['p-bad', 'À réassortir'] : js < 9 ? ['p-warn', 'À surveiller'] : js > 25 ? ['p-n', 'Stock lourd'] : ['p-good', 'Correct'];
      return `<tr><td><div class="mod"><span class="dot" style="background:${BC[M[r.i].m]}"></span><b>${esc(M[r.i].n)}</b><span class="muted sm">${M[r.i].m}</span></div></td><td class="r">${n0(r.v)}</td><td><div style="display:flex;align-items:center;gap:10px"><div class="bar" style="flex:1"><i style="width:${(r.rr / mxr * 100).toFixed(1)}%;background:${r.rr > 0.03 ? '#D1342F' : '#E7A3A1'}"></i></div><span class="sm" style="min-width:52px;text-align:right">${pc(r.rr, 1)}</span></div></td><td class="r">${n0(r.st)}</td><td class="r"><b>${js == null ? '' : js.toFixed(1).replace('.', ',')}</b></td><td><span class="pill ${st[0]}">${st[1]}</span></td></tr>`; }).join('') + '</tbody>';

  // prix face aux concurrents
  const dd = S.days;
  $('#c-prix').innerHTML = `<div class="px">` + CONC.map(c => {
    const v = concPrices(S, c.id, dd), m = med(v.map(x => x.p));
    if (m == null) return `<div class="pc"><div class="h"><b>${esc(c.m + ' ' + c.n)}</b></div><p class="sub">Aucun relevé sur ce périmètre.</p></div>`;
    const daily = dd.map(j => med(concPrices(S, c.id, [j]).map(x => x.p)));
    const fdays = dd.slice(0, Math.min(3, dd.length)), ldays = dd.slice(-3);
    const m0 = med(concPrices(S, c.id, fdays).map(x => x.p)), m1 = med(concPrices(S, c.id, ldays).map(x => x.p));
    const tr = m0 && m1 ? m1 / m0 - 1 : 0;
    const face = c.face.map(id => MI[id]).filter(i => !F.m || M[i].m === F.m);
    return `<div class="pc"><div class="h"><b>${esc(c.m + ' ' + c.n)}</b><span>${n0(v.length)} relevés</span></div>
      <div class="pv">${n0(m)}<small> FCFA</small></div>
      <div class="tr">prix médian en boutique${Math.abs(tr) >= 0.005 ? `, <span class="${tr < 0 ? 'dn' : 'up'}">${sg(tr, 1)}</span> sur la période` : ', stable sur la période'}</div>
      ${spark(daily, tr < -0.005 ? '#D1342F' : '#8A909C')}
      <ul>${face.length ? face.map(i => { const e = M[i].px / m - 1; return `<li><span><span class="dot" style="background:${BC[M[i].m]};margin-right:6px"></span>${esc(M[i].n)} ${fc(M[i].px)}</span><em class="${e > 0.15 ? 'dn' : e < -0.05 ? 'up' : ''}">${sg(e)}</em></li>`; }).join('') : '<li class="muted">Pas de modèle de la marque choisie en face.</li>'}</ul></div>`;
  }).join('') + `</div><p class="note">Écart = notre prix public comparé au prix médian relevé en boutique. En rouge, nous sommes plus de 15 % au-dessus ; en vert, en dessous.</p>`;

  // promoteurs
  const pm = {}; S.pts.forEach(p => { const o = pm[p.pr] = pm[p.pr] || { id: p.pr, s: p.s, z: p.z, v: 0, rep: new Set(), plv: 0, ph: 0, nr: 0, np: 0 }; o.np++;
    S.days.forEach(j => { const r = p.rp[j]; if (!r) return; o.rep.add(j); o.nr++; o.plv += r.plv; o.ph += r.ph; S.mods.forEach(i => o.v += r.v[i]); }); });
  const pl = Object.values(pm); const avg = pl.length ? sum(pl.map(o => o.v)) / pl.length : 0;
  pl.forEach(o => { o.rr = o.rep.size / S.days.length; o.score = (o.v / (avg || 1)) * 0.7 + o.rr * 0.3; });
  pl.sort((a, b) => SEG_PRO === 'top' ? b.v - a.v : (a.score - b.score));
  $('#seg-pro').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === SEG_PRO));
  $('#t-pro').innerHTML = `<thead><tr><th>Promoteur</th><th class="r">Ventes</th><th class="r">vs moyenne</th><th class="r">Rapports</th><th class="r">Présentoir</th></tr></thead><tbody>` +
    pl.slice(0, 8).map(o => `<tr><td class="nm"><b>${esc(PROM[o.id].n)}</b><span>${esc(o.z)}, ${esc(SECT[o.s].n)}${o.np > 1 ? ', ' + o.np + ' kiosques' : ''}</span></td><td class="r"><b>${n0(o.v)}</b></td><td class="r ${o.v >= avg ? 'up' : 'dn'}">${avg ? sg(o.v / avg - 1) : ''}</td><td class="r">${o.rep.size}/${S.days.length}</td><td class="r">${o.nr ? pc(o.plv / o.nr) : ''}</td></tr>`).join('') + '</tbody>';
  const totRep = reports(S, S.days);
  $('#s-pro').textContent = `${pl.length} promoteurs sur le périmètre, ${n0(avg)} unités en moyenne chacun ; ${pc(totRep.n / (totRep.e || 1))} des rapports attendus reçus.`;
  const low = pl.filter(o => o.rr < 5 / 7).length;
  $('#n-pro').innerHTML = SEG_PRO === 'top' ? `Classés par unités vendues sur la période.` : `Classés par un score qui combine les ventes (70 %) et la régularité des rapports (30 %). ${low ? `<b>${low}</b> promoteur${low > 1 ? 's ont' : ' a'} envoyé moins de 5 rapports sur 7.` : ''}`;

  // lancement SPARK 50
  const iS50 = MI.T4, iS40 = MI.T2, iS40p = MI.T3;
  const w50 = weekly(S, [iS50]), w40 = weekly(S, [iS40]), w40p = weekly(S, [iS40p]);
  lines($('#c-lan'), { cats: D.hsem, sub: D.hdeb, series: [{ name: 'SPARK 50', color: '#0064FE', vals: w50, w: 3 }, { name: 'SPARK 40', color: '#7FA8E8', vals: w40 }, { name: 'SPARK 40 Pro', color: '#B9C2D0', vals: w40p, dash: 1 }], mark: 3, markTxt: 'Mise en rayon', label: 'Lancement du SPARK 50' });
  $('#lg-lan').innerHTML = `<span><i class="ln" style="background:#0064FE"></i>SPARK 50</span><span><i class="ln" style="background:#7FA8E8"></i>SPARK 40</span><span><i class="ln" style="background:#B9C2D0"></i>SPARK 40 Pro</span>`;
  const bef = (a) => sum(a.slice(0, 3)) / 3, aft = (a) => sum(a.slice(5, 8)) / 3;
  const core = [MI.T2, MI.T3, MI.T4, MI.T5]; const wc = weekly(S, core);
  const sh = wc[7] ? w50[7] / wc[7] : 0, cannib = bef(w40) ? aft(w40) / bef(w40) - 1 : 0, coreG = bef(wc) ? aft(wc) / bef(wc) - 1 : 0;
  $('#k-lan').innerHTML = `<div><b>${n0(w50[7])}</b><span>SPARK 50 vendus en S48</span></div><div><b>${pc(sh)}</b><span>du cœur de gamme TECNO</span></div><div><b class="${coreG >= 0 ? 'up' : 'dn'}">${sg(coreG)}</b><span>cœur de gamme, 3 sem. après contre 3 avant (SPARK 40 ${sg(cannib)})</span></div>`;

  // e-mail du lundi (semaine écoulée, toute la Côte d'Ivoire)
  renderMail();

  $('#maj').textContent = `Rapports des promoteurs mis à jour le ${D.maj}`;
}

function renderMail() {
  const C = compute({ m: '', z: '', p: 1 }), S = C.S, A = actions(C);
  const prevB = BR.map(b => sum(salesBy(S, [0, 1, 2, 3, 4, 5, 6]).filter((v, i) => M[i].m === b)));
  const curB = BR.map(b => sum(S.mods.filter(i => M[i].m === b).map(i => C.sal[i])));
  const rupB = BR.map(b => { let n = 0, r = 0; S.pts.forEach(p => S.days.forEach(j => { const x = p.rp[j]; if (!x) return; r++; if (x.r.some(i => M[i].m === b)) n++; })); return n / (r || 1); });
  const top = S.mods.map(i => ({ i, v: C.sal[i] })).sort((a, b) => b.v - a.v).slice(0, 3);
  const a06 = concPrices(S, 'S1', [7, 8, 9, 10, 11, 12, 13]).map(x => x.p), a06p = concPrices(S, 'S1', [0, 1, 2, 3, 4, 5, 6]).map(x => x.p);
  const low = a06.filter(x => x < 57000).length / (a06.length || 1);
  const w50 = weekly(S, [MI.T4]);
  $('#mail').innerHTML = `<div class="m-hd"><span>De</span><b>Tableau des ventes Côte d'Ivoire</b><span>À</span><b>Direction commerciale, chefs de secteur</b><span>Objet</span><b>Point du lundi 30/11 : ${n0(C.units)} unités la semaine dernière (${sg(C.units / C.prevU - 1)})</b></div>
  <div class="m-bd">
    <p>Bonjour à tous,</p>
    <p>Voici le point de la semaine du 23 au 29/11, à partir de ${n0(C.rep.n)} rapports de promoteurs sur ${n0(C.rep.e)} attendus.</p>
    <table><thead><tr><th>Marque</th><th>Unités</th><th>vs S47</th><th>Rapports avec rupture</th></tr></thead><tbody>
    ${BR.map((b, k) => `<tr><td>${b}</td><td>${n0(curB[k])}</td><td>${sg(curB[k] / prevB[k] - 1)}</td><td>${pc(rupB[k])}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td><b>${n0(C.units)}</b></td><td><b>${sg(C.units / C.prevU - 1)}</b></td><td><b>${pc(C.rup.any / C.rup.rep)}</b></td></tr></tbody></table>
    <ul>
      <li>Meilleures ventes : ${top.map(t => `${M[t.i].n} (${n0(t.v)})`).join(', ')}.</li>
      <li>Valeur des ventes au prix public : ${mio(C.val)} FCFA ; ${pc(C.siT / C.units)} des unités vendues ont été relivrées aux points.</li>
      <li>Concurrence : Galaxy A06 relevé à ${fc(med(a06))} en médiane (${fc(med(a06p))} la semaine d’avant), et sous 57 000 F dans ${pc(low)} des relevés.</li>
      <li>SPARK 50 : ${n0(w50[7])} unités, cinquième semaine après la mise en rayon.</li>
    </ul>
    <p><b>Cette semaine :</b></p>
    <ul>${A.map(a => `<li><b>${esc(a.t)}.</b> ${esc(a.d)}</li>`).join('')}</ul>
    <p>Le détail par zone, modèle et promoteur est dans le tableau des ventes.</p>
    <p>Bonne semaine,<br>Direction commerciale</p>
  </div>`;
}

function renderJumia() {
  const rows = D.jumia.map(r => ({ ...r, c: 1 })).concat(D.jumia_t.map(r => ({ ...r, c: 0 }))).sort((a, b) => a.med - b.med);
  const col = m => BC[m] || '#8A909C';
  $('#t-jumia').innerHTML = `<thead><tr><th>Modèle</th><th>Version</th><th class="r">Annonces</th><th class="r">À partir de</th><th class="r">Prix médian</th><th></th></tr></thead><tbody>` +
    rows.map(r => `<tr><td><div class="mod"><span class="dot" style="background:${col(r.m)}"></span><b>${esc(r.m + ' ' + r.n)}</b></div></td><td class="muted">${esc(r.var || '')}</td><td class="r">${r.nb}</td><td class="r">${fc(r.min)}</td><td class="r"><b>${fc(r.med)}</b></td><td><a href="${esc(r.ex)}" target="_blank" rel="noopener">voir</a></td></tr>`).join('') + '</tbody>';
  $('#s-jumia').textContent = `Relevé du ${D.jumia_date} sur jumia.ci, annonces neuves en stock, du moins cher au plus cher. Nos modèles sont dans la même liste pour comparer en ligne avec en ligne.`;
  $('#n-jumia').innerHTML = `En ligne, les prix sont plus hauts qu'en boutique pour toutes les marques : le Galaxy A06 y part de ${fc(D.jumia.find(r => r.n === 'Galaxy A06').min)}, contre environ 60 000 F relevés en rayon. ${D.jumia_absents.length ? `<b>${esc(D.jumia_absents.join(' et '))}</b> ne sont plus proposés neufs sur Jumia ce jour-là : leurs successeurs (Redmi A7 et 15C, Play 20C et X5c) prennent leur place.` : ''} Source : pages catalogue de jumia.ci, consultées le ${D.jumia_date}, prix affichés offre Black Friday comprise.`;
}

function initSeg() {
  $('#seg-days').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SEG_DAYS = b.dataset.k; render(); });
  $('#seg-pro').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SEG_PRO = b.dataset.k; render(); });
}
function foot() {
  const tot = sum(P.map(p => p.rp.filter(Boolean).length));
  $('#foot').innerHTML = `Ventes, ruptures, présentoirs et prix en boutique : rapports quotidiens des promoteurs (${P.length} points de vente, ${D.promoteurs.length} promoteurs, ${n0(tot)} rapports du 16 au 29/11). Livraisons et stocks : bons de livraison du distributeur et inventaires de fin de semaine. Semaines 41 à 46 : historique des ventes par secteur. Prix publics de nos modèles : grille en vigueur au 16/11. Prix en ligne : relevé jumia.ci du ${D.jumia_date}.`;
}

initFilters(); initSeg(); renderJumia(); foot(); render();
let lastW = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) > 20) { lastW = innerWidth; render(); } });
})();
