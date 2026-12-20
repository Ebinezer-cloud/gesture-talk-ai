# 🤟 GestureTalk AI – Real-Time Hand Gesture Communication

**Your Hand. Your Words. Your Voice.**

GestureTalk AI is a browser-based hand gesture communication application that converts recognized hand gestures into text and spoken words using real-time webcam tracking.

Powered by MediaPipe Hand Landmarker and a custom JavaScript gesture classification engine, it helps users communicate through predefined and personalized hand gestures.

Users can create custom gestures, assign phrases, convert recognized gestures into sentences, and use built-in text-to-speech functionality.

---

## 🚀 Key Features

### ✋ Real-Time Hand Tracking
- Live webcam hand detection.
- MediaPipe Hand Landmarker integration.
- 21 hand landmark tracking.
- Real-time hand skeleton visualization.
- Individual finger movement detection.
- GPU acceleration with CPU fallback.
- Live gesture recognition feedback.

### 🤟 Built-in Gesture Recognition
- 12 predefined hand gestures.
- Open Palm – Hello.
- Closed Fist – Stop.
- Thumbs Up – Yes.
- Thumbs Down – No.
- Index Point – I need help.
- Victory Sign – Peace.
- Three Fingers – Please.
- Four Fingers – Thank you.
- OK Sign – I am okay.
- Love Sign – I love you.
- Call Gesture – Call me.
- Little Finger – Water.

### 🧠 Custom Gesture Training
- Create personalized hand gestures.
- Record 40 samples for each custom gesture.
- Assign custom names and phrases.
- Train gestures directly through your webcam.
- K-Nearest Neighbors classification.
- Custom gestures take priority over built-in gestures.
- Adjust recognition sensitivity.
- Manage and disable individual gestures.

### 💬 Gesture-to-Text Communication
- Convert recognized gestures into text.
- Automatically build sentences.
- Hold-to-confirm gesture recognition.
- Adjustable gesture confirmation time.
- Undo the last added phrase.
- Clear sentences.
- Copy generated text.

### 🔊 Text-to-Speech
- Convert generated sentences into spoken audio.
- Automatic speech after gesture recognition.
- Select available system voices.
- Adjustable speech speed.
- Manually speak generated sentences.
- Browser-native speech synthesis.

### 💾 Gesture Library Management
- View all predefined gestures.
- View custom-trained gestures.
- Edit gesture phrases.
- Enable or disable gestures.
- Export trained gestures as JSON.
- Import previously exported gestures.
- Save custom gestures and settings in browser LocalStorage.

### 🎨 User Interface
- Modern responsive interface.
- Live camera preview.
- Visual finger indicators.
- Gesture recognition status.
- Gesture illustration cards.
- Interactive training interface.
- Separate Communicate, Train Gestures and Gesture Library sections.

---

## 🧠 How It Works

GestureTalk AI uses a combination of hand landmark detection, geometric gesture recognition, and machine learning-based custom gesture classification.

### 1. Hand Detection – MediaPipe

- Captures webcam frames.
- Detects one hand at a time.
- Extracts 21 hand landmarks.
- Provides normalized hand coordinates.
- Tracks hand position in real time.

### 2. Built-in Gesture Classification

- Uses finger angles and distances.
- Identifies extended and folded fingers.
- Detects predefined hand shapes.
- Recognizes gestures using geometric rules.

### 3. Custom Gesture Classification

- Records 40 samples per custom gesture.
- Normalizes hand landmarks.
- Uses K-Nearest Neighbors (KNN).
- Compares incoming gestures against trained samples.
- Calculates a confidence estimate.
- Supports left and right hand normalization.

### 4. Gesture-to-Speech Conversion

- Waits until a gesture remains stable.
- Converts recognized gestures into assigned phrases.
- Adds phrases to the sentence builder.
- Uses browser speech synthesis to speak the sentence.

---

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend | HTML5 |
| Styling | CSS3 |
| Programming | JavaScript ES Modules |
| Hand Tracking | MediaPipe Tasks Vision |
| Gesture Detection | Hand Landmarker |
| Classification | Geometric Rules, KNN |
| Visualization | HTML5 Canvas |
| Camera Access | WebRTC getUserMedia |
| Text-to-Speech | Web Speech API |
| Local Storage | Browser LocalStorage |
| Backend Server | Python HTTP Server |
| Testing | Node.js Test Runner |

---

## 📂 Project Structure

```text
gesturetalk-ai/
│
├── css/
│   └── styles.css
│
├── js/
│   ├── app.js
│   ├── app.bundle.js
│   ├── classifier.js
│   ├── draw.js
│   ├── poses.js
│   ├── speech.js
│   ├── store.js
│   └── tracker.js
│
├── tests/
│   └── classifier.test.mjs
│
├── index.html
├── package.json
├── serve.py
├── start.bat
└── README.md
```

### Important Files

| File | Responsibility |
|---|---|
| `app.js` | Main application and communication workflow |
| `classifier.js` | Built-in and custom gesture classification |
| `tracker.js` | Webcam integration and MediaPipe hand tracking |
| `draw.js` | Hand skeleton and gesture visualization |
| `poses.js` | Synthetic hand poses for built-in gestures |
| `speech.js` | Text-to-speech functionality |
| `store.js` | Gesture persistence and import validation |
| `app.bundle.js` | Bundled application JavaScript |
| `styles.css` | Application interface styling |
| `serve.py` | Local HTTP server |
| `start.bat` | Windows application launcher |

---

## ⚙️ Installation & Setup

### Prerequisites

- Python 3.
- Node.js 18 or newer for running tests.
- Google Chrome or Microsoft Edge.
- Working webcam.
- Internet connection for MediaPipe library and model downloads.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/gesturetalk-ai.git
```

```bash
cd gesturetalk-ai
```

### 2. Start the Application

**Windows:**

Double-click:

```text
start.bat
```

**Alternative – Command Line:**

```bash
python serve.py
```

**Linux / macOS:**

```bash
python3 serve.py
```

### 3. Open the Application

```text
http://localhost:8000
```

### 4. Enable Camera Access

1. Open GestureTalk AI in Chrome or Edge.
2. Click **Start Camera**.
3. Allow webcam permissions.
4. Show your hand in front of the camera.
5. Hold a supported gesture steady.
6. Watch the recognized phrase appear in the sentence builder.
7. Enable automatic speech to hear the generated phrase.

**Important:** Do not open `index.html` directly. Use the local server because browser camera access and JavaScript modules require a supported origin.

---

## 🎯 How to Train Custom Gestures

1. Open the **Train Gestures** section.
2. Enter a gesture name.
3. Enter the phrase associated with the gesture.
4. Start the recording process.
5. Show the desired hand shape to the webcam.
6. Record the required 40 samples.
7. Save your custom gesture.
8. Test it in the Communicate section.

Your custom gestures are stored in browser LocalStorage.

---

## 🧪 Automated Testing

GestureTalk AI includes automated tests using the native Node.js test runner.

Run:

```bash
npm test
```

The test suite checks:

- Built-in gesture recognition.
- Gesture recognition across different positions and sizes.
- Mirrored hand recognition.
- Custom gesture classification.
- Custom gesture priority.
- Hold-to-confirm behavior.
- Gesture recognition flicker handling.
- Gesture reactivation after release.

**Current test result: 4 tests passed.**

Note: These tests use synthetic hand landmarks, not live webcam footage.

---

## 🔐 Privacy & Security

- Webcam video is processed directly in the browser.
- Camera frames are not uploaded to a backend.
- No external AI API key is required.
- Custom gestures are stored locally in the browser.
- Gesture exports are generated as JSON files.
- Camera access requires explicit browser permission.

---

## ⚠️ Limitations

- Supports one hand at a time.
- Recognizes static hand shapes rather than motion-based gestures.
- Built-in recognition is based on geometric rules.
- Custom gesture accuracy depends on training samples and camera conditions.
- MediaPipe model files require an internet connection on initial loading.
- Browser speech voices depend on the operating system and browser.
- This application is a gesture-based communication prototype, not a complete sign language translation system.

---

## 🔮 Future Enhancements

- Two-hand gesture recognition.
- Dynamic gesture recognition.
- Regional sign language support.
- AI-powered gesture learning.
- Multilingual speech output.
- Offline hand tracking model support.
- Mobile camera support.
- Gesture-to-text conversation history.
- Advanced gesture analytics.
- Personalized communication profiles.

---

## 📜 License

See the LICENSE file for licensing information.

---

## 👨‍💻 Author

**Ebinezer Jeba Samuel**

Aspiring Software Engineer | AI & ML Enthusiast | Full-Stack Developer

- GitHub: https://github.com/Ebinezer-cloud
- LinkedIn: https://www.linkedin.com/in/ebinezer-n-ab8b61392/
- LeetCode: https://leetcode.com/u/6UPtksX3aM/

---

<p align="center">
  <b>🤟 GestureTalk AI</b>
  <br/>
  Your Hand. Your Words. Your Voice.
  <br/>
  <i>Making communication more accessible through hand gesture technology.</i>
</p>
