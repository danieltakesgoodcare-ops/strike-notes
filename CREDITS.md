# Credits

Strike Notes stands on other people's work. Thank you to all of them.

## Code and models that ship with the app

| What it does here | Project | License |
|---|---|---|
| Shows and reads PDFs | [PDF.js](https://github.com/mozilla/pdf.js) by Mozilla and contributors | Apache 2.0, `lib/pdfjs-LICENSE.txt` |
| Pictures inside PDFs | [OpenJPEG](https://github.com/uclouvain/openjpeg), [PDFium's JBIG2 decoder](https://pdfium.googlesource.com/pdfium/), [qcms](https://github.com/FirefoxGraphics/qcms) | see `lib/wasm/LICENSE_*` |
| Opens iPhone photos (HEIC) | [heic-to](https://github.com/hoppergee/heic-to), which contains [libheif](https://github.com/strukturag/libheif) | LGPL 3.0, `lib/heic-to-LICENSE.txt`. It is a separate, unchanged file (`lib/heic-to.mjs`), so you can swap in your own build |
| Algebra, derivatives and integrals | [Nerdamer](https://github.com/jiggzson/nerdamer) by Martin Donk | MIT, `lib/nerdamer-LICENSE.txt` |
| Reads handwritten math | the CoMER model as packed by [ink-on](https://www.npmjs.com/package/ink-on) | Apache 2.0, `lib/read/LICENSE-ink-on.txt` |
| Runs that model in the browser | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft | MIT, `lib/read/LICENSE-onnxruntime.txt` |

The handwriting model comes from the research paper *CoMER: Modeling Coverage for Transformer-based Handwritten Mathematical Expression Recognition* (Wenqi Zhao and Liangcai Gao, ECCV 2022). It was trained on the CROHME handwriting data. That data has its own terms, so check them before you use the model in something you sell.

## Ideas

- [CompressPDF](https://github.com/OpenToolKit/CompressPDF) by OpenToolKit, for making PDFs smaller in the browser with nothing uploaded. It is a great little tool: free, private and open source (GPL-3.0). Strike Notes' own `compress.js` follows the same steps, page to picture to new PDF, and was written new. If you only need to shrink scans, go and use theirs.
- [Squid](https://squidnotes.com) for how writing with a pen on an endless page should feel.
- [Samsung Notes](https://www.samsung.com/us/apps/samsung-notes/) for answers that appear while you write.
- [Image Occlusion Enhanced](https://github.com/glutanimate/image-occlusion-enhanced) for [Anki](https://apps.ankiweb.net), for studying with parts of a picture covered.
- [EveryCircuit](https://everycircuit.com) and [Falstad's circuit simulator](https://www.falstad.com/circuit/) for showing current as moving dots.

None of their code, pictures or names are part of this app, and none of them are connected to this project. The circuit simulator (`circuit.js`, `sim.js`) was written for Strike Notes. It uses modified nodal analysis, the textbook method that SPICE made famous. The Multisim export (`multisim.js`) writes the file format as we worked it out ourselves, with our own simple symbols. It contains nothing from NI's libraries. Multisim is a trademark of its owner, and this project isn't connected to them.

## Who made it

Idea, design decisions and testing: Daniel Johnson, an engineering student. The code was written with Claude, Anthropic's AI, in Claude Code.
