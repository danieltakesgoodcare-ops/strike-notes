"""Strike Notes server, version 3: gives out the app and keeps the notebooks on the NAS.

    python strike-server.py              here on the laptop: http://127.0.0.1:8820
On the home server: STRIKE_BIND=0.0.0.0, STRIKE_ALLOWED_HOST=notes.<tailnet>.ts.net, STRIKE_DATA=/data, STRIKE_APP=/srv/app (the app's files, on the share, so a new app needs no new install)

  GET  /api/list                 every notebook in short
  GET  /api/rev?id=              its number, goes up by one with every save
  GET  /api/book?id=             all of it
  PUT  /api/book?id=             the changed pages and the number they are based on. Somebody else was faster: 409 with the newer notebook, and the app joins both
  GET  /api/old?id=              its older states: [{v, at}]; with &v= one of them
  GET, PUT /api/pic?id=          a picture or the page of a PDF, saved once and never changed
  POST /api/math                 a picture of handwritten math -> {"math": "2x + 7 = 15"}. Read by the small AI at STRIKE_READER, nothing is kept
Before a save the old state goes to versions/<id>/, one per hour: every hour of the last two days, then one a day for 90 days.
"""
import base64, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
PORT, BIND = int(os.environ.get("STRIKE_PORT", "8820")), os.environ.get("STRIKE_BIND", "127.0.0.1")
APP = Path(os.environ.get("STRIKE_APP") or HERE.parent)
DATA = Path(os.environ.get("STRIKE_DATA") or Path.home() / "StrikeNotes")
BOOKS, PICS, OLD, TRASH = DATA / "books", DATA / "pics", DATA / "versions", DATA / "Trash"
HOSTS = {h for h in ("127.0.0.1", "localhost", os.environ.get("STRIKE_ALLOWED_HOST", "").strip().lower()) if h}
PLAIN, EXTRA = re.compile(r"(?:lib/)?[a-z][a-z0-9-]{0,30}\.(?:js|mjs|png|webmanifest)"), {"js": "text/javascript", "mjs": "text/javascript", "png": "image/png", "webmanifest": "application/manifest+json"}
FILES = {"": "text/html; charset=utf-8", "index.html": "text/html; charset=utf-8", "core.js": "text/javascript", "app.js": "text/javascript", "open.js": "text/javascript", "solve.js": "text/javascript", "lib/nerdamer.min.js": "text/javascript", "lib/heic-to.mjs": "text/javascript", "sw.js": "text/javascript", "manifest.webmanifest": "application/manifest+json",
         "icon-192.png": "image/png", "icon-512.png": "image/png", "lib/pdf.min.mjs": "text/javascript", "lib/pdf.worker.min.mjs": "text/javascript",
         "lib/wasm/jbig2.wasm": "application/wasm", "lib/wasm/openjpeg.wasm": "application/wasm", "lib/wasm/qcms_bg.wasm": "application/wasm",
         "lib/read/reader.js": "text/javascript", "lib/read/ort.wasm.min.js": "text/javascript", "lib/read/ort-wasm-simd-threaded.mjs": "text/javascript", "lib/read/ort-wasm-simd-threaded.wasm": "application/wasm",
         "lib/read/encoder.onnx": "application/octet-stream", "lib/read/decoder.onnx": "application/octet-stream", "lib/read/LICENSE-ink-on.txt": "text/plain", "lib/read/LICENSE-onnxruntime.txt": "text/plain"}
ID, MOST = re.compile(r"[0-9a-f]{24}"), 64 * 1024 * 1024
lock, heads = threading.Lock(), {}
READER, EYES = os.environ.get("STRIKE_READER", "").rstrip("/"), os.environ.get("STRIKE_EYES", "qwen3.5:4b")
eye, fetching = threading.Lock(), threading.Event()
READ = 'Read this handwritten math. Reply with JSON {"math": "..."}: exactly what is written, on one line, do not solve it. Use ^ for powers, ( )/( ) for fractions, sqrt( ), d/dx( ), int( ) dx, * for times.'

def ai(path, d, wait):
    with urllib.request.urlopen(urllib.request.Request(READER + path, json.dumps(d).encode(), {"Content-Type": "application/json"}), timeout=wait) as r: return json.loads(r.read())
def get_eyes():
    """Fetches the reading AI once, 3.4 GB. Goes on where it was after a break"""
    if fetching.is_set(): return
    fetching.set()
    def go():
        for _ in range(20):
            try:
                ai("/api/show", {"model": EYES}, 20); break
            except urllib.error.HTTPError:
                try: print("fetching the reader", flush=True); ai("/api/pull", {"model": EYES, "stream": False}, 7200); print("reader ready", flush=True)
                except Exception as e: print("reader:", e, flush=True); time.sleep(60)
            except Exception: time.sleep(10)
        fetching.clear()
    threading.Thread(target=go, daemon=True).start()
def read_math(raw):
    if not READER: return 503, {"say": "The reader isn't set up here."}
    if not eye.acquire(timeout=40): return 503, {"say": "The reader is busy. Try again in a moment."}
    try:
        r = ai("/api/chat", {"model": EYES, "stream": False, "think": False, "keep_alive": "10m", "format": {"type": "object", "properties": {"math": {"type": "string"}}, "required": ["math"]},
                             "options": {"temperature": 0, "num_ctx": 2048, "num_predict": 160, "num_thread": 4}, "messages": [{"role": "user", "content": READ, "images": [base64.b64encode(raw).decode()]}]}, 90)
        m = str(json.loads(r["message"]["content"])["math"]).strip()[:300]; return (200, {"math": m}) if m else (422, {"say": "I couldn't read that."})
    except urllib.error.HTTPError as e:
        if e.code == 404: get_eyes(); return 503, {"say": "The reader is still being downloaded to the server. Try again in a few minutes."}
        return 503, {"say": "The reader had a problem."}
    except (ValueError, KeyError): return 422, {"say": "I couldn't read that."}
    except OSError: return 503, {"say": "The reader on the server didn't answer."}
    finally: eye.release()

def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True); tmp = path.with_name(f"{path.name}.{threading.get_ident()}.tmp")   # its own name, so two saves at once never share one
    with open(tmp, "wb") as f: f.write(data); f.flush(); os.fsync(f.fileno())
    for n in range(6):
        try: tmp.replace(path); return
        except PermissionError:   # Windows: the virus scanner is looking at it for a moment
            if n == 5: tmp.unlink(missing_ok=True); raise
            time.sleep(.1 * (n + 1))
def read(i):
    try: return json.loads((BOOKS / f"{i}.json").read_text("utf-8"))
    except FileNotFoundError: return None
def head(d): return {"id": d["id"], "name": d["name"], "rev": d["rev"], "pages": len(d["pages"]), "hidden": bool(d.get("hidden")), "at": d.get("at", 0)}
def rev(i):
    f = BOOKS / f"{i}.json"
    try:
        st = f.stat(); key = (st.st_mtime_ns, st.st_size)
        with lock:
            if heads.get(f.name, (None,))[0] != key: heads[f.name] = (key, head(json.loads(f.read_text("utf-8"))))
            return heads[f.name][1]["rev"]
    except (OSError, ValueError, KeyError): return 0
def books():
    out = []
    for f in BOOKS.glob("*.json") if BOOKS.exists() else []:
        try:
            st = f.stat(); key = (st.st_mtime_ns, st.st_size)
            with lock:
                if heads.get(f.name, (None,))[0] != key: heads[f.name] = (key, head(json.loads(f.read_text("utf-8"))))
                out.append(heads[f.name][1])
        except (OSError, ValueError, KeyError): continue
    return sorted(out, key=lambda d: -d["at"])

def too_old(files, now=None):
    now = now or time.time(); days, out = set(), []
    for f in sorted(files, reverse=True):
        try: age = now - time.mktime(time.strptime(f.stem, "%Y-%m-%d_%H"))
        except ValueError: continue
        if age < 49 * 3600: continue
        if age > 90 * 86400 or f.stem[:10] in days: out.append(f)
        else: days.add(f.stem[:10])
    return out
def trash(d):
    """The folder "Trash" beside the notes holds one plain file for everything in the app's trash, also deleted pages. "Bring a backup back" in the app opens it. Brought back or deleted for good: the file goes too."""
    gone = not d.get("hidden") or d["name"] == "(deleted for good)"
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "-", d["name"].replace(" \u203a ", " - ")).strip(" .")[:80] or "Note"
    here = None if gone else TRASH / f"{name} ({d['id'][:6]}).json"
    for f in TRASH.glob("*.json") if TRASH.exists() else []:
        if f.name.endswith(f"({d['id'][:6]}).json") and f != here: f.unlink()
    if gone: return
    pics = {}
    for x in {e.get("pic") for p in d["pages"] for e in [*p["els"], p.get("bg") or {}] if isinstance(e, dict)}:
        if isinstance(x, str) and re.fullmatch(r"[A-Za-z0-9_-]{8,64}", x) and (PICS / x).exists():
            b = (PICS / x).read_bytes(); pics[x] = f"data:image/{'png' if b[:4] == bytes([137, 80, 78, 71]) else 'jpeg'};base64," + base64.b64encode(b).decode()
    write(here, json.dumps({"strikeNotes": 3, "about": "Strike Notes, from the trash. Open it with Strike Notes: My notes > Bring a backup back.", "books": [{k: d[k] for k in ("id", "name", "lab", "hidden", "pages")}], "pics": pics}).encode())
def trash_all():
    for f in BOOKS.glob("*.json") if BOOKS.exists() else []:
        try: trash(json.loads(f.read_text("utf-8")))
        except (OSError, ValueError, KeyError) as e: print("trash:", type(e).__name__, flush=True)
def put_book(i, d):
    """-> (code, answer)"""
    order, pages, gone = d.get("order"), d.get("pages"), d.get("gone") or {}
    if not (isinstance(order, list) and isinstance(pages, list) and order and isinstance(gone, dict) and isinstance(d.get("base"), int) and all(isinstance(x, str) for x in order) and all(isinstance(p, dict) and isinstance(p.get("id"), str) and isinstance(p.get("els"), list) for p in pages)): return 400, {"error": "bad notebook"}
    with lock:
        old = read(i)
        if (old["rev"] if old else 0) != d["base"]: return (409, old) if old else (410, {"error": "not here"})
        have = {p["id"]: p for p in (old["pages"] if old else [])}; have.update({p["id"]: p for p in pages})
        if len(set(order)) != len(order) or any(p not in have for p in order): return 422, {"error": "pages missing"}
        if old:
            v = OLD / i / f"{time.strftime('%Y-%m-%d_%H')}.json"
            if not v.exists():
                write(v, json.dumps(old).encode())
                for x in too_old(v.parent.glob("*.json")): x.unlink()
        new = {"id": i, "name": str(d.get("name") or "Notebook")[:120], "lab": bool(d.get("lab")), "hidden": bool(d.get("hidden")), "rev": d["base"] + 1, "at": int(time.time() * 1000), "gone": gone, "pages": [have[p] for p in order]}
        write(BOOKS / f"{i}.json", json.dumps(new).encode())
        try:
            st = (BOOKS / f"{i}.json").stat()
            heads[f"{i}.json"] = ((st.st_mtime_ns, st.st_size), head(new))
        except OSError:
            heads.pop(f"{i}.json", None)
        try:
            if new["hidden"] or old and old.get("hidden"): trash(new)
        except OSError as e: print("trash:", e, flush=True)   # the note itself is safe already
        return 200, {"rev": new["rev"]}

class Handler(BaseHTTPRequestHandler):
    protocol_version, timeout = "HTTP/1.1", 65   # a device that goes silent doesn't hold a line open for ever
    def send(self, code, body, kind="application/json", keep=False):
        body = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        for k, v in (("Content-Type", kind), ("Content-Length", str(len(body))), ("Cache-Control", "private, max-age=31536000, immutable" if keep else "no-cache"), ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                     ("Content-Security-Policy", "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)
    def ask(self):
        u = urllib.parse.urlsplit(self.path); i = dict(urllib.parse.parse_qsl(u.query)).get("id", ""); return u.path.lstrip("/"), i if ID.fullmatch(i) else None
    def fine(self): return (self.headers.get("Host") or "").split(":")[0].lower() in HOSTS
    def origin_ok(self):
        origin = (self.headers.get("Origin") or "").strip()
        return not origin or urllib.parse.urlsplit(origin).netloc.lower() == (self.headers.get("Host") or "").lower()
    def do_GET(self):
        path, i = self.ask()
        if not self.fine(): return self.send(403, {"error": "bad host"})
        kind = FILES.get(path) or (EXTRA.get(path.rsplit(".", 1)[-1]) if PLAIN.fullmatch(path) else None)   # a new file of the app needs no new server
        if kind:
            try: return self.send(200, (APP / (path or "index.html")).read_bytes(), kind)
            except OSError: return self.send(404, {"error": "not there"})
        if path == "api/health": return self.send(200, {"ok": True, "version": 6, "reader": bool(READER)})
        if path == "api/list": return self.send(200, books())
        if i and path == "api/rev":
            return self.send(200, {"rev": rev(i)})   # asked every few seconds, so it looks at this one notebook only
        if i and path == "api/book":
            try: return self.send(200, (BOOKS / f"{i}.json").read_bytes())
            except OSError: return self.send(404, {"error": "not there"})
        if i and path == "api/old":
            w = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query)).get("v", "")
            if w: 
                try: return self.send(200, (OLD / i / f"{w}.json").read_bytes()) if re.fullmatch(r"\d{4}-\d\d-\d\d_\d\d", w) else self.send(404, {"error": "not there"})
                except OSError: return self.send(404, {"error": "not there"})
            L = []
            for f in sorted((OLD / i).glob("*.json"), reverse=True)[:150] if (OLD / i).exists() else []:
                try: L.append({"v": f.stem, "at": max([p.get("at", 0) for p in json.loads(f.read_text("utf-8"))["pages"]] or [0])})
                except (OSError, ValueError, KeyError): continue
            return self.send(200, L)
        if i and path == "api/pic":
            try: b = (PICS / i).read_bytes()
            except OSError: return self.send(404, {"error": "not there"})
            return self.send(200, b, "image/png" if b[:4] == b"\x89PNG" else "image/jpeg", True)
        self.send(404, {"error": "not there"})
    def do_POST(self):
        self.close_connection = True; path, _ = self.ask()
        try: n = int(self.headers.get("Content-Length") or 0)
        except ValueError: n = 0
        if not self.fine() or not self.origin_ok() or path != "api/math" or self.headers.get("Content-Type") != "image/png": return self.send(403, {"error": "no"})
        if not 0 < n <= 4 * 1024 * 1024: return self.send(413, {"say": "That piece is too big. Circle one problem."})
        raw = self.rfile.read(n)
        if len(raw) != n: return
        if raw[:4] != b"\x89PNG": return self.send(400, {"error": "only pictures"})
        self.send(*read_math(raw))
    def do_PUT(self):
        self.close_connection = True; path, i = self.ask()
        try: n = int(self.headers.get("Content-Length") or 0)
        except ValueError: n = 0
        if not self.fine() or not self.origin_ok() or not i or path not in ("api/book", "api/pic"): return self.send(403, {"error": "no"})
        if not 0 < n <= MOST: return self.send(413, {"error": "too big"})
        raw = self.rfile.read(n)
        if len(raw) != n: return
        if path == "api/pic":
            if not (raw[:4] == b"\x89PNG" or raw[:3] == b"\xff\xd8\xff"): return self.send(400, {"error": "only pictures"})
            if not (PICS / i).exists(): write(PICS / i, raw)
            return self.send(200, {"ok": True})
        try: d = json.loads(raw); assert isinstance(d, dict)
        except Exception: return self.send(400, {"error": "bad notebook"})
        try: self.send(*put_book(i, d))
        except OSError as e: print("save:", e, flush=True); self.send(507, {"error": "the drive didn't take it"})
        except (ValueError, KeyError, TypeError) as e: print("save:", type(e).__name__, i, flush=True); self.send(500, {"error": "the notebook on the server is damaged"})   # never written over: versions/ has its older states
    def log_message(self, *a): pass

if __name__ == "__main__":
    DATA.mkdir(parents=True, exist_ok=True); READER and get_eyes(); trash_all(); print(f"Strike Notes 3 on http://{BIND}:{PORT}, notebooks in {DATA}, app from {APP}", flush=True); ThreadingHTTPServer((BIND, PORT), Handler).serve_forever()
