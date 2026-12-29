"use strict";
/* Strike Notes: circuits without a screen. Parts have two ends on a grid, like a drawing. solve = modified nodal analysis with Newton steps.
   read(strokes) turns a hand-drawn circuit into parts. Tested by tests/circuit_test.js */
(function (root) {
const KIND = { // name, letter, unit, starting value
  w: ["Wire", "", ""], r: ["Resistor", "R", "Ω", 1000], c: ["Capacitor", "C", "F", 1e-6], l: ["Inductor", "L", "H", 1e-3], v: ["Battery", "V", "V", 9], a: ["AC source", "V", "V", 5], i: ["Current source", "I", "A", .01],
  s: ["Switch", "S", ""], b: ["Lamp", "B", "Ω", 100], d: ["Diode", "D", ""], e: ["LED", "D", "V", 2], q: ["NPN transistor", "Q", "×", 100], p: ["PNP transistor", "Q", "×", 100], m: ["N-MOSFET", "M", "V", 2], o: ["Op-amp", "U", "V", 12], g: ["Ground", "", ""], n: ["Name", "", ""] };
const one = (k) => k === "g" || k === "n", three = (k) => "qpmo".includes(k), key = (p) => p[0] + "," + p[1];
/* values: 4.7k, 10u, 1M or 1Meg, 220 Ω, 9V */
const PRE = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, "μ": 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
function num(t) { const m = /^\s*([-+]?(?:\d+[.,]?\d*|[.,]\d+)(?:e[-+]?\d+)?)\s*(meg|[fpnuµμmkKMG])?\s*(?:ohms?|[ΩΩRFHVAx×]|hz)?\s*$/i.exec(t); if (!m) return NaN; const p = m[2] || ""; return +m[1].replace(",", ".") * (/^meg$/i.test(p) ? 1e6 : p ? PRE[p] ?? PRE[p.toLowerCase()] : 1); }
function nice(v, u = "") { if (!isFinite(v)) return "?"; const a = Math.abs(v); if (a < 1e-13) return "0 " + u; const [k, s] = a >= 9.995e8 ? [1e9, "G"] : a >= 9.995e5 ? [1e6, "M"] : a >= 999.5 ? [1e3, "k"] : a >= .9995 ? [1, ""] : a >= 9.995e-4 ? [1e-3, "m"] : a >= 9.995e-7 ? [1e-6, "µ"] : a >= 9.995e-10 ? [1e-9, "n"] : [1e-12, "p"]; return +(v / k).toPrecision(3) + " " + s + u; }
/* where a part connects */
function pins(e) { if (one(e.k)) return [e.a]; if (!three(e.k)) return [e.a, e.b]; const dx = Math.sign(e.b[0] - e.a[0]), dy = Math.sign(e.b[1] - e.a[1]), f = e.flip ? -1 : 1, px = dy * f, py = -dx * f;
  return e.k === "o" ? [[e.a[0] + px, e.a[1] + py], [e.a[0] - px, e.a[1] - py], e.b] : [e.a, [e.b[0] + 2 * px, e.b[1] + 2 * py], [e.b[0] - 2 * px, e.b[1] - 2 * py]]; } // op-amp: -, +, out. transistor: base, collector, emitter
const on = (p, a, b) => { const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(cr) > 1e-6) return false; const d = (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]); return d >= 0 && d <= (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; };
function names(parts) { const n = {}; for (const e of parts) { const L = KIND[e.k][1]; if (L) e.name = L + (n[L] = (n[L] || 0) + 1); } return parts; }

function build(parts) { // -> which points are one net
  const up = {}, find = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; }, add = (k) => { if (!(k in up)) up[k] = k; }, tie = (a, b) => { add(a); add(b); up[find(a)] = find(b); };
  const P = [], W = parts.filter((e) => e.k === "w"); for (const e of parts) for (const p of pins(e)) { add(key(p)); P.push(p); }
  for (const w of W) { tie(key(w.a), key(w.b)); for (const p of P) if (on(p, w.a, w.b)) tie(key(p), key(w.a)); }
  for (const e of parts) { if (e.k === "n") tie(key(e.a), "=" + e.v); if (e.k === "g") tie(key(e.a), "=0"); }
  const src = parts.find((e) => "vai".includes(e.k)), grounded = "=0" in up, zero = grounded ? find("=0") : src ? find(key(src.a)) : P.length ? find(key(P[0])) : "", id = new Map([[zero, 0]]);
  const net = (p) => { const f = find(key(p)); if (!id.has(f)) id.set(f, id.size); return id.get(f); };
  for (const e of parts) e.net = pins(e).map(net); return { n: id.size, net, grounded, W }; }

const VT = .02585, DIO = { d: [2.5e-9, 1.75] }; const led = (v) => [.01 / Math.exp((v || 2) / (2 * VT)), 2];
function gauss(A, z) { const n = z.length; for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; if (Math.abs(A[m][i]) < 1e-18) return null; if (m !== i) { [A[m], A[i]] = [A[i], A[m]]; [z[m], z[i]] = [z[i], z[m]]; }
  const r = A[i], d = r[i]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / d; if (!f) continue; const q = A[j]; for (let k = i; k < n; k++) q[k] -= f * r[k]; z[j] -= f * z[i]; } }
  for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let k = i + 1; k < n; k++) s -= A[i][k] * z[k]; z[i] = s / A[i][i]; } return z; }

class Sim {
  constructor(parts) { this.parts = parts; this.t = 0; this.soft = 2; this.fail = ""; Object.assign(this, build(parts)); this.els = parts.filter((e) => !"wgn".includes(e.k)); let m = this.n - 1; this.st = new Map(); for (const e of this.els) { const s = { v: 0, i: 0, x: [0, 0], mode: 0 }; if ("vao".includes(e.k)) s.row = m++; else if (e.k === "l") s.row = m++; this.st.set(e, s); } this.size = m; this.X = new Float64Array(m); }
  wave(e, t) { if (e.k !== "a") return e.v; const p = (t * (e.f || 60)) % 1; return e.v * (e.wave === "square" ? (p < .5 ? 1 : -1) : e.wave === "triangle" ? (p < .25 ? 4 * p : p < .75 ? 2 - 4 * p : 4 * p - 4) : Math.sin(2 * Math.PI * p)); }
  step(dt) { // dt 0: where it all settles (capacitors open, coils a wire)
    const N = this.size, t = this.t + dt, bare = this.soft > 0, V = (X, n) => n ? X[n - 1] : 0; let X = this.X, done = false;
    for (let it = 0; it < 120 && !done; it++) { const A = Array.from({ length: N }, () => new Float64Array(N)), z = new Float64Array(N); let moved = false;
      const g = (a, b, G) => { if (a) A[a - 1][a - 1] += G; if (b) A[b - 1][b - 1] += G; if (a && b) { A[a - 1][b - 1] -= G; A[b - 1][a - 1] -= G; } }, cur = (a, b, I) => { if (a) z[a - 1] -= I; if (b) z[b - 1] += I; }, vcc = (a, b, c, d, G) => { for (const [n, s] of [[a, 1], [b, -1]]) if (n) { if (c) A[n - 1][c - 1] += s * G; if (d) A[n - 1][d - 1] -= s * G; } };
      const src = (r, a, b, v) => { if (a) { A[a - 1][r] += 1; A[r][a - 1] += 1; } if (b) { A[b - 1][r] -= 1; A[r][b - 1] -= 1; } z[r] = v; };
      const junction = (s, j, v, Is, nn) => { const vt = nn * VT, crit = vt * Math.log(vt / (Is * Math.SQRT2)), o = s.x[j]; if (v > crit && Math.abs(v - o) > 2 * vt) { v = o > 0 ? (1 + (v - o) / vt > 0 ? o + vt * Math.log(1 + (v - o) / vt) : crit) : vt * Math.log(Math.max(v, vt) / vt); moved = true; } if (Math.abs(v - o) > 1e-4 + 1e-3 * Math.abs(v)) moved = true; s.x[j] = v; const e = Math.exp(Math.min(v / vt, 200)); return [Is * (e - 1), Is * e / vt + 1e-12, v]; };
      for (let i = 0; i < this.n - 1; i++) A[i][i] += 1e-10;
      for (const e of this.els) { const s = this.st.get(e), [a, b, c] = e.net, v = V(X, a) - V(X, b);
        if (e.k === "r" || e.k === "b") g(a, b, 1 / Math.max(e.v, 1e-3)); else if (e.k === "s") g(a, b, e.on ? 1e3 : 1e-11);
        else if (e.k === "v" || e.k === "a") src(s.row, b, a, this.wave(e, t)); else if (e.k === "i") cur(a, b, e.v);
        else if (e.k === "c") { if (dt) { const G = (bare ? 1 : 2) * e.v / dt; g(a, b, G); cur(a, b, -G * s.v - (bare ? 0 : s.i)); } }
        else if (e.k === "l") { const R = dt ? (bare ? 1 : 2) * e.v / dt : 1e-6; src(s.row, a, b, dt ? -R * s.i - (bare ? 0 : s.v) : 0); A[s.row][s.row] -= R; }
        else if (e.k === "d" || e.k === "e") { const [Is, nn] = e.k === "d" ? DIO.d : led(e.v), [I, G, u] = junction(s, 0, v, Is, nn); g(a, b, G); cur(a, b, I - G * u); s.I = [I, G, u]; }
        else if (e.k === "q" || e.k === "p") { const f = e.k === "q" ? 1 : -1, B = Math.max(e.v, 1), Is = 1e-14, [I1, G1, u1] = junction(s, 0, f * (V(X, a) - V(X, c)), Is, 1), [I2, G2, u2] = junction(s, 1, f * (V(X, a) - V(X, b)), Is, 1); // base-emitter, base-collector
          g(a, c, G1 / B); cur(a, c, f * (I1 - G1 * u1) / B); g(a, b, G2); cur(a, b, f * (I2 - G2 * u2)); vcc(b, c, a, c, G1); vcc(b, c, a, b, -G2); cur(b, c, f * (I1 - G1 * u1 - I2 + G2 * u2)); s.I = [I1, G1, u1, I2, G2, u2, f, B]; }
        else if (e.k === "m") { let gs = V(X, a) - V(X, c), ds = V(X, b) - V(X, c), D = b, S = c; const [g0, d0] = s.x; if (Math.abs(gs - g0) > 1) gs = g0 + Math.sign(gs - g0); if (Math.abs(ds - d0) > 4) ds = d0 + 4 * Math.sign(ds - d0); if (Math.abs(d0) > .02 && ds / d0 < .3) ds = d0 * .3; else if (Math.abs(d0) <= .02 && Math.abs(ds) > .5) ds = .5 * Math.sign(ds); if (Math.abs(gs - g0) + Math.abs(ds - d0) > 1e-4) moved = true; s.x = [gs, ds]; if (ds < 0) { gs -= ds; ds = -ds; D = c; S = b; } const K = .5, o = gs - e.v; let I = 0, gm = 0, go = 1e-10; if (o > 0) ds < o ? (I = K * (o * ds - ds * ds / 2), gm = K * ds, go = K * (o - ds) + 1e-10) : (I = K * o * o / 2, gm = K * o); vcc(D, S, a, S, gm); g(D, S, go); cur(D, S, I - gm * gs - go * ds); s.I = [I, gm, gs, go, ds, D === b ? 1 : -1]; }
        else if (e.k === "o") { const G = 1e5, d = V(X, b) - V(X, a), R = Math.max(e.v, .1); if (it) { const vo = V(X, c), was = s.mode; if (!s.mode && Math.abs(vo) > R * 1.0001) s.mode = Math.sign(vo); else if (s.mode && s.mode * d * G < R) s.mode = it > 40 ? s.mode : 0; if (s.mode !== was) moved = true; } const r = s.row; if (c) { A[c - 1][r] += 1; A[r][c - 1] += 1; } if (s.mode) z[r] = s.mode * R; else { if (b) A[r][b - 1] -= G; if (a) A[r][a - 1] += G; A[r][r] -= 1e-3; } } }
      const Y = gauss(A, z); if (!Y || Y.some((q) => !isFinite(q))) { this.fail = "This can't run yet: a source has nothing between its two ends, or two sources fight each other."; return false; }
      const curved = this.els.some((e) => "deqpmo".includes(e.k)); let far = 0; for (let i = 0; i < N; i++) far = Math.max(far, Math.abs(Y[i] - X[i]) / (1e-6 + 1e-4 * Math.abs(Y[i]))); X = Y; done = !curved || it > 0 && !moved && far < 1; }
    this.fail = ""; this.X = X; this.t = t; if (dt && this.soft) this.soft--;
    for (const e of this.els) { const s = this.st.get(e), [a, b, c] = e.net, v = V(X, a) - V(X, b), was = s.v; let i = 0;
      if (e.k === "r" || e.k === "b") i = v / Math.max(e.v, 1e-3); else if (e.k === "s") i = v * (e.on ? 1e3 : 1e-11); else if (e.k === "v" || e.k === "a") i = -X[s.row]; else if (e.k === "i") i = e.v; else if (e.k === "c") i = dt ? (bare ? e.v / dt * (v - was) : 2 * e.v / dt * (v - was) - s.i) : 0; else if (e.k === "l") i = X[s.row];
      else if (e.k === "d" || e.k === "e") i = s.I[0] + s.I[1] * (v - s.I[2]); else if ("qp".includes(e.k)) { const [I1, G1, u1, I2, G2, u2, f, B] = s.I, x1 = I1 + G1 * (f * (V(X, a) - V(X, c)) - u1), x2 = I2 + G2 * (f * (V(X, a) - V(X, b)) - u2); s.ib = f * (x1 / B + x2); i = f * (x1 - x2 - x2); s.ie = -(s.ib + i); }
      else if (e.k === "m") { i = s.I[5] * (s.I[0]); } else if (e.k === "o") i = X[s.row];
      s.v = v; s.i = i; } this.flows = null; return done; }
  volt(p) { const n = this.net(p); return n ? this.X[n - 1] || 0 : 0; }
  of(e) { const s = this.st.get(e); if (!s) return { v: 0, i: 0, p: 0 }; const X = this.X, V = (n) => n ? X[n - 1] : 0; if ("qpm".includes(e.k)) { const v = V(e.net[1]) - V(e.net[2]); return { v, i: s.i, p: v * s.i, ib: s.ib || 0 }; } if (e.k === "o") return { v: V(e.net[2]), i: -s.i, p: 0 }; if ("va".includes(e.k)) return { v: -s.v, i: s.i, p: s.v * s.i }; return { v: s.v, i: s.i, p: s.v * s.i }; }
  into(e) { const s = this.st.get(e); if (!s) return pins(e).map(() => 0); if (e.k === "o") return [0, 0, s.i]; if ("qp".includes(e.k)) return [s.ib, s.i, s.ie]; if (e.k === "m") return [0, s.i, -s.i]; const i = "va".includes(e.k) ? s.i : s.i; return [i, -i]; } // current that goes into each pin, out of the net
  wires() { // how much runs through every piece of wire
    if (this.flows) return this.flows; const need = new Map(), P = new Map(); for (const e of this.parts) { const I = e.k === "w" ? [0, 0] : this.into(e); pins(e).forEach((p, j) => { P.set(key(p), p); need.set(key(p), (need.get(key(p)) || 0) + (I[j] || 0)); }); }
    const seg = []; for (const w of this.W) { const L = [...P.values()].filter((p) => on(p, w.a, w.b)).sort((p, q) => Math.hypot(p[0] - w.a[0], p[1] - w.a[1]) - Math.hypot(q[0] - w.a[0], q[1] - w.a[1])); for (let i = 1; i < L.length; i++) if (key(L[i]) !== key(L[i - 1])) seg.push({ a: L[i - 1], b: L[i], i: 0 }); }
    const near = new Map(); for (const s of seg) for (const p of [s.a, s.b]) { if (!near.has(key(p))) near.set(key(p), []); near.get(key(p)).push(s); }
    const seen = new Set(), ground = (k) => this.parts.some((e) => e.k === "g" && key(e.a) === k); for (const start of [...near.keys()].sort((a, b) => ground(b) - ground(a))) { if (seen.has(start)) continue; seen.add(start); const order = [[start, null]]; for (let q = 0; q < order.length; q++) for (const s of near.get(order[q][0])) { const o = key(s.a) === order[q][0] ? key(s.b) : key(s.a); if (!seen.has(o)) { seen.add(o); order.push([o, s, order[q][0]]); } }
      const sum = new Map(order.map(([k]) => [k, need.get(k) || 0])); for (let q = order.length - 1; q > 0; q--) { const [k, s, from] = order[q], f = sum.get(k); s.i = key(s.a) === from ? f : -f; sum.set(from, sum.get(from) + f); } }
    return this.flows = seg; } }
/* a good speed: about one swing, or one filling of a capacitor, in two seconds */
function pace(parts) { const F = parts.filter((e) => e.k === "a").map((e) => e.f || 60); if (F.length) return .5 / Math.min(...F); const mid = (k, d) => { const L = parts.filter((e) => k.includes(e.k)).map((e) => e.v).sort((a, b) => a - b); return L.length ? L[L.length >> 1] : d; }, R = mid("rb", 100), c = mid("c", 0), l = mid("l", 0); if (c && l) return Math.max(Math.sqrt(l * c) * 3, 1e-9); return c ? R * c : l ? l / R : .01; }

/* ---------- a drawing -> parts ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), lenOf = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += dist(P[i - 1], P[i]); return s; }, boxOf = (P) => { const x = P.map((p) => p[0]), y = P.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }, mean = (P) => [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
function even(P, d) { const o = [P[0]]; let left = d; for (let i = 1; i < P.length; i++) { let a = P[i - 1]; const b = P[i]; let L = dist(a, b); while (L >= left && L > 0) { a = [a[0] + (b[0] - a[0]) * left / L, a[1] + (b[1] - a[1]) * left / L]; o.push(a); L -= left; left = d; } left -= L; } if (dist(o.at(-1), P.at(-1)) > d * .3 || o.length < 2) o.push(P.at(-1)); return o; }
function thin(P, t) { if (P.length < 3) return P.slice(); const a = P[0], b = P.at(-1), L = dist(a, b); let m = 0, at = 0; for (let i = 1; i < P.length - 1; i++) { const d = L < 1e-6 ? dist(P[i], a) : Math.abs((b[0] - a[0]) * (a[1] - P[i][1]) - (a[0] - P[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; at = i; } } return m <= t ? [a, b] : [...thin(P.slice(0, at + 1), t).slice(0, -1), ...thin(P.slice(at), t)]; }
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), turn = (x) => { while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };

function read(strokes) { // [[x, y], ...] each -> { parts, unsure } or null
  strokes = strokes.map((s) => s.map((p) => [p[0], p[1]])).filter((s) => s.length > 1 && lenOf(s) > 3); if (!strokes.length) return null;
  const all = boxOf(strokes.flat()), big = Math.max(all[2] - all[0], all[3] - all[1]), U = Math.max(big / 100, 1.5), S = [], parts = [], wires = [];
  for (const s of strokes) { const P = even(s, U), L = lenOf(P), b = boxOf(P), size = Math.max(b[2] - b[0], b[3] - b[1]); S.push({ P, L, b, size, gap: dist(P[0], P.at(-1)), K: thin(P, U * 1.1), straight: dist(P[0], P.at(-1)) / L > .93, mid: mean(P) }); }
  const inside = (s, o) => s !== o && s.mid[0] > o.b[0] && s.mid[0] < o.b[2] && s.mid[1] > o.b[1] && s.mid[1] < o.b[3] && s.size < o.size, used = new Set(), use = (...L) => L.forEach((s) => used.add(s));
  const part = (k, a, b, more) => { const e = { k, a, b, ...more }; parts.push(e); return e; };
  // circles: a source, or what stands inside
  for (const s of S) { if (s.gap > s.size * .35 || s.size > big * .58 || s.size < U * 5) continue; const c = [(s.b[0] + s.b[2]) / 2, (s.b[1] + s.b[3]) / 2], [sd, m] = roundness(s.P, c); if (sd / m > .13 && !loop(s, U) || s.K.length < 6 && s.L < 6 * m * .9) continue; s.round = m; s.c = c; }
  const circles = S.filter((s) => s.round).filter((s, _, L) => !L.some((o) => o !== s && inside(s, o)));
  const ends = () => S.filter((s) => !used.has(s) && !s.round).flatMap((s) => [s.P[0], s.P.at(-1)]);
  const across = (c, r) => { // which way a part lies: where the wires come in
    let h = 0, v = 0; for (const p of ends()) { const d = dist(p, c); if (d < r * .6 || d > r * 1.7) continue; Math.abs(p[0] - c[0]) > Math.abs(p[1] - c[1]) ? h++ : v++; } return h > v; };
  for (const s of circles) { const In = S.filter((o) => !used.has(o) && inside(o, s) && o !== s); let k = "v", flip = false; const h = (use(s, ...In), across(s.c, s.round)), r = s.round;
    const st = In.filter((o) => o.straight), cx = st.some((p, i) => st.slice(i + 1).some((q) => crosses(p, q) && p.size > r * .8 && q.size > r * .8)), tri = In.find((o) => o.gap < o.size * .35 && o.K.length >= 4 && o.K.length <= 6);
    const wave = In.find((o) => !o.straight && o.gap > o.size * .5 && o.L / o.gap > 1.05 && o.K.length >= 3), arrow = In.find((o) => o.straight && o.size > r * .8) && In.length >= 2 && In.length <= 3 && !cx;
    const pm = tri ? null : plusOf(In, r);
    if (tri) k = "e"; else if (pm) k = "v"; else if (cx) k = "b"; else if (In.length === 1 && wave) k = "a"; else if (arrow && !In.some((o) => o.straight && o.size < r * .5 && dist(o.mid, s.c) > r * .3 && In.length > 3)) k = st.length === In.length && In.length === 3 && st.filter((o) => o.size < r * .8).length === 3 ? "v" : "i";
    const plus = pm || st.map((p, i) => st.slice(i + 1).find((q) => crosses(p, q)) ? p.mid : null).find(Boolean); const zero = plus && plus.minus || s.c; if (k === "v" && plus) flip = h ? plus[0] < zero[0] : plus[1] > zero[1]; if (k === "b" && !cx) k = "v";
    const A = h ? [s.c[0] - r, s.c[1]] : [s.c[0], s.c[1] + r], B = h ? [s.c[0] + r, s.c[1]] : [s.c[0], s.c[1] - r]; part(k, flip ? B : A, flip ? A : B); }
  // resistors (zigzag) and coils (loops) can sit in the middle of a long stroke
  for (const s of S) { if (used.has(s)) continue; const Z = zigzag(s, U) || coil(s, U); if (!Z) continue; use(s); part(Z.k, s.P[Z.i], s.P[Z.j]); if (Z.i > 2 && lenOf(s.P.slice(0, Z.i + 1)) > U * 4) wires.push(s.P.slice(0, Z.i + 1)); if (Z.j < s.P.length - 3 && lenOf(s.P.slice(Z.j)) > U * 4) wires.push(s.P.slice(Z.j)); }
  // small closed boxes: a resistor. closed triangles: diode or op-amp
  for (const s of S) { if (used.has(s) || s.gap > s.size * .3 || s.size > big * .4 || s.size < U * 4) continue; let K = s.K.slice(); if (dist(K[0], K.at(-1)) < s.size * .3) K.pop(); K = K.filter((p, i) => { const a = K[(i + K.length - 1) % K.length], b = K[(i + 1) % K.length]; return Math.abs(turn(ang(p, b) - ang(a, p))) > .45; });
    const w = s.b[2] - s.b[0], h = s.b[3] - s.b[1], area = Math.abs(s.P.reduce((a, p, i) => { const q = s.P[(i + 1) % s.P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 / (w * h);
    if (area > .75 && Math.max(w, h) / Math.min(w, h) > 1.6) { use(s); const c = [(s.b[0] + s.b[2]) / 2, (s.b[1] + s.b[3]) / 2]; w > h ? part("r", [s.b[0], c[1]], [s.b[2], c[1]]) : part("r", [c[0], s.b[1]], [c[0], s.b[3]]); continue; }
    if (area > .3 && area < .68 && K.length >= 3 && K.length <= 5) { const c = mean(K.slice(0, 3)), hz = tip(s), T = hz.tip, B = hz.base, dir = [T[0] - B[0], T[1] - B[1]], n = Math.hypot(...dir), bar = S.find((o) => !used.has(o) && o !== s && o.straight && o.size > n * .4 && o.size < n * 2 && Math.min(...o.P.map((p) => dist(p, T))) < n * .35 && Math.abs(((o.P.at(-1)[0] - o.P[0][0]) * dir[0] + (o.P.at(-1)[1] - o.P[0][1]) * dir[1]) / o.L / n) < .45);
      if (bar) { const near = S.filter((o) => !used.has(o) && o !== s && o !== bar && o.size < n * 1.1 && o.size > U && dist(o.mid, c) < n * 1.9 && dist(o.mid, c) > n * .45 && !touches(o, S, used, [s, bar, o], U * 3) && (() => { const R = o.P.map((p) => dist(p, c)); const f = o.P.reduce((m, p) => dist(p, o.P[0]) > dist(m, o.P[0]) ? p : m), q = Math.abs((f[0] - o.P[0][0]) * dir[0] + (f[1] - o.P[0][1]) * dir[1]) / n / Math.max(dist(f, o.P[0]), 1); return Math.max(...R) - Math.min(...R) > o.size * .7 && q > .34 && q < .94; })()); const isLed = near.length >= 2; /* two slanted arrows, not a label */ use(s, bar); if (isLed) use(...near); part(isLed ? "e" : "d", B, T); }
      else { use(s); const g = n / 2; S.filter((o) => !used.has(o) && inside(o, s)).forEach((o) => use(o)); part("o", B, T, { flip: false, half: g }); } } }
  // lines side by side: ground, battery, capacitor
  const bars = S.filter((s) => !used.has(s) && s.straight && s.size < big * .35 && s.size > U * 1.5), dir = (s) => ang(s.P[0], s.P.at(-1)), par = (a, b) => { const d = Math.abs(turn(2 * (dir(a) - dir(b)))) / 2; return d < .38; };
  const off = (a, b) => { const d = dir(a), v = [b.mid[0] - a.mid[0], b.mid[1] - a.mid[1]]; return [v[0] * Math.cos(d) + v[1] * Math.sin(d), -v[0] * Math.sin(d) + v[1] * Math.cos(d)]; }; // along, beside
  for (const s of bars.slice().sort((a, b) => b.size - a.size)) { if (used.has(s)) continue; const near = bars.filter((o) => o !== s && !used.has(o) && par(s, o) && Math.abs(off(s, o)[0]) < s.L * .35 && Math.abs(off(s, o)[1]) < s.L * 1.3 && Math.abs(off(s, o)[1]) > U * .8).sort((a, b) => Math.abs(off(s, a)[1]) - Math.abs(off(s, b)[1])); if (near.length < 2) continue; const side = Math.sign(off(s, near[0])[1]), same = near.filter((o) => Math.sign(off(s, o)[1]) === side); let L = s.L; const row = []; for (const o of same) if (o.L < L * .92) { row.push(o); L = o.L; } if (row.length >= 2 && !joined(row.at(-1), S, used, [s, ...row], U)) { use(s, ...row); part("g", s.mid); } }
  const pairs = []; for (const s of bars) for (const o of bars) { if (s === o || used.has(s) || used.has(o) || !par(s, o) || s.L < o.L) continue; const [al, be] = off(s, o); if (Math.abs(al) < s.L * .3 && Math.abs(be) > U * .8 && Math.abs(be) < s.L * 1.1 && o.L > s.L * .25) { const js = joined(s, S, used, [s, o], U), jo = joined(o, S, used, [s, o], U); if (js && jo) pairs.push([Math.abs(be), s, o]); } }
  for (const [, s, o] of pairs.sort((a, b) => a[0] - b[0])) { if (used.has(s) || used.has(o)) continue; use(s, o); const bat = o.L < s.L * .74; part(bat ? "v" : "c", bat ? o.mid : s.mid, bat ? s.mid : o.mid); }
  // what is left and touches something is wire; the rest is writing
  const span = parts.length ? Math.max(...parts.map((e) => e.b ? dist(e.a, e.b) : 0)) : 0, tol = Math.max(U * 5, Math.min(span * .3, U * 8)), rest = S.filter((s) => !used.has(s)); const T = () => [...parts.flatMap((e) => e.b ? spots(e) : [e.a])];
  let live = wires.map((P) => ({ P })), grew = true; const cand = new Set(rest.filter((s) => s.L > U * 3.5)); while (grew) { grew = false; for (const s of cand) { const E = [s.P[0], s.P.at(-1)], hit = E.filter((p) => T().some((q) => dist(p, q) < tol) || live.some((w) => gapTo(p, w.P) < tol * .8)).length + live.filter((w) => [w.P[0], w.P.at(-1)].some((p) => gapTo(p, s.P) < tol * .8)).length; if (hit) { live.push(s); cand.delete(s); grew = true; } } }
  if (!parts.length) return null; return tidy(parts, live.map((s) => thin(s.P, U * 2.2)), tol, strokes.length); }
function spots(e) { if (e.k !== "o") return [e.a, e.b]; const n = dist(e.a, e.b), px = (e.b[1] - e.a[1]) / n, py = -(e.b[0] - e.a[0]) / n, h = n / 4; return [[e.a[0] + px * h, e.a[1] + py * h], [e.a[0] - px * h, e.a[1] - py * h], e.b]; }
const gapTo = (p, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L)) : 0; m = Math.min(m, Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))); } return m; };
function crosses(p, q) { const a = p.P[0], b = p.P.at(-1), c = q.P[0], d = q.P.at(-1), f = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0; }
/* how round: people draw a circle as a leaning egg, so the egg is made round first. An egg much longer than wide is something else */
function roundness(P, c) { const of = (Q, c) => { const R = Q.map((p) => dist(p, c)), m = R.reduce((a, b) => a + b) / R.length; return [Math.sqrt(R.reduce((a, r) => a + (r - m) ** 2, 0) / R.length), m]; }, a = of(P, c); if (a[0] / a[1] <= .13) return a; const o = mean(P); let xx = 0, yy = 0, xy = 0; for (const p of P) { const x = p[0] - o[0], y = p[1] - o[1]; xx += x * x; yy += y * y; xy += x * y; } const t = Math.atan2(2 * xy, xx - yy) / 2, C = Math.cos(t), D = Math.sin(t), Q = P.map((p) => { const x = p[0] - o[0], y = p[1] - o[1]; return [x * C + y * D, y * C - x * D]; }), sx = Math.sqrt(Q.reduce((s, q) => s + q[0] ** 2, 0) / Q.length), sy = Math.sqrt(Q.reduce((s, q) => s + q[1] ** 2, 0) / Q.length); if (sx > sy * 1.6) return a; const e = of(Q.map((q) => [q[0] * sy / sx, q[1]]), [0, 0]); return e[0] / e[1] < .1 ? [e[0] / e[1] * a[1], a[1]] : a; }
/* a sloppy circle: once around in one bend, no corners, and it fills its box as a circle does (a triangle fills half, a box all) */
function loop(s, U) { const P = even(s.P, s.L / 40), n = P.length, T = []; for (let i = 3; i < n - 3; i++) T.push(turn(ang(P[i], P[i + 3]) - ang(P[i - 3], P[i]))); if (T.length < 20) return false; const big = Math.max(...T.map(Math.abs)), sum = T.reduce((a, t) => a + t, 0) / 3, back = T.reduce((a, t) => a + (t * sum < 0 ? Math.abs(t) : 0), 0) / 3; const w = s.b[2] - s.b[0], h = s.b[3] - s.b[1], area = Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 / (w * h);
  return big < 1.45 && Math.abs(sum) > 4 && back < .6 && area > .6 && area < .9 && Math.max(w, h) < Math.min(w, h) * 1.9; }
/* a plus in a circle: two short lines, about upright to each other, that meet in the middle of at least one of them, also when they don't quite cross -> where it is */
function plusOf(In, r) { if (In.length < 2 || In.length > 4) return null; for (const p of In) for (const q of In) { if (p === q || p.size > r * 1.1 || q.size > r * 1.1 || dist(p.P[0], p.P.at(-1)) < p.L * .6 || dist(q.P[0], q.P.at(-1)) < q.L * .6) continue; const d = Math.abs(Math.sin(ang(p.P[0], p.P.at(-1)) - ang(q.P[0], q.P.at(-1)))); if (d < .75) continue; let m = 1e9, at = 0; p.P.forEach((x, i) => { const g = gapTo(x, q.P); if (g < m) { m = g; at = i; } }); const f = at / (p.P.length - 1); if (m < r * .3 && f > .22 && f < .78) { const o = In.find((o) => o !== p && o !== q && o.straight), at2 = p.P[at]; return Object.assign([at2[0], at2[1]], { minus: o && o.mid }); } } return null; }
const touches = (s, S, used, not, t) => S.some((o) => !not.includes(o) && !used.has(o) && !o.round && o.L > s.L * 1.3 && [o.P[0], o.P.at(-1)].some((p) => gapTo(p, s.P) < t));
const joined = (s, S, used, not, U) => S.some((o) => !not.includes(o) && [o.P[0], o.P.at(-1)].some((p) => dist(p, s.mid) < Math.max(s.L * .33, U * 2.5) && gapTo(p, s.P) < Math.max(U * 3.5, s.L * .25)) && o.L > s.L * .35);
function tip(s) { // the point of a triangle that lies level or upright, and the middle of its base
  const [x0, y0, x1, y1] = s.b, w = x1 - x0, h = y1 - y0, c = [(x0 + x1) / 2, (y0 + y1) / 2], side = (f) => { const L = s.P.filter(f); const b = L.length ? boxOf(L) : [0, 0, 0, 0]; return [b[2] - b[0], b[3] - b[1]]; }, q = .22;
  const wide = [side((p) => p[0] < x0 + q * w)[1] / h, side((p) => p[0] > x1 - q * w)[1] / h, side((p) => p[1] < y0 + q * h)[0] / w, side((p) => p[1] > y1 - q * h)[0] / w], i = wide.indexOf(Math.max(...wide)), at = [[x0, c[1]], [x1, c[1]], [c[0], y0], [c[0], y1]]; return { base: at[i], tip: at[i ^ 1] }; }
function zigzag(s, U) { const K = thin(s.P, U * .9), n = K.length; if (n < 6) return null; let best = null; for (let i = 0; i < n - 3; i++) { let j = i + 1, sign = 0; while (j < n - 1) { const t = turn(ang(K[j], K[j + 1]) - ang(K[j - 1], K[j])), L1 = dist(K[j - 1], K[j]), L2 = dist(K[j], K[j + 1]); if (Math.abs(t) < .7 || sign && Math.sign(t) === sign || j > i + 1 && j < n - 2 && (L2 > L1 * 2.6 || L1 > L2 * 2.6)) break; sign = Math.sign(t); j++; } if (!best || j - i > best.j - best.i) best = { i, j }; }
  let { i, j } = best; if (j - i < 5) return null; const at = (p) => s.P.reduce((m, q, k) => dist(q, p) < dist(s.P[m], p) ? k : m, 0), med = [...Array(j - i).keys()].map((k) => dist(K[i + k], K[i + k + 1])).sort((a, b) => a - b)[(j - i) >> 1]; while (dist(K[i], K[i + 1]) > med * 1.7 && j - i > 4) i++; while (dist(K[j - 1], K[j]) > med * 1.7 && j - i > 4) j--;
  const a = at(K[i]), b = at(K[j]); return a < b ? { k: "r", i: a, j: b } : null; }
function coil(s, U) { // loops or humps in a row: it keeps turning the same way, or goes up and comes back down between sharp cusps
  const P = s.P, n = P.length; if (n < 24) return null; const T = []; for (let i = 2; i < n - 2; i++) T[i] = turn(ang(P[i], P[i + 2]) - ang(P[i - 2], P[i])); let pos = 0, neg = 0, a = -1, b = -1; for (let i = 2; i < n - 2; i++) { if (T[i] > .12) pos += T[i]; if (T[i] < -.12) neg -= T[i]; if (Math.abs(T[i]) > .3) { if (a < 0) a = i; b = i; } }
  if (a < 0 || b - a < 14) return null; const run = lenOf(P.slice(a, b + 1)) / Math.max(dist(P[a], P[b]), 1); if (Math.max(pos, neg) > 5 * Math.PI && run > 1.5 && Math.min(pos, neg) < Math.max(pos, neg) * .25) return { k: "l", i: Math.max(0, a - 2), j: Math.min(n - 1, b + 2) };
  let cusp = 0; for (let i = 3; i < n - 3; i++) if (Math.abs(T[i]) > 1.6 && Math.abs(T[i]) >= Math.abs(T[i - 1] || 0) && Math.abs(T[i]) > Math.abs(T[i + 1] || 0)) cusp++; const soft = T.filter((t) => t && Math.abs(t) > .15 && Math.abs(t) < 1.2).length; return cusp >= 2 && run > 1.25 && soft > cusp * 5 ? { k: "l", i: Math.max(0, a - 2), j: Math.min(n - 1, b + 2) } : null; }

function tidy(parts, lines, tol) { // loose ends come together, all lands on a grid
  const segs = []; for (const P of lines) for (let i = 1; i < P.length; i++) segs.push({ k: "w", a: P[i - 1].slice(), b: P[i].slice(), chain: i > 1 }); const all = [...parts, ...segs];
  // level and upright: x and y of what belongs together become the same
  const N = [], node = (p, hard) => { const o = { p: p.slice(), up: null, hard, n: 1 }; N.push(o); return o; }, top = (o) => { while (o.up) o = o.up; return o; }, tie = (a, b) => { a = top(a); b = top(b); if (a === b) return; if (b.hard && !a.hard) [a, b] = [b, a]; if (!a.hard) a.p = [(a.p[0] * a.n + b.p[0] * b.n) / (a.n + b.n), (a.p[1] * a.n + b.p[1] * b.n) / (a.n + b.n)]; a.n += b.n; b.up = a; };
  for (const e of parts) { if (e.k === "g") { e.A = node(e.a); continue; } if (e.k === "o") { const [i, j, o] = spots(e); e.I = [node(i, 1), node(j, 1), node(o, 1)]; } else { e.A = node(e.a); e.B = node(e.b); } } const pinsOf = parts.flatMap((e) => e.I || [e.A, e.B].filter(Boolean));
  let last = null; for (const s of segs) { s.A = s.chain ? last : node(s.a); s.B = node(s.b); last = s.B; }
  const loose = segs.flatMap((s) => [s.A, s.B]).filter((o, i, L) => L.indexOf(o) === i), count = new Map(); for (const s of segs) for (const o of [s.A, s.B]) count.set(o, (count.get(o) || 0) + 1);
  const free = loose.filter((o) => count.get(o) === 1); for (const o of free) { let m = tol, w = null; for (const q of pinsOf) { const d = dist(o.p, q.p); if (d < m) { m = d; w = q; } } if (w) { tie(w, o); o.done = true; } }
  for (const o of free) { if (o.done) continue; let m = tol, w = null; for (const q of loose) if (q !== o && top(q) !== top(o) && !segs.some((s) => (s.A === o && s.B === q) || (s.B === o && s.A === q))) { const d = dist(o.p, q.p); if (d < m) { m = d; w = q; } } if (w) { tie(w, o); o.done = true; } }
  const cut = (p, not) => { let m = tol, w = null; for (const s of segs) { if (not && (top(s.A) === top(not) || top(s.B) === top(not))) continue; const d = gapTo(p, [top(s.A).p, top(s.B).p]); if (d < m) { m = d; w = s; } } return w; };
  for (const o of [...free.filter((o) => !o.done), ...pinsOf.filter((o) => top(o).n === 1)]) { const s = cut(o.p, o); if (s) { const e = { k: "w", A: o, B: s.B, chain: true }; s.B = o; segs.push(e); all.push(e); } } // a T: the wire gets a corner there
  for (const o of pinsOf) if (top(o).n === 1) { let m = tol * 1.2, w = null; for (const q of pinsOf) if (q !== o && !parts.some((e) => (e.A === o && e.B === q) || (e.B === o && e.A === q) || e.I && e.I.includes(o) && e.I.includes(q))) { const d = dist(o.p, q.p); if (d < m) { m = d; w = q; } } if (w) tie(w, o); }
  const R = [...new Set(N.map(top))], line = (ax) => { const up = new Map(R.map((r) => [r, r])), f = (r) => { while (up.get(r) !== r) r = up.get(r); return r; }; for (const e of all) { const L = e.I ? [[e.I[0], e.I[1]]] : e.B ? [[e.A, e.B]] : []; for (const [a, b] of L) { const p = top(a), q = top(b), d = Math.abs(p.p[ax] - q.p[ax]), o = Math.abs(p.p[1 - ax] - q.p[1 - ax]); if (d < o * .42 && !(e.I && d > tol * .5)) up.set(f(p), f(q)); } } const G = new Map(); for (const r of R) { const k = f(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); }
    const L = [...G.values()].map((g) => ({ g, v: g.reduce((s, r) => s + r.p[ax], 0) / g.length })).sort((a, b) => a.v - b.v); return L; };
  const Bx = boxOf(R.map((r) => r.p)), unit = Math.max(Math.max(Bx[2] - Bx[0], Bx[3] - Bx[1]) / Math.min(40, 7 + 1.4 * parts.length), tol / 2.5); for (const ax of [0, 1]) { const L = line(ax); let prev = null; const taken = []; for (const l of L) { let v = Math.round((l.v - L[0].v) / unit); if (prev && v <= prev.at && l.v - prev.v > tol * .45) v = prev.at + 1; l.at = v; prev = l; taken.push(v); for (const r of l.g) (r.q ||= [0, 0])[ax] = v; } }
  const out = []; for (const e of all) { if (e.I) { const [i, j, o] = e.I.map((n) => top(n).q), lv = Math.abs(e.b[0] - e.a[0]) > Math.abs(e.b[1] - e.a[1]), s = lv ? Math.sign(e.b[0] - e.a[0]) : Math.sign(e.b[1] - e.a[1]), mid = lv ? Math.round((i[1] + j[1]) / 2) : Math.round((i[0] + j[0]) / 2), a = lv ? [i[0], mid] : [mid, i[1]], len = Math.max(3, Math.abs(lv ? o[0] - i[0] : o[1] - i[1])), b = lv ? [a[0] + s * len, mid] : [mid, a[1] + s * len], u = { k: "o", a, b, v: KIND.o[3] }; out.push(u); const [m, p, x] = pins(u); for (const [f, t] of [[i, m], [j, p], [o, x]]) if (key(f) !== key(t)) { const c = lv ? [f[0], t[1]] : [t[0], f[1]]; if (key(c) !== key(f)) out.push({ k: "w", a: f, b: c }); if (key(c) !== key(t)) out.push({ k: "w", a: c, b: t }); } continue; }
    const a = top(e.A).q.slice(); if (e.k === "g") { out.push({ k: "g", a, b: [a[0], a[1] + 1] }); continue; } const b = top(e.B).q.slice(); if (key(a) === key(b)) { if (e.k !== "w") b[0] += 3; else continue; } out.push({ k: e.k, a, b, ...(KIND[e.k][3] !== undefined ? { v: KIND[e.k][3] } : {}), ...(e.k === "a" ? { f: 60 } : {}) }); }
  roomy(out); const seen = new Set(), clean = out.filter((e) => { if (e.k !== "w") return true; const k = [key(e.a), key(e.b)].sort().join("|"); return !seen.has(k) && seen.add(k); }); names(clean); const B = build(clean), use = {}; for (const e of clean) if (e.k !== "w") for (const n of e.net) use[n] = (use[n] || 0) + 1; let loose2 = 0; for (const e of clean) if (!"wgn".includes(e.k)) for (const n of e.net) if (use[n] < 2) loose2++; return { parts: bare(clean), loose: loose2, nets: B.n }; }
function roomy(L) { // a part gets 4 squares: it takes them from the straight wire beside it
  const short = (e) => !one(e.k) && !three(e.k) && e.k !== "w", len = (e) => Math.abs(e.b[0] - e.a[0]) + Math.abs(e.b[1] - e.a[1]);
  const grow = () => { for (const e of L.filter(short)) for (let turn = 0, stuck = 0; len(e) < 4 && stuck < 2; turn++) { const s = turn % 2 ? "a" : "b", o = turn % 2 ? "b" : "a", d = [Math.sign(e[s][0] - e[o][0]), Math.sign(e[s][1] - e[o][1])], at = L.filter((x) => x !== e && pins(x).some((p) => key(p) === key(e[s]))), w = at.length === 1 && at[0].k === "w" ? at[0] : null; stuck++; if (!w || d[0] && d[1]) continue; const near = key(w.a) === key(e[s]) ? "a" : "b", far = near === "a" ? "b" : "a", v = [w[far][0] - w[near][0], w[far][1] - w[near][1]]; if (Math.sign(v[0]) !== d[0] || Math.sign(v[1]) !== d[1]) continue; stuck = 0; e[s] = [e[s][0] + d[0], e[s][1] + d[1]]; if (len(w) === 1) L.splice(L.indexOf(w), 1); else w[near] = e[s].slice(); } };
  grow(); for (let i = 0; i < 2 && L.some((e) => short(e) && len(e) < 3); i++) { if (L.some((e) => e.k === "o")) break; for (const e of L) for (const k of ["a", "b"]) if (!(k === "b" && e.k === "g")) e[k] = [e[k][0] * 2, e[k][1] * 2]; for (const e of L) if (e.k === "g") e.b = [e.a[0], e.a[1] + 1]; grow(); } return L; }
const bare = (L) => L.map(({ k, a, b, v, f, wave, on: o, flip }) => ({ k, a, b, ...(v !== undefined ? { v } : {}), ...(f ? { f } : {}), ...(wave ? { wave } : {}), ...(o ? { on: true } : {}), ...(flip ? { flip: true } : {}) }));

/* ---------- files ---------- */
function toSpice(parts, title = "Circuit from Strike Notes") { names(parts); build(parts); const ac = parts.some((e) => e.k === "a"), hz = Math.min(...parts.filter((e) => e.k === "a").map((e) => e.f || 60)), end = +(3 / hz).toPrecision(3), step = +(end / 500).toPrecision(3), first = [...new Set(parts.filter((e) => !"wgn".includes(e.k)).flatMap((e) => e.net))].filter((n) => +n).slice(0, 3).map((n) => `v(${n})`).join(" "); const L = ["* " + title.replace(/[^\x20-\x7e]/g, "?"), "* LTspice: File, Open, this file, then Run.", "* Multisim: Simulate, XSPICE command line interface. Then type these lines, with your own folder:", "*   source C:\\Users\\you\\Downloads\\circuit.cir", ...(ac ? [`*   tran ${step} ${end}`, `*   plot ${first}`] : ["*   op", "*   print all"])], M = new Set(), v = (x) => String(+x.toPrecision(6)); for (const e of parts) { const [a, b, c] = e.net; if ("rb".includes(e.k)) L.push(`${/^R/i.test(e.name) ? "" : "R"}${e.name} ${a} ${b} ${v(e.v)}`); else if (e.k === "c" || e.k === "l") L.push(`${e.name} ${a} ${b} ${v(e.v)}`); else if (e.k === "v") L.push(`${e.name} ${b} ${a} DC ${v(e.v)}`); else if (e.k === "a") L.push(`${e.name} ${b} ${a} ` + (e.wave === "square" ? `PULSE(${-e.v} ${v(e.v)} 0 1n 1n ${v(.5 / (e.f || 60))} ${v(1 / (e.f || 60))})` : `SIN(0 ${v(e.v)} ${v(e.f || 60)})`)); else if (e.k === "i") L.push(`${e.name} ${a} ${b} DC ${v(e.v)}`); else if (e.k === "s") L.push(`* the next line is switch ${e.name}, ${e.on ? "closed" : "open"}`, `R${e.name} ${a} ${b} ${e.on ? "1m" : "100g"}`); else if (e.k === "d") { L.push(`${e.name} ${a} ${b} DSTRIKE`); M.add(".model DSTRIKE D(IS=2.5n N=1.75)"); } else if (e.k === "e") { const m = "LED" + String(e.v).replace(/\W/g, "_"); L.push(`${e.name} ${a} ${b} ${m}`); M.add(`.model ${m} D(IS=${v(led(e.v)[0])} N=2)`); } else if ("qp".includes(e.k)) { const m = (e.k === "q" ? "NPN" : "PNP") + Math.round(e.v); L.push(`${e.name} ${b} ${a} ${c} ${m}`); M.add(`.model ${m} ${e.k === "q" ? "NPN" : "PNP"}(IS=1e-14 BF=${v(e.v)})`); } else if (e.k === "m") { const m = "NM" + String(e.v).replace(/\W/g, "_"); L.push(`${e.name} ${b} ${a} ${c} ${c} ${m}`); M.add(`.model ${m} NMOS(VTO=${v(e.v)} KP=0.5)`); } else if (e.k === "o") L.push(`B${e.name} ${c} 0 V=${v(e.v)}*tanh(1e5*(V(${b})-V(${a}))/${v(e.v)})`); } return [...L, ...M, ac ? `.tran ${step} ${end}` : ".op", ".end", ""].join("\n"); }
function fromSpice(t) { // every part stands on its own, its ends carry the names of the wires
  const L = t.replace(/\r/g, "").replace(/\n\+/g, " ").split("\n").map((l) => l.replace(/;.*/, "").trim()), out = [], models = {}; for (const l of L) { const m = /^\.model\s+(\S+)\s+(\w+)/i.exec(l); if (m) models[m[1].toLowerCase()] = m[2].toLowerCase(); } let n = 0, left = 0; const spice = (s) => { const m = /^([-+]?[\d.]+(?:e[-+]?\d+)?)(meg|[fpnumkgt])?/i.exec(s || ""); return m ? +m[1] * (m[2] ? { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, k: 1e3, meg: 1e6, g: 1e9, t: 1e12 }[m[2].toLowerCase()] : 1) : NaN; };
  const tag = (p, w, up) => { if (/^(0|gnd)$/i.test(w)) out.push({ k: "g", a: p, b: [p[0], p[1] + (up ? -1 : 1)] }); else out.push({ k: "n", a: p, b: [p[0], p[1] + (up ? -1 : 1)], v: w.toUpperCase() }); };
  L.forEach((l, li) => { const c = l[0]; if (!c || !/[a-z]/i.test(c) || li === 0 && !/^[rclvidqm]\S*\s+\S+\s+\S+\s+\S/i.test(l)) return; const q = l.split(/\s+/), K = c.toLowerCase(), x = (n % 6) * 5, y = Math.floor(n / 6) * 9 + 2, T = [x, y], B = [x, y + 4]; let e = null;
    if (K === "r" || K === "c" || K === "l") e = { k: K, a: T, b: B, v: spice(q[3]) }; else if (K === "v" || K === "i") { const s = /sin\s*\(\s*(\S+)[\s,]+(\S+)[\s,]+([^\s,)]+)/i.exec(l), p = /pulse\s*\(\s*(\S+)\s+(\S+)(?:\s+\S+){4}\s+([^\s)]+)/i.exec(l), dc = spice(q[3] && /^dc$/i.test(q[3]) ? q[4] : q[3]); e = K === "i" ? { k: "i", a: T, b: B, v: isFinite(dc) ? dc : 0 } : s ? { k: "a", a: B, b: T, v: spice(s[2]), f: spice(s[3]) } : p ? { k: "a", a: B, b: T, v: (spice(p[2]) - spice(p[1])) / 2 || 1, f: 1 / spice(p[3]), wave: "square" } : { k: "v", a: B, b: T, v: isFinite(dc) ? dc : 0 }; } else if (K === "d") e = { k: /led/i.test(q[3] || "") ? "e" : "d", a: T, b: B, ...(/led/i.test(q[3] || "") ? { v: 2 } : {}) };
    if (e) { if (e.v !== undefined && !isFinite(e.v)) { left++; return; } out.push(e); tag(T, q[1], true); tag(B, q[2], false); n++; return; }
    if (K === "q" || K === "m") { const u = { k: K === "m" ? "m" : models[(q[4] || "").toLowerCase()] === "pnp" ? "p" : "q", a: [x, y + 2], b: [x + 2, y + 2], v: K === "m" ? 2 : 100 }; out.push(u); const [g, d, s] = pins(u); tag(g, q[2], false); tag(d, q[1], true); tag(s, q[3], false); n++; return; } if (!/^[.*]/.test(l) && li) left++; }); return n ? { parts: out, left } : null; }
function check(L) { // a file from somewhere else: only what a circuit can have
  if (!Array.isArray(L) || !L.length || L.length > 600) return null; const pt = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && Math.abs(n) < 5000), out = []; for (const e of L) { if (!e || !Object.hasOwn(KIND, e.k) || !pt(e.a) || !pt(e.b)) return null; const o = { k: e.k, a: e.a.slice(), b: e.b.slice() }; if (e.k === "n") o.v = String(e.v).slice(0, 24); else if (KIND[e.k][3] !== undefined) o.v = isFinite(e.v) && e.v !== null ? +e.v : KIND[e.k][3]; if (e.k === "a") { o.f = e.f > 0 ? +e.f : 60; if (["square", "triangle"].includes(e.wave)) o.wave = e.wave; } if (e.on) o.on = true; if (e.flip) o.flip = true; out.push(o); } return out; }
/* A script for plain MATLAB, no toolbox: values on top to play with, then the node equations, the numbers and a plot. */
function toMatlab(parts) { names(parts); build(parts); const no = parts.filter((e) => "qpmo".includes(e.k)); if (no.length) return { no: no.map((e) => e.name) };
  const v = (x) => String(+(+x).toPrecision(6)), L = [], P = [], m = (n) => { const k = String(n); if (k === "0") return 0; if (!id.has(k)) id.set(k, id.size + 1); return id.get(k); }, id = new Map(); for (const e of parts) { if ("wgn".includes(e.k)) continue; const [a, b] = e.net.map(m), what = e.k === "a" ? ({ square: "square", triangle: "triangle" }[e.wave] || "sine") : { r: "R", b: "R", s: "R", c: "C", l: "L", v: "V", i: "I", d: "D", e: "D" }[e.k], unit = { r: "ohm", b: "ohm, a lamp", s: `ohm, a switch that is ${e.on ? "closed" : "open"} (closed 1e-3, open 1e9)`, c: "F", l: "H", v: "V", a: "V, highest value", i: "A", d: "A, the diode's IS", e: "A, the LED's IS" }[e.k], val = e.k === "s" ? (e.on ? "1e-3" : "1e9") : e.k === "d" ? "2.5e-9" : e.k === "e" ? String(+led(e.v)[0].toPrecision(6)) : v(e.v);
    L.push(`${e.name} = ${val}; % ${unit}`); if (e.k === "a") L.push(`f_${e.name} = ${v(e.f || 60)}; % Hz`); P.push(`    '${what}', '${e.name}', ${a}, ${b}, ${e.name}, ${e.k === "a" ? "f_" + e.name : e.k === "d" ? 1.75 : e.k === "e" ? 2 : 0}`); }
  return { text: `% A circuit from Strike Notes, for plain MATLAB. Change a value below and press Run again.
${L.join("\n")}
stopTime = ${v(Math.max(1e-9, pace(parts) * 5))}; % seconds

% kind, name, from node, to node, value, frequency (or a diode's N). Node 0 is ground. A battery's plus side is its second node.
parts = {
${P.join("\n")}
};
[t, volt, amp] = solveCircuit(parts, stopTime);

figure('Name', 'Circuit from Strike Notes'); names = parts(:, 2)';
subplot(2, 1, 1); plot(t, volt, 'LineWidth', 1.5); ylabel('Voltage (V)'); legend(names); grid on
subplot(2, 1, 2); plot(t, amp, 'LineWidth', 1.5); ylabel('Current (A)'); xlabel('Time (s)'); grid on
fprintf('At the end:\\n');
for k = 1:numel(names), fprintf('  %s: %.4g V, %.4g A\\n', names{k}, volt(k, end), amp(k, end)); end

function [t, volt, amp] = solveCircuit(parts, stopTime)
% Kirchhoff's current law at every node, G * x = z, once per small step of time.
    steps = 3000; h = stopTime / steps; t = (0:steps) * h; n = size(parts, 1);
    kind = parts(:, 1); from = [parts{:, 3}]; to = [parts{:, 4}]; val = [parts{:, 5}]; more = [parts{:, 6}];
    nodes = max([from to]); isV = ismember(kind, {'V', 'sine', 'square', 'triangle'})'; row = zeros(1, n); row(isV) = nodes + (1:nnz(isV)); size_ = nodes + nnz(isV);
    volt = zeros(n, steps + 1); amp = volt; vOld = zeros(1, n); iOld = zeros(1, n); vD = zeros(1, n);
    for s = 1:steps + 1
        for try_ = 1:80
            G = 1e-12 * eye(size_); z = zeros(size_, 1); g = zeros(1, n); i0 = zeros(1, n); e = zeros(1, n);
            for k = 1:n
                w = more(k) * t(s);
                switch kind{k}
                    case 'R', g(k) = 1 / val(k);
                    case 'C', g(k) = val(k) / h; i0(k) = -g(k) * vOld(k);
                    case 'L', g(k) = h / val(k); i0(k) = iOld(k);
                    case 'D', q = more(k) * 0.02585; g(k) = val(k) / q * exp(vD(k) / q) + 1e-12; i0(k) = val(k) * (exp(vD(k) / q) - 1) - g(k) * vD(k);
                    case 'I', i0(k) = val(k);
                    case 'V', e(k) = val(k);
                    case 'sine', e(k) = val(k) * sin(2 * pi * w);
                    case 'square', e(k) = val(k) * (1 - 2 * (mod(w, 1) >= 0.5));
                    case 'triangle', e(k) = val(k) * (1 - 4 * abs(mod(w + 0.25, 1) - 0.5));
                end
                a = from(k); b = to(k);
                if isV(k)
                    r = row(k); z(r) = e(k); G(r, r) = 0;
                    if b, G(r, b) = 1; G(b, r) = 1; end
                    if a, G(r, a) = -1; G(a, r) = -1; end
                else
                    if a, G(a, a) = G(a, a) + g(k); z(a) = z(a) - i0(k); end
                    if b, G(b, b) = G(b, b) + g(k); z(b) = z(b) + i0(k); end
                    if a && b, G(a, b) = G(a, b) - g(k); G(b, a) = G(b, a) - g(k); end
                end
            end
            x = [G \\ z; 0]; at = @(k) x(k + (k == 0) * (size_ + 1))'; v = at(from) - at(to); done = true;
            for k = find(strcmp(kind, 'D'))' % a diode bends: go toward the answer in small steps
                q = more(k) * 0.02585; d = v(k) - vD(k); if abs(d) > 1e-7, done = false; end
                if v(k) > 0.3 && d > 2 * q, d = q * log(1 + d / q); end
                vD(k) = vD(k) + d;
            end
            if done, break, end
        end
        i = g .* v + i0; i(isV) = -x(row(isV)); v(isV) = -v(isV);
        volt(:, s) = v; amp(:, s) = i; vOld = v; iOld = i;
    end
end
` }; }
/* The same script, but it draws the circuit as a Simulink model (needs only Simulink) and runs that. */
const SIMULINK = `[A, B, C, D, start, diodes] = equations(parts);

% The model: the sources go in, dx = A*x + B*u is added up over time, C*x + D*u gives every part's voltage and current.
m = 'strike_model'; if bdIsLoaded(m), close_system(m, 0); end
new_system(m); open_system(m); n = size(parts, 1); lib = 'simulink/'; in = {};
for k = 1:n
    b = [m '/' parts{k, 2}]; at = [40, 40 + 70 * numel(in), 100, 75 + 70 * numel(in)];
    switch parts{k, 1}
        case {'V', 'I'}, add_block([lib 'Sources/Constant'], b, 'Value', parts{k, 2}, 'Position', at);
        case 'sine', add_block([lib 'Sources/Sine Wave'], b, 'Amplitude', parts{k, 2}, 'Frequency', ['2*pi*f_' parts{k, 2}], 'SampleTime', '0', 'Position', at);
        case {'square', 'triangle'}
            wave = {'%s*sgn(sin(2*pi*f_%s*u)+1e-9)', '%s*2/pi*asin(sin(2*pi*f_%s*u))'}; f = sprintf(wave{1 + strcmp(parts{k, 1}, 'triangle')}, parts{k, 2}, parts{k, 2});
            add_block([lib 'Sources/Clock'], [b ' time'], 'Position', at - [0 0 30 5]); add_block([lib 'User-Defined Functions/Fcn'], b, 'Expr', f, 'Position', at + [60 0 60 0]); add_line(m, [parts{k, 2} ' time/1'], [parts{k, 2} '/1']);
        case 'D', d = find(diodes(:, 1) == k); q = sprintf('(%g*0.02585)', parts{k, 6});
            add_block([lib 'Signal Routing/Selector'], [b ' voltage'], 'InputPortWidth', num2str(size(A, 1)), 'Indices', num2str(diodes(d, 2)), 'Position', at - [0 0 20 5]);
            add_block([lib 'Discontinuities/Saturation'], [b ' limit'], 'UpperLimit', ['40*' q], 'LowerLimit', '-1e4', 'Position', at + [55 0 45 0]);
            add_block([lib 'User-Defined Functions/Fcn'], b, 'Expr', sprintf('%s*(exp(u/%s)-1)', parts{k, 2}, q), 'Position', at + [120 0 160 0]);
            add_line(m, {[parts{k, 2} ' voltage/1'], [parts{k, 2} ' limit/1']}, {[parts{k, 2} ' limit/1'], [parts{k, 2} '/1']});
        otherwise, continue
    end
    in{end + 1} = parts{k, 2}; %#ok<SAGROW>
end
box = @(x, y) [x y x+60 y+40]; add_block([lib 'Signal Routing/Mux'], [m '/u'], 'Inputs', num2str(numel(in)), 'Position', [330 40 335 40 + 70 * numel(in)]);
for k = 1:numel(in), add_line(m, [in{k} '/1'], sprintf('u/%d', k), 'autorouting', 'on'); end
gain = @(name, x, y) add_block([lib 'Math Operations/Gain'], [m '/' name], 'Gain', name, 'Multiplication', 'Matrix(K*u)', 'Position', box(x, y));
gain('B', 390, 60); gain('A', 480, 150); gain('C', 690, 60); gain('D', 690, 180); set_param([m '/A'], 'Orientation', 'left');
add_block([lib 'Math Operations/Sum'], [m '/dx'], 'Inputs', '++', 'IconShape', 'rectangular', 'Position', [490 60 515 100]); add_block([lib 'Continuous/Integrator'], [m '/x'], 'InitialCondition', 'start', 'Position', box(560, 60));
add_block([lib 'Math Operations/Sum'], [m '/y'], 'Inputs', '++', 'IconShape', 'rectangular', 'Position', [800 60 825 100]);
add_block([lib 'Signal Routing/Demux'], [m '/parts'], 'Outputs', sprintf('[%d %d]', n, n), 'Position', [860 50 865 110]);
add_block([lib 'Sinks/Scope'], [m '/Voltages and currents'], 'NumInputPorts', '2', 'Position', [1000 55 1050 105]);
add_block([lib 'Sinks/To Workspace'], [m '/Save'], 'VariableName', 'y', 'SaveFormat', 'Array', 'Position', [890 150 950 180]);
wires = {'u/1', 'B/1'; 'B/1', 'dx/1'; 'A/1', 'dx/2'; 'dx/1', 'x/1'; 'x/1', 'A/1'; 'x/1', 'C/1'; 'u/1', 'D/1'; 'C/1', 'y/1'; 'D/1', 'y/2'; 'y/1', 'parts/1'; 'y/1', 'Save/1'; 'parts/1', 'Voltages and currents/1'; 'parts/2', 'Voltages and currents/2'};
for k = 1:size(wires, 1), add_line(m, wires{k, 1}, wires{k, 2}, 'autorouting', 'on'); end
for k = 1:size(diodes, 1), add_line(m, 'x/1', [parts{diodes(k, 1), 2} ' voltage/1'], 'autorouting', 'on'); end
set_param(m, 'StopTime', 'stopTime', 'Solver', 'ode23t', 'MaxStep', 'stopTime/1000', 'RelTol', '1e-5', 'AbsTol', '1e-9');
set_param(m, 'ZoomFactor', 'FitSystem'); out = sim(m); t = out.tout; volt = out.y(:, 1:n)'; amp = out.y(:, n + 1:end)';

figure('Name', 'Circuit from Strike Notes'); names = parts(:, 2)';
subplot(2, 1, 1); plot(t, volt, 'LineWidth', 1.5); ylabel('Voltage (V)'); legend(names); grid on
subplot(2, 1, 2); plot(t, amp, 'LineWidth', 1.5); ylabel('Current (A)'); xlabel('Time (s)'); grid on
fprintf('At the end:\\n');
for k = 1:numel(names), fprintf('  %s: %.4g V, %.4g A\\n', names{k}, volt(k, end), amp(k, end)); end

function [A, B, C, D, start, diodes] = equations(parts)
% Kirchhoff's laws once, solved for the capacitors' voltages and the coils' currents (x) and the sources and diodes (u).
    n = size(parts, 1); kind = parts(:, 1); from = [parts{:, 3}]; to = [parts{:, 4}]; val = [parts{:, 5}]; nodes = max([from to]);
    isE = ismember(kind, {'V', 'sine', 'square', 'triangle'})'; isC = ismember(kind, {'C', 'D'})'; isL = strcmp(kind, 'L')'; isU = isE | ismember(kind, {'I', 'D'})';
    isX = isC | isL; row = zeros(1, n); row(isE | isC) = nodes + (1:nnz(isE | isC)); X = zeros(1, n); X(isX) = 1:nnz(isX); U = zeros(1, n); U(isU) = nnz(isX) + (1:nnz(isU));
    all_ = nodes + nnz(isE | isC); w = nnz(isX) + nnz(isU); G = 1e-12 * eye(all_); Z = zeros(all_, w); size_ = val; size_(strcmp(kind, 'D')) = 1e-11; % a diode's own small capacitor
    for k = 1:n
        a = from(k); b = to(k); push = 0;
        if row(k)
            r = row(k); up = 1 - 2 * isE(k); G(r, r) = 0; if isC(k), G(r, r) = -1e-3; end
            if a, G(r, a) = up; G(a, r) = up; end
            if b, G(r, b) = -up; G(b, r) = -up; end
            if isE(k), Z(r, U(k)) = 1; else, Z(r, X(k)) = 1; end
        end
        if kind{k} == "R", g = 1 / val(k); if a, G(a, a) = G(a, a) + g; end, if b, G(b, b) = G(b, b) + g; end, if a && b, G(a, b) = G(a, b) - g; G(b, a) = G(b, a) - g; end, end
        if isL(k), push = X(k); elseif isU(k) && ~isE(k), push = U(k); end
        if push, if a, Z(a, push) = Z(a, push) - 1; end, if b, Z(b, push) = Z(b, push) + 1; end, end
    end
    S = [G \\ Z; zeros(1, w)]; node = @(k) S(k + (k == 0) * (all_ + 1), :); v = zeros(n, w); i = v; F = zeros(nnz(isX), w);
    for k = 1:n
        v(k, :) = (1 - 2 * isE(k)) * (node(from(k)) - node(to(k)));
        if kind{k} == "R", i(k, :) = v(k, :) / val(k); elseif isE(k), i(k, :) = -S(row(k), :); elseif isC(k), i(k, :) = S(row(k), :); end
        if isC(k), F(X(k), :) = i(k, :) / size_(k); elseif isL(k), F(X(k), :) = v(k, :) / val(k); i(k, X(k)) = 1; end
        if isU(k) && ~isE(k), i(k, U(k)) = i(k, U(k)) + 1; end
    end
    s = nnz(isX); A = F(:, 1:s); B = F(:, s+1:end); C = [v(:, 1:s); i(:, 1:s)]; D = [v(:, s+1:end); i(:, s+1:end)]; d = find(strcmp(kind, 'D'))'; diodes = [d(:) reshape(X(d), [], 1)];
    if ~s, A = 0; B = zeros(1, size(D, 2)); C = zeros(2 * n, 1); s = 1; end % nothing that stores energy
    start = zeros(s, 1);
end
`;
function toSimulink(parts) { const r = toMatlab(parts); if (r.no) return r; const i = r.text.indexOf("[t, volt, amp] = solveCircuit("); return { text: r.text.slice(0, i).replace("for plain MATLAB.", "as a Simulink model.") + SIMULINK }; }
/* The same script, but it builds the circuit from Simscape's real parts, laid out like the drawing (needs Simulink and Simscape). */
function toSimscape(parts) { const r = toMatlab(parts); if (r.no) return r; const i = r.text.indexOf("[t, volt, amp] = solveCircuit("), P = parts.filter((e) => !"wgn".includes(e.k)), x0 = Math.min(...P.flatMap((e) => [e.a[0], e.b[0]])), y0 = Math.min(...P.flatMap((e) => [e.a[1], e.b[1]])), v = (x) => String(+x.toFixed(3));
  return { text: r.text.slice(0, i).replace("for plain MATLAB.", "as a Simscape model.") + `% where each part sits in the drawing: x and y of its first end, then of its second end
place = [
${P.map((e) => `    ${v(e.a[0] - x0)} ${v(e.a[1] - y0)} ${v(e.b[0] - x0)} ${v(e.b[1] - y0)}`).join("\n")}
];
` + SIMSCAPE }; }
const SIMSCAPE = `m = 'strike_simscape'; if bdIsLoaded(m), close_system(m, 0); end
if isempty(which('fl_lib')), error('This model needs Simscape. The Simulink export works without it.'); end
load_system('fl_lib'); load_system('nesl_utility'); new_system(m); open_system(m); n = size(parts, 1);
el = 'fl_lib/Electrical/Electrical Elements/'; so = 'fl_lib/Electrical/Electrical Sources/'; ports = cell(n, 2); isSource = false(1, n);
for k = 1:n
    name = parts{k, 2}; b = [m '/' name]; kind = parts{k, 1}; isSource(k) = ismember(kind, {'V', 'I', 'sine', 'square', 'triangle'});
    switch kind
        case 'R', add_block([el 'Resistor'], b, 'R', name);
        case 'C', add_block([el 'Capacitor'], b, 'c', name, 'c_unit', 'F');
        case 'L', add_block([el 'Inductor'], b, 'l', name, 'l_unit', 'H');
        case 'D', drop = parts{k, 6} * 0.02585 * log(0.005 / parts{k, 5}); add_block([el 'Diode'], b, 'Vf', sprintf('%.3g', drop), 'Ron', '1'); % the voltage at which about 5 mA flow
        case 'V', add_block([so 'DC Voltage Source'], b, 'v0', name);
        case 'I', add_block([so 'DC Current Source'], b, 'i0', name);
        case 'sine', add_block([so 'AC Voltage Source'], b, 'amp', name, 'frequency', ['f_' name], 'frequency_unit', 'Hz');
        otherwise, add_block([so 'Controlled Voltage Source'], b);
    end
    p = 40 * place(k, :) + 120; if isSource(k), p = p([3 4 1 2]); end % a source's plus side is its second end
    way = p(3:4) - p(1:2); if abs(way(1)) >= abs(way(2)), turn = {'left', 'right'}; turn = turn{1 + (way(1) >= 0)}; else, turn = {'up', 'down'}; turn = turn{1 + (way(2) >= 0)}; end
    mid = (p(1:2) + p(3:4)) / 2; set_param(b, 'Orientation', turn, 'Position', round([mid - 20, mid + 20])); h = get_param(b, 'PortHandles'); ends = [h.LConn(1), h.RConn(end)];
    if isSource(k), ends = flip(ends); end
    ports(k, :) = num2cell(ends);
    if ismember(kind, {'square', 'triangle'})
        wave = {'%s*sgn(sin(2*pi*f_%s*u)+1e-9)', '%s*2/pi*asin(sin(2*pi*f_%s*u))'}; f = sprintf(wave{1 + strcmp(kind, 'triangle')}, name, name); at = round([mid(1) - 330, mid(2) - 12]);
        add_block('simulink/Sources/Clock', [b ' time'], 'Position', [at at + [24 24]]); add_block('simulink/User-Defined Functions/Fcn', [b ' wave'], 'Expr', f, 'Position', [at + [50 -3] at + [190 27]]);
        add_block('nesl_utility/Simulink-PS Converter', [b ' to volts'], 'Position', [at + [220 0] at + [244 24]]);
        add_line(m, {[name ' time/1'], [name ' wave/1']}, {[name ' wave/1'], [name ' to volts/1']}); c = get_param([b ' to volts'], 'PortHandles'); add_line(m, c.RConn(1), h.RConn(1), 'autorouting', 'smart');
    end
end
low = 120 + 40 * max(place(:, [2 4]), [], 'all'); add_block([el 'Electrical Reference'], [m '/Ground'], 'Position', round([140 low + 60 170 low + 90])); add_block('nesl_utility/Solver Configuration', [m '/Solver'], 'Position', round([20 low + 60 70 low + 90]));
g = get_param([m '/Ground'], 'PortHandles'); q = get_param([m '/Solver'], 'PortHandles'); extra = [g.LConn q.LConn q.RConn]; from = [parts{:, 3}]; to = [parts{:, 4}];
for net = unique([from to]) % one wire after the other, always to the nearest end that isn't joined yet
    todo = [ports{from == net, 1} ports{to == net, 2}]; if net == 0, todo = [extra todo]; end %#ok<AGROW>
    spot = zeros(numel(todo), 2); for k = 1:numel(todo), spot(k, :) = get_param(todo(k), 'Position'); end
    done = 1; left = 2:numel(todo);
    while ~isempty(left)
        far = abs(spot(done, 1) - spot(left, 1)') + abs(spot(done, 2) - spot(left, 2)'); [~, best] = min(far(:)); [i, j] = ind2sub(size(far), best);
        add_line(m, todo(done(i)), todo(left(j)), 'autorouting', 'smart'); done(end + 1) = left(j); left(j) = []; %#ok<SAGROW>
    end
end
set_param(m, 'StopTime', 'stopTime', 'Solver', 'ode23t', 'MaxStep', 'stopTime/1000', 'RelTol', '1e-5', 'AbsTol', '1e-9', 'SimscapeLogType', 'all', 'SimscapeLogName', 'simlog', 'SimscapeLogLimitData', 'off', 'ZoomFactor', 'FitSystem');
out = sim(m, 'ReturnWorkspaceOutputs', 'on'); simlog = out.simlog; t = simlog.(parts{1, 2}).v.series.time'; volt = zeros(n, numel(t)); amp = volt;
for k = 1:n, volt(k, :) = simlog.(parts{k, 2}).v.series.values('V')'; amp(k, :) = simlog.(parts{k, 2}).i.series.values('A')'; end
amp(isSource, :) = -amp(isSource, :); isI = strcmp(parts(:, 1), 'I')'; volt(isI, :) = -volt(isI, :); % counted as in the other exports

figure('Name', 'Circuit from Strike Notes'); names = parts(:, 2)';
subplot(2, 1, 1); plot(t, volt, 'LineWidth', 1.5); ylabel('Voltage (V)'); legend(names); grid on
subplot(2, 1, 2); plot(t, amp, 'LineWidth', 1.5); ylabel('Current (A)'); xlabel('Time (s)'); grid on
fprintf('At the end:\\n');
for k = 1:numel(names), fprintf('  %s: %.4g V, %.4g A\\n', names{k}, volt(k, end), amp(k, end)); end
`;
const X = { KIND, toMatlab, toSimulink, toSimscape, num, nice, pins, build, names, Sim, pace, read, toSpice, fromSpice, check, bare, one, three, key, on }; if (typeof module !== "undefined") module.exports = X; root.circuits = X;
})(typeof self !== "undefined" ? self : globalThis);
