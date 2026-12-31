"""python tests/server_test.py   the server, with a pretend folder"""
import json, os, subprocess, sys, tempfile, time, urllib.request, urllib.error, threading
from pathlib import Path
d = Path(tempfile.mkdtemp()); H = Path(__file__).parents[1]; P = 8823; I, A, B = "a" * 24, "1" * 24, "2" * 24
p = subprocess.Popen([sys.executable, str(H / "server" / "strike-server.py")], env={**os.environ, "STRIKE_PORT": str(P), "STRIKE_DATA": str(d), "STRIKE_APP": str(H)}); time.sleep(1.5)
def ask(path, body=None, host="127.0.0.1", raw=False):
    r = urllib.request.Request(f"http://127.0.0.1:{P}/{path}", data=body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode(), method="GET" if body is None else "PUT", headers={"Host": host})
    try: a = urllib.request.urlopen(r, timeout=9); c, b = a.status, a.read()
    except urllib.error.HTTPError as e: c, b = e.code, e.read()
    return c, b if raw else json.loads(b)
def pg(i, n=0): return {"id": i, "at": n, "els": [{"n": n}]}
def ok(name, x): print("ok  " if x else "WRONG", name); bad.append(name) if not x else None
bad = []
try:
    ok("the app and its parts", all(ask(f, raw=True)[0] == 200 for f in ("", "app.js", "core.js", "sw.js", "manifest.webmanifest", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/wasm/jbig2.wasm")))
    ok("nothing else", all(ask(f)[0] == 404 for f in ("server/strike-server.py", "../x", "old/index-v2.html", "api/book?id=../../x", "%2e%2e/x"))); ok("strange host", ask("api/list", host="evil.com")[0] == 403)
    ok("new", ask("api/book?id=" + I, {"base": 0, "name": "N", "order": [A, B], "pages": [pg(A, 1), pg(B, 1)]}) == (200, {"rev": 1}))
    ok("only the changed page", ask("api/book?id=" + I, {"base": 1, "name": "N", "order": [A, B], "pages": [pg(B, 2)]}) == (200, {"rev": 2}) and [x["at"] for x in ask("api/book?id=" + I)[1]["pages"]] == [1, 2])
    c, b = ask("api/book?id=" + I, {"base": 1, "name": "old", "order": [A], "pages": []}); ok("too late: gets the newer one, nothing is overwritten", c == 409 and b["rev"] == 2 and len(ask("api/book?id=" + I)[1]["pages"]) == 2)
    ok("unknown page", ask("api/book?id=" + I, {"base": 2, "order": ["x"], "pages": []})[0] == 422); ok("rubbish", all(ask("api/book?id=" + I, x)[0] == 400 for x in (b"{", {"base": 2}, [1], {"base": 2, "order": [], "pages": []}, {"base": 2, "order": [{}], "pages": []}, {"base": 2, "order": [[A]], "pages": []}))); ok("not here", ask("api/book?id=" + "b" * 24, {"base": 5, "order": [A], "pages": [pg(A)]})[0] == 410)
    ok("list and rev", ask("api/list")[1][0]["pages"] == 2 and ask("api/rev?id=" + I)[1] == {"rev": 2}); ok("the old state is kept", len(list((d / "versions" / I).glob("*.json"))) == 1); o = ask("api/old?id=" + I)[1]; ok("older states can be read", len(o) == 1 and ask("api/old?id=" + I + "&v=" + o[0]["v"])[1]["rev"] == 1 and ask("api/old?id=" + I + "&v=../../x")[0] == 404)
    ok("picture", ask("api/pic?id=" + A, b"\xff\xd8\xff123")[0] == 200 and ask("api/pic?id=" + A, raw=True)[1] == b"\xff\xd8\xff123" and ask("api/pic?id=" + B, b"<script>")[0] == 400); ask("api/pic?id=" + A, b"\xff\xd8\xffzzz"); ok("a picture never changes", ask("api/pic?id=" + A, raw=True)[1].endswith(b"123"))
    R = []; T = [threading.Thread(target=lambda k=k: R.append(ask("api/book?id=" + I, {"base": 2, "name": "N", "order": [A, B], "pages": [pg(A, 10 + k)]})[0])) for k in range(8)]; [t.start() for t in T]; [t.join() for t in T]; ok("eight at once: one wins", sorted(R) == [200] + [409] * 7)
    J, Q = "b" * 24, "3" * 24; ask("api/pic?id=" + Q, b"\x89PNGxyz"); bk = lambda base, **k: ask("api/book?id=" + J, {"base": base, "name": "Math \u203a Week 1/2?", "order": [A], "pages": [{"id": A, "els": [{"t": "img", "pic": Q}]}], **k}); T1 = lambda: sorted((d / "Trash").glob("*.json")) if (d / "Trash").exists() else []
    bk(0); ok("a normal note isn't in the Trash folder", not T1()); bk(1, hidden=True); f = T1(); ok("into the trash: one plain file with a plain name", [x.name for x in f] == [f"Math - Week 1-2- ({J[:6]}).json"]); z = json.loads(f[0].read_text()); ok("it's a backup the app can open, with its picture", z["strikeNotes"] == 3 and z["books"][0]["id"] == J and z["pics"][Q].startswith("data:image/png;base64,iVBOR"[:23]))
    bk(2, hidden=True, name="Other"); ok("a new name: still one file", [x.name for x in T1()] == [f"Other ({J[:6]}).json"]); bk(3); ok("brought back: the file goes", not T1()); bk(4, hidden=True); bk(5, hidden=True, name="(deleted for good)"); ok("deleted for good: the file goes", not T1())
    ok("the reader's parts", all(ask("lib/read/" + f, raw=True)[0] == 200 for f in ("reader.js", "ort.wasm.min.js", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "encoder.onnx", "decoder.onnx")))
    (d / "books" / f"{'c' * 24}.json").write_text("{half a file"); ok("a damaged notebook: a clear answer, and it's never written over", ask("api/book?id=" + "c" * 24, {"base": 0, "order": [A], "pages": [pg(A)]})[0] == 500 and (d / "books" / f"{'c' * 24}.json").read_text() == "{half a file" and ask("api/rev?id=" + "c" * 24)[1] == {"rev": 0} and ask("api/list")[0] == 200)
    ok("rev follows every save", ask("api/rev?id=" + I)[1] == {"rev": 3} and ask("api/rev?id=" + "d" * 24)[1] == {"rev": 0})
finally: p.kill()
print("all right" if not bad else f"{len(bad)} WRONG"); sys.exit(bool(bad))
