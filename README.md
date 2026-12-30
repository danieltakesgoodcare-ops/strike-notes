# Strike Notes

A free, open-source notebook for engineering students who write by hand. Cross out a mistake instead of erasing it, solve the math you wrote, and run the circuit you drew.

**New in 3.13: quiz yourself on your own notes.** Circle an answer, tap **Cover to quiz**, and it's hidden. **Quiz me** in the menu goes through them. What you know comes back after 1, 3, 7, 14, 30 and 60 days, what you missed comes back right away. Testing yourself and spreading it out were the two study methods rated most useful in [a well-known review of the research](https://doi.org/10.1177/1529100612453266).

![An RC circuits note with four covered answers](docs/quiz.png)

**New in 3.12:** open documents and answers straight from [DAJ](https://github.com/danieltakesgoodcare-ops/daj), the free study app, and make any PDF smaller, on your own device. Thank you to [OpenToolKit's CompressPDF](https://github.com/OpenToolKit/CompressPDF) for the idea.

**New in 3.10:** a circuit you drew opens in Multisim as a real drawing, with parts, values and wires. Messy drawings are read much better too. [See it in 45 seconds](https://danieltakesgoodcare-ops.github.io/strike-notes/about.html#multisim), or [everything in one video](https://danieltakesgoodcare-ops.github.io/strike-notes/about.html#new).

**[Open Strike Notes](https://danieltakesgoodcare-ops.github.io/strike-notes/)** · **[Watch what it can do](https://danieltakesgoodcare-ops.github.io/strike-notes/about.html)** · **[Join the Discord](https://discord.gg/mY5XbGdw8F)**

[![Watch Strike Notes](docs/strike-notes.jpg)](https://danieltakesgoodcare-ops.github.io/strike-notes/about.html)

Nothing to install, no account, no ads. It runs in your browser, and after the first visit it also opens without internet. This is an early version. It gets used on a Samsung tablet with an S Pen; other devices are less tested, so [tell me what breaks](https://github.com/danieltakesgoodcare-ops/strike-notes/issues), or ask on [Discord](https://discord.gg/mY5XbGdw8F).

## Two ways to use it

**No home lab? Start here.** [Open the app](https://danieltakesgoodcare-ops.github.io/strike-notes/) and write. Your notes stay in the browser on your device: no account, nothing to install, and it works offline. [Put it on your device](#put-it-on-your-device).

**Got a home lab? Start here.** Run the small server on your NAS or an old computer, and your notes are on all your devices, with older versions of every note. [Your own server](#your-own-server-optional).

## What it does

- **Write** with pen pressure on an endless page or on single pages, on graph, lined or blank paper. Your palm doesn't draw.
- **Cross out like in a lab book.** Circle a mistake: it gets a red X and stays readable. If you like, the good work moves on to a clean page.
- **Solve.** Circle a handwritten problem and tap **Solve**: equations, derivatives, integrals, fractions. Or write `2 + 2 =` and the answer appears.
- **Run circuits.** Circle a circuit you drew and tap **Run circuit**. It opens beside your note, you type your real values, and it runs with voltages, currents and a graph. Add it to the note and both stand side by side in the PDF.
- **Circuits full screen.** Change values while it runs, or try a rule, like "Double every source". **Save** puts the colored circuit beside your drawing and on a page of its own. It also saves by itself every 10 minutes, if something changed.
- **Make a PDF smaller** (menu, three sizes): for upload limits and email. Each page becomes a picture, so its text can't be searched afterwards, and your own PDF stays as it is. Nothing is uploaded.
- **DAJ hands over documents:** press **Strike Notes** beside a file in DAJ, or **Export to Strike Notes** under an answer, and write on it here.
- **Export circuits.** To Multisim (a `.ms14` file with the circuit drawn in it, ready to simulate. Tested in Multisim 14.3; this is our own reading of the file format, not made or checked by NI), or to LTspice (a `.cir` netlist: File, Open), or to Simulink (a script that builds the circuit as a block diagram and runs it; it needs Simulink, not Simscape), or to Simscape (a script that builds the circuit from Simscape's own resistors, coils, diodes and sources, laid out like your drawing), or to MATLAB (a script that solves the circuit and plots it, no toolbox needed. It can't do transistors or op-amps yet).
- **Files.** Opens PDFs, photos (also from an iPhone), Notability notes and SPICE netlists. Saves PDFs (kept under 35 MB), PDFs you can edit again, pictures and circuit files.
- **Quiz.** Cover answers in your notes and test yourself. A tap shows one. PDFs always show your work without the covers.
- **Lab mode.** Numbered pages, date and sign-off lines, black pen, no erasing.
- **Nothing gets lost.** A trash, older versions of every note (with your own server), and undo that still works after you close a note.

Math, handwriting and circuits are worked out **on your device**. Nothing you write is sent anywhere, unless you set up your own server.

**Always check the answers.** The app shows how it read your handwriting ("I read it as ..."). Reading your writing can go wrong, and so can a drawn circuit. The simulator uses simplified parts, so it helps you learn and check homework. It doesn't replace measuring, and it's not for anything where a mistake could hurt someone.

## Put it on your device

Open [the app](https://danieltakesgoodcare-ops.github.io/strike-notes/), then:

- **Android, Windows, Linux, Chromebook (Chrome or Edge):** menu > **Install app** or **Add to Home screen**.
- **iPhone, iPad (Safari):** Share > **Add to Home Screen**. Do this before you write anything important: Safari deletes what a website saved after about a week without a visit, but not for apps on the Home Screen.
- **Mac:** Safari: File > **Add to Dock**. Chrome: the install button in the address bar.

Tested so far: Chrome and Edge on Windows, Firefox on Windows (mouse and touch), a Samsung tablet with an S Pen, and the screen sizes of iPhones, iPads and Android phones. **Not tested yet on a real iPhone, iPad, Mac or Linux computer.** If something is off there, please open an issue.

Your notes stay in that browser on that device. Clearing the browser's data deletes them, so use **Back up to a file** on the first page now and then.

## Your own server (optional)

With a small server at home, your notes are on all your devices. They save by themselves, or right away with **Save now**. Without internet they wait on the device. If two devices changed the same page, both versions are kept.

```
git clone https://github.com/danieltakesgoodcare-ops/strike-notes
cd strike-notes
python server/strike-server.py
```

Then open http://127.0.0.1:8820. It needs Python 3.10 or newer and nothing else. For Docker or a NAS, see [`server/compose.yaml`](server/compose.yaml).

**The server has no login.** Keep it on your home network or in a private network such as Tailscale. Never open it to the internet.

## Check the code

```
node tests/core_test.js
node tests/solve_test.js
node tests/circuit_test.js
python tests/server_test.py
node tests/app_test.mjs . sim        # the real app in a hidden browser; also: pages, canvas, files, quiz
```

There is no build step. The app is plain JavaScript: `core.js` (pages, joining two devices, PDF), `app.js` (the screen), `solve.js` (math), `circuit.js` and `sim.js` (circuits), `open.js` (other apps' files).

## Credits and license

The app's own code is under the [MIT license](LICENSE). It uses PDF.js, heic-to, Nerdamer, the CoMER handwriting model and ONNX Runtime, each under its own license: see [CREDITS.md](CREDITS.md).
