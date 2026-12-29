"use strict";
/* Makes a PDF smaller, on this device: each page is drawn as one picture and the pictures become a new PDF of the same page sizes.
   The idea is that of CompressPDF by OpenToolKit (https://github.com/OpenToolKit/CompressPDF, GPL-3.0). This is a new program, none of its code is in here. */
(function (root) {
  const LEVELS = [{ name: "Sharp (150 dpi)", dpi: 150, q: .72 }, { name: "Small, good for Halo and email (110 dpi)", dpi: 110, q: .58 }, { name: "As small as it gets (80 dpi)", dpi: 80, q: .42 }];
  const MOST = 16e6; // pixels in a page, so that a poster doesn't use up a phone's memory
  const size = (n) => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + " KB" : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " MB";
  const nameOf = (n) => String(n || "PDF").replace(/\.pdf$/i, "") + " (smaller).pdf";
  /* How large a page gets drawn: w and h in points */
  function scaleOf(w, h, dpi) { const k = dpi / 72; return w * h * k * k > MOST ? Math.sqrt(MOST / (w * h)) : k; }
  /* doc: opened by PDF.js. write: core.js's pdf(). Returns the bytes of the new PDF */
  async function shrink(doc, level, write, on = () => {}) {
    const c = document.createElement("canvas"), g = c.getContext("2d", { alpha: false }), L = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i), v1 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: scaleOf(v1.width, v1.height, level.dpi) });
      c.width = Math.max(1, Math.round(v.width)); c.height = Math.max(1, Math.round(v.height)); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      await p.render({ canvasContext: g, canvas: c, viewport: v }).promise; p.cleanup();
      const b = await new Promise((r) => c.toBlob(r, "image/jpeg", level.q)); if (!b) throw new Error("This page is too large for this device.");
      L.push({ w: c.width, h: c.height, box: [v1.width, v1.height], data: new Uint8Array(await b.arrayBuffer()) }); on(i, doc.numPages);
    }
    c.width = c.height = 0; return write(L);
  }
  const api = { LEVELS, size, nameOf, scaleOf, shrink };
  if (typeof module !== "undefined") module.exports = api; else root.Compress = api;
})(typeof window === "object" ? window : globalThis);
