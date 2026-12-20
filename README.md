# GestureTalk AI

Real-time hand gesture communication in the browser.

## Features
- Webcam hand tracking (MediaPipe HandLandmarker, 21 points)
- 12 built-in gestures, each with editable words
- Custom gesture training (40 samples, k-nearest-neighbours)
- Gesture-to-text with hold-to-confirm, undo and copy
- Text-to-speech with voice and speed options
- Export and import of trained gestures

## Run it
Needs Python 3, Chrome or Edge, a webcam, and internet (the tracking library and model download from the web).

- Windows: double-click `start.bat`
- Mac or Linux: `python3 serve.py`

Then click **Start camera** and allow access. Video is processed on your device and is not uploaded.

Opening `index.html` directly will not work: browsers need `localhost` for modules and camera.

## How it works
1. `js/tracker.js` reads webcam frames and returns 21 hand landmarks.
2. `js/classifier.js` checks trained gestures first (nearest neighbours on landmarks
   normalised for position, size and left/right hand), then finger-geometry rules.
3. A gesture held steady (default 0.9 s) adds its words. Change shape to add the next.
4. The browser's speech engine reads the text.

## Tests
`npm test` (Node 18+). Tests use synthetic hands, not camera footage.

## Limits
One hand, static shapes (no motion signs). This is not a sign language translator.

## Rebuilding the bundle
`index.html` loads `js/app.bundle.js` (a single file, so it also works when double-clicked).
After editing files in `js/`, run: `npx esbuild js/app.js --bundle --format=iife --outfile=js/app.bundle.js`
