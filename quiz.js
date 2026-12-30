"use strict"; /* Strike Notes: cover an answer in your notes and test yourself. Circle it, tap "Cover to quiz". A covered answer comes back after 1, 3, 7, 14, 30 and 60 days,
   sooner if you didn't know it. The cover is a shape on the page ({ shape: "tape", q, box, due }), so it syncs, moves and undoes like everything else. PDFs show the work without covers. */
const Quiz = (() => {
  const STEPS = [1, 3, 7, 14, 30, 60], open = new Set(); let bare = false, list = [], now = null, known = 0, total = 0, tap = null;
  const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
  /* the next state of a covered answer: known goes one step up, not known starts over and is due today */
  const next = (e, knew, day) => knew ? { box: Math.min((e.box || 0) + 1, STEPS.length), due: day + STEPS[Math.min(e.box || 0, STEPS.length - 1)] } : { box: 0, due: day };
  const tapes = (b) => b.pages.flatMap((p) => p.els.filter((e) => e.shape === "tape" && !e.struck).map((e) => ({ p: p.id, q: e.q, y: Math.min(e.y0, e.y1), x: Math.min(e.x0, e.x1), due: e.due || 0 })));
  const due = (b, day) => tapes(b).filter((t) => t.due <= day);
  const find = (t) => { const p = book.pages.find((p) => p.id === t.p), e = p && p.els.find((e) => e.q === t.q); return e ? { p, e } : null; };
  const badge = (e) => { const b = C.box(e), r = 13; return { x: b.x1, y: b.y0, r }; };
  function draw(c, e) { if (bare) return; const b = C.box(e), w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (open.has(e.q)) { const k = badge(e); c.strokeStyle = "#b7791f"; c.lineWidth = 2; c.setLineDash([7, 6]); c.strokeRect(b.x0, b.y0, w, h); c.setLineDash([]); c.fillStyle = "#f6c945"; c.beginPath(); c.arc(k.x, k.y, k.r, 0, 7); c.fill(); c.strokeStyle = "#3b2f0b"; c.beginPath(); c.moveTo(k.x - 5, k.y); c.lineTo(k.x + 5, k.y); c.stroke(); return; }
    c.fillStyle = "#f6c945"; c.fillRect(b.x0, b.y0, w, h); c.fillStyle = "#3b2f0b"; c.font = `600 ${Math.max(12, Math.min(34, h * .6))}px system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", b.x0 + w / 2, b.y0 + h / 2); c.textAlign = "start"; }
  /* the cover under a point that a tap changes: a closed one anywhere, an open one only at its button */
  const at = (x, y, z) => [...page().els].reverse().find((e) => { if (e.shape !== "tape" || e.struck) return false; if (open.has(e.q)) { const k = badge(e); return Math.hypot(x - k.x, y - k.y) < Math.max(k.r + 6, 22 / z); } return C.hit(e, x, y, 0); });
  const flip = (e) => { if (open.has(e.q)) open.delete(e.q); else open.add(e.q); render(); if (now && now.q === e.q) bar(); };
  function cover() { const L = sel.filter((e) => !e.struck && e.shape !== "tape"), b = C.boxOf(L); if (!b) return toast("Circle the answer first."); const e = { t: "shape", shape: "tape", x0: C.r1(b.x0 - 8), y0: C.r1(b.y0 - 8), x1: C.r1(b.x1 + 8), y1: C.r1(b.y1 + 8), color: "#f6c945", width: 1, q: C.rid(), box: 0, due: 0 };
    sel = []; edit((p) => p.els.push(e)); pick("pen"); toast("Covered. Tap it to see the answer."); }
  function bar() { const f = now && find(now); $("#quiz").hidden = !f; document.body.classList.toggle("quizzing", !!f); if (!f) return; const o = open.has(now.q); $("#q-n").textContent = `${total - list.length} of ${total}`; $("#q-show").hidden = o; $("#q-good").hidden = $("#q-again").hidden = !o; }
  function go() { now = list.shift() || null; while (now && !find(now)) now = list.shift() || null; if (!now) { bar(); render(); return toast(`Done. You knew ${known} of ${total}.`); }
    open.delete(now.q); if (curId !== now.p) show(now.p); const { e } = find(now), b = C.box(e); view.x = stage.clientWidth / 2 - (b.x0 + b.x1) / 2 * view.z; view.y = stage.clientHeight * .55 - (b.y0 + b.y1) / 2 * view.z; place(); render(); bar(); }
  function start() { closePanels(); const all = tapes(book); if (!all.length) return toast("Circle an answer with the lasso and tap Cover to quiz. Then this button tests you."); let L = due(book, today()); if (!L.length) { const n = Math.min(...all.map((t) => t.due)) - today(); toast(`Nothing is due for ${n} ${n === 1 ? "day" : "days"}. Here they all are, for practice.`); L = all; }
    const o = new Map(book.pages.map((p, i) => [p.id, i])); list = L.sort((a, b) => o.get(a.p) - o.get(b.p) || a.y - b.y || a.x - b.x); total = list.length; known = 0; if (tool === "lasso") pick("pen"); go(); }
  function answer(knew) { const f = find(now); if (f && !f.p.locked) { Object.assign(f.e, next(f.e, knew, today())); C.touch(f.p); changed(); } if (knew) known++; else if (!now.again) { list.push({ ...now, again: true }); total++; } open.delete(now.q); go(); }
  function end() { now = null; list = []; bar(); render(); }
  if (typeof document !== "undefined") {
    $("#l-quiz").onclick = cover; $("#m-quiz").onclick = start; $("#q-show").onclick = () => { const f = find(now); if (f) flip(f.e); }; $("#q-good").onclick = () => answer(true); $("#q-again").onclick = () => answer(false); $("#q-end").onclick = end;
    stage.addEventListener("pointerdown", (ev) => { tap = tap || !book || tool === "lasso" || tool === "erase" ? null : { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, id: ev.pointerId }; }, true);
    stage.addEventListener("pointerup", (ev) => { const a = tap; tap = null; if (!a || a.id !== ev.pointerId || ev.timeStamp - a.t > 600 || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 12 || !book) return; const p = spot(ev), e = at(p[0], p[1], view.z); if (e) flip(e); }, true);
    stage.addEventListener("pointercancel", () => { tap = null; }, true);
  }
  return { draw, at, next, due, tapes, start, cover, end, get on() { return !!now; }, plain(f) { bare = true; try { return f(); } finally { bare = false; } }, shut() { open.clear(); if (now) end(); } };
})();
if (typeof module !== "undefined") module.exports = Quiz;
