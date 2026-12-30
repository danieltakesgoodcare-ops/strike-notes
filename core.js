"use strict";
/* Strike Notes, the part without a screen: pages, merging two devices, geometry, writing a PDF. Tested by tests/core_test.js */
(function (root) {
const W = 1280, H = 1600;                      // 8 x 10 inches at 160 dots, 0.25 inch = 40
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
const copy = (o) => JSON.parse(JSON.stringify(o));
const meta = (b) => JSON.stringify([b.name, !!b.lab, !!b.hidden]);
const flat = (e) => e.shape === "cover" || e.shape === "tape";      // white out, and the covers of quiz.js: a filled box, no ink
const touch = (p) => { p.at = Math.max(Date.now(), (p.at || 0) + 1); return p; };
const r1 = (n) => Math.round(n * 10) / 10;
function newPage(from) { return { id: rid(), at: Date.now(), paper: (from && from.paper) || "grid", els: [], marks: [], date: new Date().toLocaleDateString(), ...(from && from.inf ? { inf: true } : {}) }; }
function newBook(name) { return { id: rid(), name: name || "Notebook", rev: 0, pages: [newPage()], gone: {}, base: {} }; }
function fromV2(st) { // the notebook of the first versions -> today's
  const b = newBook("My first notebook"); b.lab = !!st.lab;
  b.pages = st.pages.map((p) => Object.assign(newPage(), { paper: p.paper || "grid", title: p.title, date: p.date, locked: !!p.locked, marks: p.marks || [],
    els: (p.els || (p.strokes || []).map((s) => Object.assign({ t: "stroke" }, s))).map((e) => e.points ? Object.assign({}, e, { points: undefined, pts: e.points.map((q) => [r1(q.x), r1(q.y), r1(q.p || 1)]) }) : e) }));
  return b; }

/* Two devices changed the same notebook. mine.base says what each page looked like (its time) when we last agreed.
   A page only one side changed: that side wins. Both changed it: both are kept, one after the other. Nothing is dropped. */
function merge(mine, theirs) {
  const base = mine.base || {}, A = new Map(mine.pages.map((p) => [p.id, p])), B = new Map(theirs.pages.map((p) => [p.id, p])), out = [], extra = {};
  const gone = Object.assign({}, theirs.gone, mine.gone); let twice = 0;
  const keep = (id) => { const a = A.get(id), b = B.get(id), was = base[id];
    if (a && b) { if (a.at === b.at || a.at === was) return b; if (b.at === was) return a;
      const c = copy(b); c.id = rid(); c.at = Date.now(); c.title = ((b.title || "") + " (other device)").trim(); extra[id] = c; twice++; return a; }
    const one = a || b, side = a ? theirs : mine;
    if (side.gone && side.gone[id] && one.at === was) return null;      // deleted there, untouched here
    delete gone[id]; return one; };
  for (const p of theirs.pages) { const k = keep(p.id); if (k) { out.push(k); if (extra[p.id]) out.push(extra[p.id]); } }
  mine.pages.forEach((p, i) => { if (B.has(p.id)) return; const k = keep(p.id); if (!k) return;      // only here: goes behind the page it follows here
    let at = 0; for (let j = i - 1; j >= 0; j--) { const f = out.findIndex((q) => q.id === mine.pages[j].id); if (f >= 0) { at = f + 1; break; } } out.splice(at, 0, k); });
  if (!out.length) out.push(newPage());
  const first = mine.metaBase !== undefined && mine.metaBase !== meta(mine) ? mine : theirs;
  return { book: Object.assign({}, mine, { name: first.name, lab: first.lab, hidden: first.hidden, pages: out, gone, rev: theirs.rev, metaBase: meta(theirs), sentOrder: theirs.pages.map((p) => p.id).join(), base: Object.fromEntries(theirs.pages.map((p) => [p.id, p.at])) }), twice }; }
/* what the server needs: only the pages that changed since we last agreed */
function delta(b) { return { base: b.rev, name: b.name, lab: !!b.lab, hidden: !!b.hidden, order: b.pages.map((p) => p.id), gone: b.gone, pages: b.pages.filter((p) => b.base[p.id] !== p.at) }; }

function box(e) {
  if (e.t === "stroke") { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of e.pts) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return { x0: a, y0: b, x1: c, y1: d }; }
  if (e.t === "shape") return { x0: Math.min(e.x0, e.x1), y0: Math.min(e.y0, e.y1), x1: Math.max(e.x0, e.x1), y1: Math.max(e.y0, e.y1) };
  if (e.t === "text") { const L = e.text.split("\n"), s = e.size; return { x0: e.x, y0: e.y, x1: e.x + (e.w || Math.max(...L.map((l) => l.length)) * s * .55 || 20), y1: e.y + L.length * s * 1.2 }; }
  return { x0: e.x, y0: e.y, x1: e.x + e.w, y1: e.y + e.h }; }
function boxOf(els) { if (!els.length) return null; const o = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (const e of els) { const b = box(e); o.x0 = Math.min(o.x0, b.x0); o.y0 = Math.min(o.y0, b.y0); o.x1 = Math.max(o.x1, b.x1); o.y1 = Math.max(o.y1, b.y1); } return o; }
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function cross(a, b, c, d) { const f = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0; }
/* the lines an element is made of */
function lines(e) { if (e.t === "stroke") return e.pts; if (e.t === "shape" && e.shape === "line") return [[e.x0, e.y0], [e.x1, e.y1]]; const b = box(e);
  if (e.t === "shape" && e.shape === "ellipse") return Array.from({ length: 25 }, (_, i) => [(b.x0 + b.x1) / 2 + Math.cos(i * Math.PI / 12) * (b.x1 - b.x0) / 2, (b.y0 + b.y1) / 2 + Math.sin(i * Math.PI / 12) * (b.y1 - b.y0) / 2]);
  return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]]; }
function hit(e, x, y, d) { const b = box(e); if (x < b.x0 - d || x > b.x1 + d || y < b.y0 - d || y > b.y1 + d) return false; if (e.t === "text" || e.t === "img" || flat(e)) return true;
  const L = lines(e); if (L.length === 1) return Math.hypot(L[0][0] - x, L[0][1] - y) < d; for (let i = 1; i < L.length; i++) if (segDist(x, y, L[i - 1][0], L[i - 1][1], L[i][0], L[i][1]) < d) return true; return false; }
function inside(x, y, poly) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; }
/* Is this element inside the loop? Half of it has to be, so a neighbour the pen only brushes stays. A straight swipe through something counts too. */
function caught(e, poly) { const L = lines(e), P = []; for (let i = 0; i < L.length; i++) { P.push(L[i]); if (i) for (let k = 1; k < 5; k++) P.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k / 5, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k / 5]); }
  if (P.filter((q) => inside(q[0], q[1], poly)).length * 2 >= P.length) return true;
  if (e.t === "img" || flat(e)) return false;
  const a = poly[0], z = poly[poly.length - 1]; let len = 0; for (let i = 1; i < poly.length; i++) len += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
  if (Math.hypot(a[0] - z[0], a[1] - z[1]) < len * .6) return false;       // a loop, not a swipe
  if (e.t === "text") return poly.filter((q) => hit(e, q[0], q[1], 0)).length * 3 > poly.length || L.some((_, i) => i && cross(a, z, L[i - 1], L[i]));
  for (let i = 1; i < poly.length; i++) for (let k = 1; k < L.length; k++) if (cross(poly[i - 1], poly[i], L[k - 1], L[k])) return true; return false; }
function move(e, dx, dy) { if (e.t === "stroke") e.pts.forEach((q) => { q[0] = r1(q[0] + dx); q[1] = r1(q[1] + dy); }); else if (e.t === "shape") { e.x0 += dx; e.y0 += dy; e.x1 += dx; e.y1 += dy; } else { e.x += dx; e.y += dy; } return e; }
function scale(e, ox, oy, f) { const X = (v) => r1(ox + (v - ox) * f), Y = (v) => r1(oy + (v - oy) * f); if (e.t === "stroke") { e.pts.forEach((q) => { q[0] = X(q[0]); q[1] = Y(q[1]); }); e.width = r1(e.width * f); } else if (e.t === "shape") { e.x0 = X(e.x0); e.y0 = Y(e.y0); e.x1 = X(e.x1); e.y1 = Y(e.y1); }
  else { e.x = X(e.x); e.y = Y(e.y); if (e.t === "text") { e.size = r1(e.size * f); delete e.w; } else { e.w *= f; e.h *= f; } } return e; }

/* The eraser that takes only what it touches. -> null: not touched, else what is left of the element */
function rub(e, x, y, d) { if (flat(e) || !hit(e, x, y, d)) return null; if (e.t !== "stroke") return []; const P = [], parts = []; let run = [];
  e.pts.forEach((q, i) => { if (i) { const p = e.pts[i - 1], n = segDist(x, y, p[0], p[1], q[0], q[1]) < d ? Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.max(1, d / 4)) : 1; for (let k = 1; k < n; k++) P.push([r1(p[0] + (q[0] - p[0]) * k / n), r1(p[1] + (q[1] - p[1]) * k / n), p[2] + (q[2] - p[2]) * k / n]); } P.push(q); });
  for (const q of P) { if (Math.hypot(q[0] - x, q[1] - y) < d) { if (run.length > 1) parts.push(run); run = []; } else run.push(q); } if (run.length > 1) parts.push(run); return parts.map((pts) => Object.assign({}, e, { pts })); }
/* all there is on a page, the red crosses too */
function area(p) { return boxOf([...p.els, ...p.marks.map((m) => Object.assign({ t: "shape" }, m))]); }
/* An infinite canvas, put on one page you can print. The canvas itself stays as it is. */
function fitPage(p) { const n = newPage(p), b = area(p), m = 60; delete n.inf; n.els = copy(p.els); n.marks = copy(p.marks); if (p.title) n.title = p.title; if (!b) return n;
  const f = Math.min(1, (W - 2 * m) / Math.max(1, b.x1 - b.x0), (H - 2 * m) / Math.max(1, b.y1 - b.y0)), snap = (v) => f === 1 ? Math.round(v / 40) * 40 : v, dx = snap((W - (b.x1 - b.x0) * f) / 2 - b.x0 * f), dy = snap(m - b.y0 * f);
  for (const e of n.els) move(scale(e, 0, 0, f), r1(dx), r1(dy)); for (const k of n.marks) { k.x0 = k.x0 * f + dx; k.x1 = k.x1 * f + dx; k.y0 = k.y0 * f + dy; k.y1 = k.y1 * f + dy; } if (f < 1) n.cell = { f, x: dx, y: dy }; return n; }

/* Cross out what's in the loop; the good work goes to a new page behind this one. -> the new page, null (only crossed out), or false (nothing was in the loop) */
function crossOut(p, poly, carry) { const got = p.els.filter((e) => !e.struck && !flat(e) && caught(e, poly)); if (!got.length) return false; got.forEach((e) => { e.struck = true; });
  const b = boxOf(got); p.marks.push({ x0: b.x0 - 8, y0: b.y0 - 8, x1: b.x1 + 8, y1: b.y1 + 8 }); touch(p); return carry ? carryOn(p) : null; }
function carryOn(p) { const n = newPage(p); n.els = copy(p.els.filter((e) => !e.struck)); if (p.bg) n.bg = copy(p.bg); if (p.cell) n.cell = copy(p.cell); if (p.title) n.title = p.title; return n; }

/* A real PDF from one JPEG per page. box: the paper in points, 8 x 10 inches if nothing is said. inside: text that travels along as an attachment, so the notes can be edited again */
function pdf(jpegs, inside) { const enc = new TextEncoder(), parts = [], at = []; let n = 0; const put = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); n += b.length; }, obj = (i, s) => { at[i] = n; put(i + " 0 obj\n" + s); }, E = 3 + jpegs.length * 3;
  put("%PDF-1.4\n"); obj(1, `<</Type/Catalog/Pages 2 0 R${inside ? `/Names<</EmbeddedFiles<</Names[(strike-notes.json) ${E} 0 R]>>>>` : ""}>>\nendobj\n`); obj(2, `<</Type/Pages/Count ${jpegs.length}/Kids[${jpegs.map((_, i) => 3 + i * 3 + " 0 R").join(" ")}]>>\nendobj\n`);
  jpegs.forEach((j, i) => { const a = 3 + i * 3, [pw, ph] = (j.box || [576, 720]).map(r1), c = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`; obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I ${a + 2} 0 R>>>>/Contents ${a + 1} 0 R>>\nendobj\n`); obj(a + 1, `<</Length ${c.length}>>\nstream\n${c}\nendstream\nendobj\n`);
    obj(a + 2, `<</Type/XObject/Subtype/Image/Width ${j.w}/Height ${j.h}${j.colors ? `/ColorSpace[/Indexed/DeviceRGB ${j.last} <${j.colors}>]/BitsPerComponent 4/Filter/FlateDecode/DecodeParms<</Predictor 15/Colors 1/BitsPerComponent 4/Columns ${j.w}>>` : "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode"}/Length ${j.data.length}>>\nstream\n`); put(j.data); put("\nendstream\nendobj\n"); });
  if (inside) { const d = enc.encode(inside); obj(E, `<</Type/Filespec/F(strike-notes.json)/UF(strike-notes.json)/EF<</F ${E + 1} 0 R>>>>\nendobj\n`); obj(E + 1, `<</Type/EmbeddedFile/Subtype/application#2Fjson/Length ${d.length}>>\nstream\n`); put(d); put("\nendstream\nendobj\n"); }
  const x = n, N = E + (inside ? 2 : 0); put(`xref\n0 ${N}\n0000000000 65535 f \n` + at.slice(1).map((v) => String(v).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } return all; }
/* Older states of a note: every hour of the last two days, then one a day for 90 days. L: [{ key, at }] -> the ones that go */
function tooOld(L, now = Date.now()) { const days = new Set(), out = []; for (const v of [...L].sort((a, b) => b.at - a.at)) { const age = now - v.at; if (age < 48 * 36e5) continue; const d = new Date(v.at).toDateString(); if (age > 90 * 864e5 || days.has(d)) out.push(v); else days.add(d); } return out; }
const api = { W, H, meta, touch, rid, copy, r1, newPage, newBook, fromV2, merge, delta, box, boxOf, hit, inside, caught, move, scale, rub, area, fitPage, crossOut, carryOn, pdf, tooOld };
if (typeof module !== "undefined") module.exports = api; else root.C = api;
})(this);
