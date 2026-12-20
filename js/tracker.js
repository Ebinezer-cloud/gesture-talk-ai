// Webcam + MediaPipe HandLandmarker. Video never leaves the browser.
const VERSION = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let landmarker, stream, raf = 0, session = 0;

async function loadModel() {
  if (landmarker) return landmarker;
  const { HandLandmarker, FilesetResolver } = await import(`${CDN}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const make = delegate => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.6, minTrackingConfidence: 0.5,
  });
  landmarker = await make('GPU').catch(() => make('CPU'));
  return landmarker;
}

export async function start(video, onFrame) {
  stop();
  const mine = session;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('insecure');
  const media = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' } });
  try {
    await loadModel();
  } catch (e) {
    media.getTracks().forEach(t => t.stop());
    throw new Error('model');
  }
  if (mine !== session) return media.getTracks().forEach(t => t.stop());
  stream = media;
  video.srcObject = media;
  await video.play();
  let last = -1;
  const loop = () => {
    if (video.currentTime !== last) {
      last = video.currentTime;
      const now = performance.now();
      const r = landmarker.detectForVideo(video, now);
      onFrame(r.landmarks[0] ? {
        image: r.landmarks[0],
        world: r.worldLandmarks[0],
        handedness: r.handedness[0][0].categoryName,
        score: r.handedness[0][0].score,
      } : null, now);
    }
    raf = requestAnimationFrame(loop);
  };
  loop();
}

export function stop() {
  session++;
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
}
