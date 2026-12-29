// A circuit as a Multisim file (.ms14): every part and wire where it was drawn, with symbols of our own. X.file(parts, title) -> the bytes.
// The format was worked out from files Multisim wrote; nothing of NI is in here. Checked in Multisim 14.3: same connections, same voltages as our simulator.
"use strict"; (function (X, C) {
// ---- Packing: blocks of 900000 bytes, the way PKWARE's 'explode' reads them
{ const canon = (rep) => { const L = []; for (const b of rep) for (let i = 0; i <= b >> 4; i++) L.push(b & 15); const out = []; let code = 0; for (let l = 1; l < 14; l++) { L.forEach((k, s) => { if (k === l) out[s] = [code++, l]; }); code <<= 1; } return out; };
const LEN = canon([2, 35, 36, 53, 38, 23]), DIST = canon([2, 20, 53, 230, 247, 151, 248]), BASE = [3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264], EX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8], SYM = []; for (let s = 0; s < 16; s++) for (let i = 0; i < 1 << EX[s]; i++) SYM[BASE[s] + i] = s;
function implode(d) { const out = new Uint8Array(d.length * 1.2 + 64 | 0); let o = 2, buf = 0, n = 0; out[1] = 6; const put = (v, k) => { buf |= v << n; n += k; while (n > 7) { out[o++] = buf & 255; buf >>>= 8; n -= 8; } }, code = ([c, l]) => { for (let i = l - 1; i >= 0; i--) put(c >> i & 1 ^ 1, 1); };
  const head = new Int32Array(65536).fill(-1), prev = new Int32Array(d.length), hash = (i) => (d[i] * 2654435 ^ d[i + 1] * 40503 ^ d[i + 2] * 257) & 65535; let i = 0; const add = (i) => { if (i + 2 < d.length) { const h = hash(i); prev[i] = head[h]; head[h] = i; } };
  while (i < d.length) { let best = 0, at = 0; if (i + 3 < d.length) for (let p = head[hash(i)], t = 0; p >= 0 && i - p <= 4096 && t < 24; p = prev[p], t++) { let l = 0; const m = Math.min(518, d.length - i); while (l < m && d[p + l] === d[i + l]) l++; if (l > best) { best = l; at = i - p; } }
    if (best > 2) { const s = SYM[best], D = at - 1; put(1, 1); code(LEN[s]); if (EX[s]) put(best - BASE[s], EX[s]); code(DIST[D >> 6]); put(D & 63, 6); for (let k = 0; k < best; k++) add(i + k); i += best; } else { put(0, 1); put(d[i], 8); add(i); i++; } }
  put(1, 1); code(LEN[15]); put(255, 8); if (n) put(0, 8 - n); return out.slice(0, o); }
X.pack = (d) => { const parts = [new TextEncoder().encode("MSMCompressedElectronicsWorkbenchXML")], num = (v, k) => { const b = new Uint8Array(k); new DataView(b.buffer).setUint32(0, v, true); return b; }; parts.push(num(d.length, 8)); for (let i = 0; i < d.length; i += 900000) { const x = d.subarray(i, i + 900000), c = implode(x); parts.push(num(x.length, 4), num(c.length, 4), c); } const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
}
// ---- Drawing
const U = 27, Z = 1.35, esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), S = (s) => s === "" ? "" : /[^\x00-\x7e]/.test(s) ? "&amp;UNI" + esc(s).replace(/[^\x00-\x7e]/g, (c) => "_uc1" + c.charCodeAt(0).toString(16).padStart(4, "0")) : "&amp;ASC" + esc(s);
const BASE = 'instID="0" Stretchable="1" Moveable="1" LabelSelectable="1" Selectable="1" LockedPenColor="0" LockedBrushColor="0" Layer="511"', T = (x = 0, y = 0) => `Transformer-M00="1." Transformer-M01="0." Transformer-M10="0." Transformer-M11="1." Transformer-M20="${x}." Transformer-M21="${y}."`, EO = '<ElectricalObject HiddenName="0">\n<ModifierInfo/>\n</ElectricalObject>';
const pen = (c = 16711680) => `PenColor="${c}" FgColor="0" BgColor="16777215" Pen-Style="0" Pen-Width="1" Pen-Color="${c}"`, font = (h, p = "Font") => `${p}-Height="${h}" ${p}-Width="0" ${p}-Escapement="0" ${p}-Orientation="0" ${p}-Weight="700" ${p}-Italic="0" ${p}-Underline="0" ${p}-StrikeOut="0" ${p}-CharSet="0" ${p}-OutPrecision="3" ${p}-ClipPrecision="2" ${p}-Quality="1" ${p}-PitchAndFamily="34" ${p}-FaceName="${S("Arial")}"`;
const box = (tag, id, attr, inner = "") => `<Item ID="${id}" Class="${tag}">\n<${tag} Class="${tag}" ${attr}${inner ? `>\n${inner}\n</${tag}>` : "/>"}\n</Item>`, ref = (tag, id) => `<Item ID="${id}" Class="${tag}"/>`;
const guid = () => "{" + "xxxxxxxx-xxxx-4xxx-9xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16)).toUpperCase() + "}";
// The look of a part, along its own axis: t from its middle toward its second end, s to the side. In points of the page
const arc = (t0, s0, r, a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const w = (a + (b - a) * i / n) * Math.PI / 180; return [t0 + r * Math.cos(w), s0 + r * Math.sin(w)]; }), circle = (r, t = 0, s = 0) => arc(t, s, r, 0, 360, 24);
const LOOK = { r: [18, [[-18, 0], [-15, -6], [-9, 6], [-3, -6], [3, 6], [9, -6], [15, 6], [18, 0]]], c: [3, [[-3, -11], [-3, 11]], [[3, -11], [3, 11]]], l: [18, [...arc(-13.5, 0, 4.5, 180, 360), ...arc(-4.5, 0, 4.5, 180, 360), ...arc(4.5, 0, 4.5, 180, 360), ...arc(13.5, 0, 4.5, 180, 360)]],
  v: [3, [[3, -13], [3, 13]], [[-3, -7], [-3, 7]], [[10, 8], [16, 8]], [[13, 5], [13, 11]]], a: [14, circle(14), [...arc(0, -5, 5, 270, 90, 8), ...arc(0, 5, 5, 270, 450, 8)], [[18, 8], [24, 8]], [[21, 5], [21, 11]]], i: [14, circle(14), [[-8, 0], [8, 0]], [[3, -4], [8, 0], [3, 4]]],
  s: [12, circle(2, -12), circle(2, 12)], b: [12, circle(12), [[-8.5, -8.5], [8.5, 8.5]], [[-8.5, 8.5], [8.5, -8.5]]], d: [7, [[-7, -8], [-7, 8], [7, 0], [-7, -8]], [[7, -8], [7, 8]]] };
LOOK.e = [...LOOK.d, [[2, -11], [8, -18]], [[8, -14], [8, -18], [4, -17]], [[8, -9], [14, -16]], [[14, -12], [14, -16], [10, -15]]];
const v6 = (x) => String(+(+x).toPrecision(6)), txt = (v, u) => C.nice(v, u).replace(/ $/, "");
function spice(e) { const v = v6(e.v), hz = e.f || 60, p = "%p"; switch (e.k) { // the same words as in the SPICE export; 1 and 2 are the pins in our order
  case "r": case "b": return [`r${p} %t1 %t2 #1`, "RESISTOR", txt(e.v, "Ω"), [[e.v, "Ohm"]]]; case "c": return [`c${p} %t1 %t2 #1`, "CAPACITOR", txt(e.v, "F"), [[e.v, "F"]]]; case "l": return [`l${p} %t1 %t2 #1`, "INDUCTOR", txt(e.v, "H"), [[e.v, "H"]]];
  case "v": return [`v${p} %t2 %t1 dc ${v}`, "POWER_SOURCES", txt(e.v, "V")]; case "i": return [`i${p} %t1 %t2 dc ${v}`, "SIGNAL_CURRENT_SOURCES", txt(e.v, "A")];
  case "a": return [`v${p} %t2 %t1 ` + (e.wave === "square" ? `pulse(${v6(-e.v)} ${v} 0 1n 1n ${v6(.5 / hz)} ${v6(1 / hz)})` : e.wave === "triangle" ? `pulse(${v6(-e.v)} ${v} 0 ${v6(.5 / hz)} ${v6(.5 / hz)} 1n ${v6(1 / hz)})` : `dc 0 ac 1 0 sin(0 ${v} ${v6(hz)})`), "POWER_SOURCES", `${txt(e.v, "V")} ${txt(hz, "Hz")}`];
  case "s": return [`r${p} %t1 %t2 ${e.on ? "1m" : "100g"}`, "RESISTOR", e.on ? "Closed" : "Open"]; case "d": return [`d${p} %t1 %t2 dm${p}\n.model dm${p} D(IS=2.5n N=1.75)`, "DIODE", ""]; case "e": return [`d${p} %t1 %t2 dm${p}\n.model dm${p} D(IS=${v6(.01 / Math.exp((e.v || 2) / (2 * .02585)))} N=2)`, "DIODE", "LED"];
  case "q": case "p": return [`q${p} %t2 %t1 %t3 qm${p}\n.model qm${p} ${e.k === "q" ? "NPN" : "PNP"}(IS=1e-14 BF=${v})`, "TRANSISTORS", ""]; case "m": return [`m${p} %t2 %t1 %t3 %t3 mm${p}\n.model mm${p} NMOS(VTO=${v} KP=0.5)`, "TRANSISTORS", ""];
  case "o": return [`b${p} %t3 0 v=${v}*tanh(1e5*(v(%t2)-v(%t1))/${v})`, "ANALOG", ""]; case "g": return ["", "POWER_SOURCES", ""]; } }
const strings = (...a) => `<Item>\n<CiaCollString Class="CiaCollString">\n<strings>\n${a.map((x) => `<Item Value="${S(x)}"/>`).join("\n")}\n</strings>\n</CiaCollString>\n</Item>`, NO = (n) => Array(n).fill("<Item/>").join("\n");
const one = (tag, attr) => `<Item>\n<${tag} Class="${tag}" ${attr}/>\n</Item>`, cs = (v) => one("CiaCString", `String="${S(v)}"`), num = (v) => one("CiaDOUBLE", `Double="${v}."`);
const items = (a) => a.length ? `>\n${a.map((x) => `<Item Value="${x}"/>`).join("\n")}\n</` : "/>", list = (tag, a) => `<${tag}${items(a)}${a.length ? tag + ">" : ""}`, D = (x) => { const s = String(+x); return /[.e]/.test(s) ? s : s + "."; };
const scale = (v) => { const t = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, " "], [1e-3, "m"], [1e-6, "u"], [1e-9, "n"], [1e-12, "p"]], a = Math.abs(v) || 1; return t.find(([k]) => a >= k * .9999999) || t[7]; };
const params = (q) => { const d = q.flatMap(([v]) => ["0", v]); return `<Item>\n<CiaParamList Class="CiaParamList">\n${list("doubles", d.map(D))}\n${list("strings", q.map(() => S("Param")))}\n${list("parameters", d.map((x) => { const [k, p] = scale(+x); return S(+x ? v6(x / k) + p.trim() : "0"); }))}\n${list("paramindicators", d.map(() => 1))}\n</CiaParamList>\n</Item>`; };
const dialog = (q) => `<Item>\n<CiaProperDlg Class="CiaProperDlg" ActivePage="0" LastTimeInTableViewStatus="0">\n${list("doubles", q.map(([v]) => D(scale(v)[0])))}\n${list("strings", q.map(([v, u]) => S(scale(v)[1] + u)))}\n<parameters/>\n<paramindicators/>\n</CiaProperDlg>\n</Item>`;
const SHOW = one("CiaDisplay", 'ShowLabels="1" ShowValues="1" ShowReferenceID="1" ShowCompIC="1" ShowCompTol="1"');
const called = (e, val) => val || { d: "Diode", q: "NPN", p: "PNP", m: "NMOS", o: "Op-amp" }[e.k] || "Part"; // what Multisim writes beside a part with no value
const TYPE = { g: "12", r: "29", b: "29", c: "31", l: "30" };
const FAULT = `<Item>\n<CiaFault Class="CiaFault" FaultType="3" LeakResistanceValue="100." LeakResistanceScale="${S("Ohm")}">\n<FaultPorts/>\n</CiaFault>\n</Item>`; // without it Multisim leaves the part out of the calculation
const attrs = (e, tpl, fam, val, n, q) => { const g = e.k === "g", A = Array(48).fill("<Item/>"), G = ["Generic", "", "", "L0", "V7", "A0", g ? "Sources" : "Basic"]; A[4] = strings(fam, g ? "GROUND" : called(e, val), fam, g ? "DUMMY" : called(e, val), String(n), "", "", "", ...G); A[5] = strings(TYPE[e.k] || "46", "Product", fam, "", g ? "0" : C.KIND[e.k][1] + "%d", tpl, "", "", "", "");
  A[8] = FAULT; A[11] = SHOW; if (q) A[13] = dialog(q); if (!g) { A[14] = strings("A"); A[18] = strings(); A[47] = strings("A"); } A[17] = num(g ? 102 : 200); A[20] = num(g ? 0 : -1); A[21] = cs(""); if (!g) { A[41] = cs(val); A[42] = cs(val); A[43] = cs(""); A[44] = cs("0"); } A[46] = num(0); return A.slice(4).join("\n"); };
X.draw = (list) => { const parts = list.map((e) => ({ ...e })); C.names(parts); let B = C.build(parts);
  if (!parts.some((e) => e.k === "g")) { // Multisim wants a ground: where our simulator has its zero, at the lowest end of a part there
    const low = parts.filter((e) => !"wn".includes(e.k)).flatMap((e) => C.pins(e).map((p, i) => [p, e.net[i]])).filter(([, n]) => n === 0).map(([p]) => p).sort((p, q) => q[1] - p[1] || p[0] - q[0])[0]; if (low) { // hung where nothing is drawn below it, else beside the wire
      const full = (x, y) => parts.some((e) => { if (!e.b) return false; for (let i = 0; i <= 40; i++) { const u = e.a[0] + (e.b[0] - e.a[0]) * i / 40, v = e.a[1] + (e.b[1] - e.a[1]) * i / 40; if (Math.abs(u - x) < .8 && v > y + .1 && v < y + 1.7) return true; } return false; }), pts = [low, ...parts.filter((e) => e.k === "w" && e.net && e.net[0] === 0 && e.net[1] === 0).flatMap((e) => [e.a, e.b])], free = pts.filter(([x, y]) => !full(x, y)).sort((p, q) => q[1] - p[1])[0]; let at = free || low;
      if (!free) for (const d of [1, -1, 2, -2]) { const x = low[0] + d; if (!full(x, low[1]) && !parts.some((e) => e.b && e.k !== "w" && Math.abs((e.a[1] + e.b[1]) / 2 - low[1]) < .8 && Math.min(e.a[0], e.b[0]) < Math.max(x, low[0]) && Math.max(e.a[0], e.b[0]) > Math.min(x, low[0]))) { parts.push({ k: "w", a: [...low], b: [x, low[1]] }); at = [x, low[1]]; break; } }
      parts.push({ k: "g", a: [...at], b: [at[0], at[1] + 1] }); B = C.build(parts); } } let next = 700000000; const id = () => next += 8, circ = id(), objs = [], refs = [], els = [], labels = [], nodes = new Map(), ends = new Map(), key = (p) => p.join();
  const all = parts.flatMap((e) => [e.a, e.b, ...C.pins(e)]), ox = 5 - Math.min(...all.map((p) => p[0])), oy = 7 - Math.min(...all.map((p) => p[1])), at = (p) => [Math.round((p[0] + ox) * U), Math.round((p[1] + oy) * U)], W = Math.max(...all.map((p) => p[0])) + ox + 5, H = Math.max(...all.map((p) => p[1])) + oy + 6;
  const node = (n) => { if (!nodes.has(n)) nodes.set(n, { id: id(), text: id(), ports: [], links: [], at: null, name: String(n) }); return nodes.get(n); };
  const ground = () => { const w = guid(); labels.push(`<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="4" Value="${S("0")}" ID="${w}" Priority="0" LastOverruleName="" LastNetName="${S("0")}" LastLocalName=""/>`); return `<ElectricalObject HiddenName="0">\n<ModifierInfo>\n<Element NetModifier="${S("NI_EWB_NET_GLOBAL_GROUND")}">\n<Item Value="${S("0")}" Guid="${w}"/>\n</Element>\n</ModifierInfo>\n</ElectricalObject>`; };
  const segs = [], seg = (pin, net, pts) => segs.push({ pin, net, pts });
  for (const e of parts) { if (e.k === "w" || e.k === "n") continue; const P = C.pins(e).map(at), a = at(e.a), b = at(e.b), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], m = C.one(e.k) ? a : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = [], comp = id(), g = guid(), name = e.name || "0";
    const F = (q, z = 1) => [Math.round(m[0] + z * (d[0] * q[0] - d[1] * q[1])), Math.round(m[1] + z * (d[1] * q[0] + d[0] * q[1]))]; let stubs; // where each pin of the symbol is: a little inside, a short wire leads out
    if (e.k === "g") { stubs = [[a[0], a[1] + 9]]; L.push([stubs[0], [a[0], a[1] + 18]], ...[11, 7, 3].map((w, i) => [[a[0] - w, a[1] + 18 + i * 4], [a[0] + w, a[1] + 18 + i * 4]])); }
    else if (C.three(e.k)) { const f = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [Math.round(p[0] + (q[0] - p[0]) / l * 9), Math.round(p[1] + (q[1] - p[1]) / l * 9)]; };
      if (e.k === "o") { const s = (p) => [p[0] + d[0] * 9 | 0, p[1] + d[1] * 9 | 0], n = [-d[1], d[0]], back = [a[0] + d[0] * 12, a[1] + d[1] * 12], tip = [b[0] - d[0] * 12, b[1] - d[1] * 12], c1 = [back[0] + n[0] * 30, back[1] + n[1] * 30], c2 = [back[0] - n[0] * 30, back[1] - n[1] * 30]; stubs = [s(P[0]), s(P[1]), f(P[2], a)]; L.push([c1, tip, c2, c1].map((p) => p.map(Math.round))); P.slice(0, 2).forEach((p, i) => { const e0 = [p[0] + d[0] * 12, p[1] + d[1] * 12].map(Math.round), k = [p[0] + d[0] * 20, p[1] + d[1] * 20]; L.push([stubs[i], e0], [[k[0] - 3, k[1]], [k[0] + 3, k[1]]].map((q) => q.map(Math.round))); if (i) L.push([[k[0], k[1] - 3], [k[0], k[1] + 3]].map((q) => q.map(Math.round))); }); L.push([stubs[2], tip.map(Math.round)]); }
      else { const n = [(P[1][0] - b[0]) / (2 * U), (P[1][1] - b[1]) / (2 * U)], pt = (t, s) => [Math.round(b[0] + d[0] * t + n[0] * s), Math.round(b[1] + d[1] * t + n[1] * s)]; stubs = [f(P[0], b), f(P[1], b), f(P[2], b)]; const bar = -14; L.push([stubs[0], pt(e.k === "m" ? bar - 4 : bar, 0)], [pt(bar, 12), pt(bar, -12)]); if (e.k === "m") L.push([pt(bar - 4, 10), pt(bar - 4, -10)], [pt(bar, 9), pt(0, 9), stubs[1]], [pt(bar, -9), pt(0, -9), stubs[2]], [pt(bar + 6, -5), pt(bar + 1, -9), pt(bar + 6, -13)]); else { L.push([pt(bar, 5), pt(0, 15), stubs[1]], [pt(bar, -5), pt(0, -15), stubs[2]]); L.push(e.k === "q" ? [pt(-8, -13), pt(-2, -14), pt(-4, -8)] : [pt(-7, -5), pt(bar + 2, -6), pt(-10, -12)]); } } }
    else { const [r, ...G] = LOOK[e.k]; stubs = [F([-(len / 2 - 9), 0]), F([len / 2 - 9, 0])]; if (e.k === "s") G.push(e.on ? [[-10, 0], [10, 0]] : [[-10, -1], [9, -10]]); L.push([stubs[0], F([-r, 0], Z)], [F([r, 0], Z), stubs[1]], ...G.map((l) => l.map((q) => F(q, Z)))); }
    const [tpl, fam, val, q] = spice(e), ports = P.map((_, i) => ({ id: id(), con: id(), end: id(), n: i + 1 })), xs = L.flat().map((p) => p[0]), ys = L.flat().map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), up = y1 - y0 > x1 - x0;
    const label = (tag, s, h, x, y) => box(tag, id(), `${BASE} Output="${S(s)}" PenColor="0" FgColor="0" BgColor="16777215" ${font(h)} ${T(Math.round(x), Math.round(y))} Hidden="0" HorizontalAlign="0" VerticalAlign="0" KeepCurrentFont="0"`), small = (tag, s) => box(tag, id(), `${BASE} Output="${S(s)}" Rotation="0" Position="0" ${font(8)} ${tag.endsWith("Name") ? font(8, "FontOriginal") + " " : ""}${T(x0, y0)} Hidden="0" HorizontalAlign="0" VerticalAlign="1"`);
    const inner = [label("CIITSymTextCompName", e.k === "g" ? "" : name, 12, up ? x1 + 5 : (x0 + x1) / 2 - 8, up ? (y0 + y1) / 2 - 18 : y0 - 21), label("CIITSymTextCompValue", val, 10, up ? x1 + 5 : (x0 + x1) / 2 - 12, up ? (y0 + y1) / 2 + 1 : y1 + 4), label("CIITSymTextCompLocation", "", 8, x0, y1 + 16), box("CIITSymbolBorderRect", id(), `${BASE} pt0X="${x0}" pt0Y="${y0}" pt1X="${x1}" pt1Y="${y1}" ${T()} Hidden="0"`), ...L.map((l) => box("CODMultiLineComp", id(), `${BASE} ArrowAtSource="0" ArrowAtTarget="0" ${pen()} ${T()} Hidden="0"`, `<Points>\n${l.map(([x, y]) => `<Item X="${x}" Y="${y}"/>`).join("\n")}\n</Points>`)),
      ...ports.map((p, i) => { const [x, y] = stubs[i]; return box("CIITPinSymbolComp", id(), `instID="0" Stretchable="0" Moveable="1" LabelSelectable="1" Selectable="1" LockedPenColor="0" LockedBrushColor="0" Layer="511" Brush-Style="1" Brush-Hatch="0" PenColor="0" FgColor="0" BgColor="16777215" ${font(-13)} Pen-Style="0" Pen-Width="1" Pen-Color="0" ${T()} Hidden="0" Container="0" Type="" ToolTip="" Prompt="" UserDefinedLabelPos="1" LabelPos="0" HorizLabelPos="0" PinName="${S(p.n)}" PinNumber="${S(p.n)}" PinShape="2" ShowName="0" ShowNameUser="2" ShowNumber="0" ShowNumberUser="2" RotationName="0" PositionName="0" RotationNumber="0" PositionNumber="0" OriginalPinNamePositionInSEX="${x}" OriginalPinNamePositionInSEY="${y}" PinNumberOrientationInSE="0" PinNameOrientationInSE="0" InternalPin="0" PinNumberLocationside="3" PinNameLocationside="3" PinType="" PortID="${p.id}"`,
        `<Objects>\n${box("CIITPinConnectorComp", p.con, `${BASE} Text="" Internal="0" ptCenterX="${x}" ptCenterY="${y}" Mobility="0" ${pen(0)} ${T()} Hidden="0"`, `${e.k === "g" ? ground() : EO}\n<ConnectList>\n${ref("CODPinComp", p.end)}\n</ConnectList>`)}\n${small("CIITPinSymTextCompName", p.n)}\n${small("CIITPinSymTextCompNumber", p.n)}\n</Objects>\n${EO}`); })];
    objs.push(box("CIITSymbolComp", id(), `instID="0" Stretchable="0" Moveable="1" LabelSelectable="1" Selectable="1" LockedPenColor="0" LockedBrushColor="0" Layer="511" PenColor="16711680" FgColor="16711680" ${T()} Hidden="0" Container="0" Type="" ToolTip="" Prompt="" UserDefinedLabelPos="1" LabelPos="0" HorizLabelPos="0" DBComponentSectionName="" DBComponentType="0" OrientationFlip="0" OriginalColor="4294967295" FileDataPackageID="" InstanceRefDes="${S(name)}" IRSection="" IRSectionID="0" ElvisFlags="0" NumSections="1" CiComponent="${comp}"`, `<Objects>\n${inner.join("\n")}\n</Objects>`));
    const par = tpl ? `<Item>\n<CiaSpiceTmpltExprt Class="CiaSpiceTmpltExprt" String="${S(tpl + "\n")}"/>\n</Item>\n${params(q || [])}` : NO(2);
    els.push(`<Item CiID="${comp}" Class="CiComponent">\n<CiComponent Class="CiComponent" LocalName="${S(name)}" SymCompID="0" InstanceID="${g}" Circuit="${circ}">\n<Attributes>\n<Item/>\n${par}\n<Item/>\n${attrs(e, tpl, fam, val, P.length, q)}\n</Attributes>\n<Ports>\n${ports.map((p) => `<Item CiID="${p.id}"/>`).join("\n")}\n</Ports>\n</CiComponent>\n</Item>`);
    ports.forEach((p, i) => { const N = node(e.net[i]); N.ports.push(p.id); els.push(`<Item CiID="${p.id}" Class="CiPort">\n<CiPort Class="CiPort" LocalName="${S(p.n)}" Component="${comp}">\n<Attributes>\n${NO(4)}\n${strings(fam, e.k === "g" ? "GROUND" : called(e, val), "NON", "", String(p.n), "")}\n${strings("", "", "", "", "", "", String(p.n), "", "GRP:A", "", "A", "A")}\n<Item/>\n<Item>\n<CiaNodeType Class="CiaNodeType" DWORD="256"/>\n</Item>\n</Attributes>\n<Nodes>\n<Item CiID="${N.id}"/>\n</Nodes>\n</CiPort>\n</Item>`); seg(p, e.net[i], [stubs[i], P[i]]); }); }
  // drawn wires, cut where something joins them
  const spots = [...new Map(parts.flatMap((e) => e.k === "w" ? [e.a, e.b] : e.k === "n" ? [] : C.pins(e)).map((p) => [key(p), p])).values()], pinAt = new Set(parts.flatMap((e) => "wn".includes(e.k) ? [] : C.pins(e).map(key))), seen = new Set();
  for (const w of parts.filter((e) => e.k === "w")) { const n = B.net(w.a), cut = spots.filter((p) => C.on(p, w.a, w.b) && (key(p) === key(w.a) || key(p) === key(w.b) || pinAt.has(key(p)) || B.net(p) === n && parts.some((q) => q !== w && q.k === "w" && (key(q.a) === key(p) || key(q.b) === key(p))))).sort((p, q) => Math.hypot(p[0] - w.a[0], p[1] - w.a[1]) - Math.hypot(q[0] - w.a[0], q[1] - w.a[1])); for (let i = 1; i < cut.length; i++) { const k = [key(cut[i - 1]), key(cut[i])].sort().join("|"); if (k[0] && !seen.has(k)) { seen.add(k); seg(null, n, [at(cut[i - 1]), at(cut[i])]); } } }
  // pieces that only meet each other become one wire with corners
  const meet = () => { const M = new Map(); segs.forEach((s) => { for (const end of [0, 1]) { if (s.pin && !end) continue; if (s.pin2 && end) continue; const k = key(end ? s.pts[s.pts.length - 1] : s.pts[0]); (M.get(k) || M.set(k, []).get(k)).push([s, end]); } }); return M; };
  for (let go = true; go;) { go = false; for (const [, L] of meet()) if (L.length === 2 && L[0][0] !== L[1][0]) { const [[s, i], [q, j]] = L, A = i ? s.pts : [...s.pts].reverse(), Z = j ? [...q.pts].reverse() : q.pts, pin = i ? s.pin : s.pin2, pin2 = j ? q.pin : q.pin2; segs.splice(segs.indexOf(q), 1); s.pts = [...A, ...Z.slice(1)]; s.pin = pin; s.pin2 = pin2; if (!s.pin && s.pin2) { s.pts.reverse(); [s.pin, s.pin2] = [s.pin2, null]; } go = true; break; } }
  const tidy = (P) => P.filter((p, i) => !i || i === P.length - 1 || Math.abs((p[0] - P[i - 1][0]) * (P[i + 1][1] - p[1]) - (p[1] - P[i - 1][1]) * (P[i + 1][0] - p[0])) > 1e-6), J = new Map();
  for (const [k, L] of meet()) { if (L.length < 3 && !(L.length === 2)) continue; J.set(k, { id: id(), ends: [] }); }
  for (const s of segs) { const N = node(s.net), link = id(), P = tidy(s.pts), E2 = [s.pin, s.pin2].map((pin, i) => { const p = i ? P[P.length - 1] : P[0], me = pin ? pin.end : id(), j = pin ? null : J.get(key(p)); if (j) j.ends.push(me); refs.push(box("CODPinComp", me, `${BASE} Text="" Internal="0" CenterX="${p[0]}" CenterY="${p[1]}" Mobility="1" Pen-Style="5" Pen-Width="1" Pen-Color="0" Hidden="0"`, `${EO}\n<ConnectList>${pin ? "\n" + ref("CIITPinConnectorComp", pin.con) + "\n" : j ? "\n" + ref("CODPinComp", j.id) + "\n" : ""}</ConnectList>`)); return me; });
    const gi = guid(); labels.push(`<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="${gi}" Priority="0" LastOverruleName="" LastNetName="${S(N.name)}" LastLocalName=""/>`); N.links.push(link); N.at = N.at || P[0]; refs.push(ref("CIITLinkComp", link)); objs.push(box("CIITLinkComp", link, `${BASE} ArrowAtSource="0" ArrowAtTarget="0" LineHidden="0" ${pen(255)} Hidden="0" ShowWhenNetSet="0" Connect1="${E2[0]}" Connect2="${E2[1]}" IsElvisHiddenWireFlags="0" Node="${N.id}" NodeText="${N.text}"`, `<Points>\n${P.map(([x, y]) => `<Item X="${x}" Y="${y}"/>`).join("\n")}\n</Points>\n<ElectricalObject HiddenName="0">\n<ModifierInfo>\n<Element NetModifier="${S("NI_EWB_NET_AUTONAMED")}">\n<Item Value="" Guid="${gi}"/>\n</Element>\n</ModifierInfo>\n</ElectricalObject>`)); }
  for (const [k, j] of J) { const [x, y] = k.split(",").map(Number); objs.push(box("CODPinComp", j.id, `${BASE} Text="" Internal="0" CenterX="${x}" CenterY="${y}" Mobility="0" ${pen(255)} ${T()} Hidden="0"`, `${EO}\n<ConnectList>\n${j.ends.map((i) => ref("CODPinComp", i)).join("\n")}\n</ConnectList>`)); }
  for (const p of parts) if (p.k !== "w" && p.k !== "n") for (const c of [0]) void c;
  for (const N of nodes.values()) { if (N.links.length) objs.push(box("CODNodeTextComp", N.text, `${BASE} Output="" PenColor="255" FgColor="0" BgColor="16777215" ${font(8)} ${T(N.at[0] + 4, N.at[1] - 13)} Hidden="0" HorizontalAlign="0" VerticalAlign="0" KeepCurrentFont="0"`, `<Links>\n${N.links.map((l) => ref("CIITLinkComp", l)).join("\n")}\n</Links>`)); els.push(`<Item CiID="${N.id}" Class="CiNode">\n<CiNode Class="CiNode" LocalName="${S(N.name)}" Circuit="${circ}">\n<Attributes>\n${NO(7)}\n<Item>\n<CiaNodeType Class="CiaNodeType" DWORD="256"/>\n</Item>\n${NO(3)}\n${SHOW}\n${NO(4)}\n${num(N.name === "0" ? 1 : 0)}\n</Attributes>\n<Ports>\n${N.ports.map((p) => `<Item CiID="${p}"/>`).join("\n")}\n</Ports>\n</CiNode>\n</Item>`); }
  const comps = els.filter((x) => x.includes('Class="CiComponent"')).map((x) => /CiID="(\d+)"/.exec(x)[1]); els.push(`<Item CiID="${circ}" Class="CiCircuit">\n<CiCircuit Class="CiCircuit" LocalName="">\n<Attributes/>\n<Models/>\n<Nodes>\n${[...nodes.values()].map((n) => `<Item CiID="${n.id}"/>`).join("\n")}\n</Nodes>\n<Probes/>\n<ProbeExts/>\n<CompAddRefs/>\n<Components>\n${comps.map((c) => `<Item CiID="${c}"/>`).join("\n")}\n</Components>\n</CiCircuit>\n</Item>`);
  return { circ, objs, refs, els, labels, W: W * U, H: H * U, nodes: nodes.size }; };
// ---- The file around it
const settings = (w, h) => Object.entries({ "Border ON": 1, "Bounds ON": 0, "Grid ON": 0, "Ruler Bars ON": 0, "Title Block ON": 0, "Color Scheme": "White Background", "Color Background": "ffffff", "Color Selection": "0", "Color Wire": "ff", "Color Component Active": "ff0000", "Color Component Passive": "ff0000", "Color Component Virtual": "ff0000", "Show Component Label": 1, "Show Component RefID": 1, "Show Component Value": 1, "Show Component Attribute": 1, "Show Component IC": 1, "Show Component Tolerance": 1, "Show Node Names": 0, "Show Pin Name": 2, "Show Pin Number": 2, "Wire Width": 1, "Bus Width": 3, "Zoom Level": 1, "Is Autowire on connection": 1, "Is Autowire on move": 1, "Simulation Rename Nodes": 1, "Simulation Rename Components": 1,
  "Sheet Size": w === 11 && h === 8.5 ? "A" : "Custom", "Sheet Orientation": "Landscape", "Sheet Measurement Units": "Inches", "Sheet Width": w * 96, "Sheet Height": h * 96, "Sheet Width In Inch": w, "Sheet Height In Inch": h, "Sheet Width Pixels In Inch": 96, "Sheet Height Pixels In Inch": 96 }).map(([k, v]) => `<Element Key="${S(k)}">\n<Item Value="${S(String(v))}"/>\n</Element>`).join("\n");
X.text = (parts, title = "Circuit") => { const r = X.draw(parts), pw = Math.max(11, Math.ceil(r.W / 96 + .5)), ph = Math.max(8.5, Math.ceil(r.H / 96 + .5)); return `<?xml version="1.0" encoding="ASCII"?>
<MSMElectronicsWorkbench Schema="67">
<Project Class="CProject" ProgramVersion="14.0.0.0" CurrentVersion="" Name="${S(title)}" ProjectID="${guid()}" AppName="&amp;ASCMultisim" AppExeVer="&amp;ASC14.0.0.0" AppVersion="&amp;ASC14.0.431" AppBuildDate="" User="" Dusted="0" IsElvisProject="0" ElvisProjectVersion="0" LockedByUser="">
<UniqueSheets>
<SheetInfos>
<SheetContainer Class="CSheetContainer" ObjectID="344001078">
<Sheet>
<Variable>
<DesignSheet Class="CSCH_CAPSubSheet" ObjectID="344001076" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="16842788" LineThickness="0" CurveMode="1" EndCap="0" Rotation="0" MultiObjects="0" Mirrored="0" Name="" DocType="&amp;ASCSCH_CAPDESIGN" Title="${S(title)}" PageName="&amp;ASC1" WorkAreaLeft="-148500000" WorkAreaBottom="-105000000" WorkAreaRight="148500000" WorkAreaTop="105000000" SheetID="${guid()}" SaveID="${guid()}">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
</Object>
<Group>
<Store Class="CDrawingStore">
<DataTreeContainer Class="CTreeDataContainer">
<Rectangle Class="CDrawRectangle" ObjectID="344001077" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="38" LineThickness="0" CurveMode="1" EndCap="0">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
</Object>
</Rectangle>
</DataTreeContainer>
</Store>
<RefPoint Class="CRefPoint" X="0" Y="0"/>
</Group>
<Sheet>
<Variable>
<OrthogonalGrid Class="COrthogonalGrid" GridStyle="0" VisibleStep="1000000" GridStep="1" SecondGridStep="500000"/>
</Variable>
<UnitInfo Class="CUnitInfo" Name="&amp;ASCmil" Factor="3.937007874015748e-005" DBFactor="1" Indicator="&amp;ASCmil"/>
<PreSubSheet/>
<Store Class="CDrawingStore">
<DataTreeContainer Class="CTreeDataContainer"/>
</Store>
<XMLSubSheet>
<CIITHierDoc Class="CIITHierDoc">
<Diagram>
<CIITDiagram Class="CIITDiagram" Orientation="2" ArrowSize="0" LeftMargin="0.699999988" RightMargin="0.200000003" TopMargin="0.200000003" BottomMargin="0.200000003" PageWidth="${pw}" PageHeight="${ph}" PrintZoom="100" SetupInInches="1" PrintFitOnePage="0" PrintIn2Color="1" PrintBackground="0" PrintInstrument="0" PrintSubckt="0" SimState="" SimStateDataInOldVersion="1" OwnerName="" DiagDescription="" SimulationLevel="0" MultisimInternalVersion="1000" PhaseShiftReversed="1" Reserv_char2="0" Reserv_char3="0" Reserv_char4="0" Reserv_int3="0" Reserv_int4="0" DescriptionBox="" Tolerances="" DiagDescriptionRichText="" Reserv_str4="" Reserv_float1="0." Reserv_float2="0." Reserv_double1="0." Reserv_double2="0." UniqueIDData1="${Math.random() * 2e9 | 0}" UniqueIDData2="${Math.random() * 6e4 | 0}" UniqueIDData3="${Math.random() * 6e4 | 0}" UniqueIDData4_0="${Math.random() * 256 | 0}" UniqueIDData4_1="${Math.random() * 256 | 0}" UniqueIDData4_2="${Math.random() * 256 | 0}" UniqueIDData4_3="${Math.random() * 256 | 0}" UniqueIDData4_4="${Math.random() * 256 | 0}" UniqueIDData4_5="${Math.random() * 256 | 0}" UniqueIDData4_6="${Math.random() * 256 | 0}" UniqueIDData4_7="${Math.random() * 256 | 0}" TBTitle="&amp;ASC&amp;s" TBDescription="&amp;ASC&amp;j" TBDesignedBy="" TBCheckedBy="" TBApprovedBy="" TBSize="" TBDate="&amp;ASC&amp;d" TBDocumentNumber="" TBRevision="" TBSheet="&amp;ASC&amp;p" TBOf="&amp;ASC&amp;P" TBCustom_1="" TBCustom_2="" TBCustom_3="" TBCustom_4="" TBCustom_5="">
<Components>
<CODComposite Class="CODComposite" instID="0" Stretchable="1" Moveable="1" LabelSelectable="1" Selectable="1" LockedPenColor="0" LockedBrushColor="0" Layer="511" Transformer-M00="1." Transformer-M01="0." Transformer-M10="0." Transformer-M11="1." Transformer-M20="0." Transformer-M21="0." Hidden="0">
<Objects>
${r.objs.join("\n")}
</Objects>
<ReferencedComponents>
${r.refs.join("\n")}
</ReferencedComponents>
</CODComposite>
</Components>
<CiCircuitXMLizeHelper Class="CiCircuitXMLizeHelper" Circuit="${r.circ}"/>
<CircPrefs>
<CIITCircuitPrefs Class="CIITCircuitPrefs">
<Settings>
${settings(pw, ph)}
</Settings>
</CIITCircuitPrefs>
</CircPrefs>
<Restrictions>
<CCircuitRestriction Class="CCircuitRestriction">
<CCircuitGeneral Class="CCircuitGeneral" Password="" ShowCompValue="1" ShowCorpDB="1" ShowCompFault="1" UseSubcircuits="1" ShowBinInstrument="1" ShowBinMultisimDB="1" ShowBinUserDB="1" ShowBinInUse="1" CircuitLocked="1"/>
<AnalysisEnable/>
</CCircuitRestriction>
</Restrictions>
<PCBLayers/>
<HiddenTitleBlockStorage>
<CODComposite Class="CODComposite" instID="0" Stretchable="1" Moveable="1" LabelSelectable="1" Selectable="1" LockedPenColor="0" LockedBrushColor="0" Layer="511" Hidden="0">
<Objects/>
<ReferencedComponents/>
</CODComposite>
</HiddenTitleBlockStorage>
<Elements>
${r.els.join("\n")}
</Elements>
</CIITDiagram>
</Diagram>
<InstrumentsData/>
</CIITHierDoc>
</XMLSubSheet>
<ExportInformation Class="CTotalExportInformation" Init="1" CurSel="" OutFolder="&amp;ASC.\\Ultiboard Exports\\" OutOptions="3">
<DataExportContainer Class="CExportContainer" Name="&amp;ASCDefault" SortNum="0"/>
<CurrentContainer Type="4">
<DataExportContainer Class="CExportContainer" Name="" SortNum="0"/>
</CurrentContainer>
</ExportInformation>
<TTFont/>
</Sheet>
</DesignSheet>
</Variable>
</Sheet>
</SheetContainer>
</SheetInfos>
</UniqueSheets>
<DesignSheet Class="CDrwSubSheet" ObjectID="344001074" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="16842788" LineThickness="0" CurveMode="1" EndCap="0" Rotation="0" MultiObjects="0" Mirrored="0" Name="" DocType="&amp;ASCPROJECT" Title="${S(title)}" PageName="&amp;ASC1" WorkAreaLeft="-3000000" WorkAreaBottom="-3000000" WorkAreaRight="33000000" WorkAreaTop="33000000" SheetID="${guid()}">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
</Object>
<Group>
<Store Class="CDrawingStore">
<DataTreeContainer Class="CTreeDataContainer">
<Rectangle Class="CDrawRectangle" ObjectID="344001075" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="38" LineThickness="0" CurveMode="1" EndCap="0">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
</Object>
</Rectangle>
</DataTreeContainer>
</Store>
<RefPoint Class="CRefPoint" X="0" Y="0"/>
</Group>
<Sheet>
<Variable>
<OrthogonalGrid Class="COrthogonalGrid" GridStyle="2" VisibleStep="1000000" GridStep="1" SecondGridStep="1"/>
</Variable>
<LayerDefinition Class="CLayerDefinition">
<LayerInfo Class="CLayerInfo" RGB="0" DrawMode="13" Name="&amp;ASCLayer1" Number="0" State="3" Properties="32" Type="1" Mirror="" UserDescription="&amp;ASCProject" GroupNumber="65536" GroupDescription="&amp;ASCProject Layers" ForceLayerNum="512">
<LayerInfoExtension>
<LayerInfoExtension Class="CLayerInfoExtension" Routability="1" TraceBias="3" LayerType="0"/>
</LayerInfoExtension>
<DllStack>
<DllString Name="&amp;ASCUT_GenSettings"/>
</DllStack>
</LayerInfo>
</LayerDefinition>
<UnitInfo Class="CUnitInfo" Name="&amp;ASCmil" Factor="3.937007874015748e-005" DBFactor="1" Indicator="&amp;ASCmil"/>
<PreSubSheet/>
<Store Class="CDrawingStore">
<DataTreeContainer Class="CTreeDataContainer">
<Group Class="CSheetComponent" ObjectID="344001080" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="16842790" LineThickness="0" CurveMode="1" EndCap="0" Rotation="0" MultiObjects="0" Mirrored="0" Name="" SheetName="${S(title)}" GUID="${guid()}" Path="" PathAbs="">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
</Object>
<Group>
<Store Class="CDrawingStore">
<DataTreeContainer Class="CTreeDataContainer">
<Rectangle Class="CDrawRectangle" ObjectID="344001077" Layer="511" LineColor="2" LineRGB="0" FillColor="2" FillRGB="0" ObjectInfo="38" LineThickness="0" CurveMode="1" EndCap="0">
<Object>
<Point Class="CDrawPoint" X="0" Y="0"/>
<Point Class="CDrawPoint" X="0" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="30000000"/>
<Point Class="CDrawPoint" X="30000000" Y="0"/>
</Object>
</Rectangle>
</DataTreeContainer>
</Store>
<RefPoint Class="CRefPoint" X="0" Y="0"/>
</Group>
<Extensions>
<Extension Class="CMultisimSheetComponentExtension">
<Variant Class="CSheetVariantData" CurrentVariant="&amp;ASCDefault1">
<SheetVariantMap>
<VariantNames VariantName="&amp;ASCDefault1">
<VariantData Class="CVariantData" Comments=""/>
</VariantNames>
</SheetVariantMap>
<Reports Class="CReportVariantData" IncludeVariantByDefault="1">
<SheetVariantMap/>
</Reports>
</Variant>
</Extension>
</Extensions>
</Group>
</DataTreeContainer>
</Store>
<SubSheet/>
<ExportInformation Class="CTotalExportInformation" Init="1" CurSel="" OutFolder="&amp;ASC.\\Ultiboard Exports\\" OutOptions="3">
<DataExportContainer Class="CExportContainer" Name="&amp;ASCDefault" SortNum="0"/>
<CurrentContainer Type="4">
<DataExportContainer Class="CExportContainer" Name="" SortNum="0"/>
</CurrentContainer>
</ExportInformation>
<TTFont/>
</Sheet>
</DesignSheet>
<UniqueSheetGroups>
<SheetGroupInfo FirstSheetComponentObjectID="344001080">
<Extensions>
<Extension>
<CCircuitParamSheetGroupExtension Class="CCircuitParamSheetGroupExtension">
<CircuitParamData>
<CircuitParamNameList/>
</CircuitParamData>
</CCircuitParamSheetGroupExtension>
</Extension>
</Extensions>
</SheetGroupInfo>
</UniqueSheetGroups>
<Extensions>
<Extension Class="CODProjectExtension">
<CDesignNetContainer Class="CDesignNetContainer" BusLineMode="1">
<NetLabels>
<Item TreeInstanceProxy="&amp;ASC{12BB5258-FDBE-445F-BD4A-C0724CB935B0}/{5711CE00-0000-4000-9000-000000000002}/">
<Items>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="4" Value="&amp;ASC0" ID="{1E46401A-B5CD-492B-908C-889CB57E24E8}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC0" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{3E317E99-2DEB-4B87-96AD-849FBB166976}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC0" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{AC6C27E3-397F-4F96-9C64-EC364DBB82E3}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC1" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{178B2FFC-C175-44DA-9771-72DCCAF283A8}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC1" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{FE3F1312-5983-454A-9896-D8DAA7921D53}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC2" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{655E40E9-EC4D-453F-9A3B-065AD6C52968}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC3" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{BD67F4AA-630E-413B-9FC3-64243616B407}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC0" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{6EB49E69-879A-4C94-9199-A643054BC4C0}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC1" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{8E32CAAC-B60C-4897-9FF5-D9A7021911B1}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC0" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{961BC46F-FF04-4F15-9761-4E4E2AE32C33}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC1" LastLocalName=""/>
<CSchDesignNetLabel Class="CSchDesignNetLabel" Modifier="256" Value="" ID="{DA3FC3E4-053B-44AB-9FB9-8DAA2FF4F1D3}" Priority="0" LastOverruleName="" LastNetName="&amp;ASC1" LastLocalName=""/>
</Items>
</Item>
</NetLabels>
</CDesignNetContainer>
</Extension>
<Extension Class="CCpuInterfaceExtension">
<MCUXROMLists/>
<BREAKPOINTSMGRMEMBER>
<CMCUBreakpointsManager Class="CMCUBreakpointsManager">
<Breakpoints/>
</CMCUBreakpointsManager>
</BREAKPOINTSMGRMEMBER>
</Extension>
</Extensions>
<TreeInstDataMap/>
<TTFont/>
</Project>
</MSMElectronicsWorkbench>
`; };
X.file = (parts, title) => X.pack(new TextEncoder().encode(X.text(parts, title)));
})(typeof module === "object" ? module.exports : window.Multisim = {}, typeof module === "object" ? require("./circuit.js") : window.circuits);
