// Visual analysis for the interview room — real eye-contact tracking
// using MediaPipe FaceLandmarker (@mediapipe/tasks-vision, already a
// dependency; it was installed but never imported before this file).
//
// Everything here fails gracefully: if the WASM runtime or the model
// cannot be loaded (offline, CDN blocked), the loader throws and the
// caller must keep the interview running with eye contact at 0 and a
// small "unavailable" note. Nothing in here ever touches the network
// except the two CDN/model URLs below, and no video frame ever leaves
// the browser — detection runs locally on the camera video element.

// MediaPipe FaceLandmarker iris landmarks (468 points + 10 iris points):
//   left iris centre 468, left iris ring 469-472
//   right iris centre 473, right iris ring 474-477
// Eye corners: left eye 33 (outer) / 133 (inner), right eye 362 / 263.
// Eye verticals: left eye top 159 / bottom 145, right eye top 386 /
// bottom 374. Landmark coordinates are normalised (0-1) image coords.

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/" +
  "face_landmarker/float16/1/face_landmarker.task";

const LEFT_IRIS = [468, 469, 470, 471, 472];
const RIGHT_IRIS = [473, 474, 475, 476, 477];

let landmarkerPromise = null;

function averagePoint(landmarks, indices) {
  let x = 0;
  let y = 0;
  let count = 0;

  for (const index of indices) {
    const point = landmarks[index];
    if (!point) continue;
    x += point.x;
    y += point.y;
    count += 1;
  }

  if (!count) return null;
  return { x: x / count, y: y / count };
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

// Score one eye: 1 when the iris sits in the middle of the eye
// (looking straight at the camera), falling towards 0 as the gaze
// moves to a corner / up / down. Horizontal gaze matters most for
// "looking at the interviewer", vertical catches looking down.
function scoreEye(iris, outer, inner, top, bottom) {
  if (!iris || !outer || !inner || !top || !bottom) return null;

  const horizontalSpan = inner.x - outer.x;
  const verticalSpan = bottom.y - top.y;

  if (Math.abs(horizontalSpan) < 1e-6) return null;
  if (Math.abs(verticalSpan) < 1e-6) return null;

  const horizontalRatio = clamp01(
    (iris.x - outer.x) / horizontalSpan
  );
  const verticalRatio = clamp01(
    (iris.y - top.y) / verticalSpan
  );

  const horizontalScore =
    1 - Math.min(1, Math.abs(horizontalRatio - 0.5) / 0.45);
  const verticalScore =
    1 - Math.min(1, Math.abs(verticalRatio - 0.5) / 0.45);

  return 0.65 * horizontalScore + 0.35 * verticalScore;
}

// Pure function: landmarks (array of {x, y}) -> 0-100 eye-contact %,
// or null when no usable face/iris landmarks are present.
export function estimateEyeContact(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 478) {
    return null;
  }

  const leftIris = averagePoint(landmarks, LEFT_IRIS);
  const rightIris = averagePoint(landmarks, RIGHT_IRIS);

  const leftScore = scoreEye(
    leftIris,
    landmarks[33],
    landmarks[133],
    landmarks[159],
    landmarks[145]
  );

  const rightScore = scoreEye(
    rightIris,
    landmarks[362],
    landmarks[263],
    landmarks[386],
    landmarks[374]
  );

  const scores = [leftScore, rightScore].filter(
    (score) => typeof score === "number"
  );

  if (!scores.length) return null;

  const average =
    scores.reduce((total, score) => total + score, 0) /
    scores.length;

  return Math.round(Math.min(100, Math.max(0, average * 100)));
}

// Lazily loads (once) and returns a FaceLandmarker in VIDEO mode.
// Tries GPU first, falls back to CPU. Throws if the WASM runtime or
// the model cannot be fetched — the caller must catch that and
// degrade gracefully, never crash the interview.
export function loadFaceLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const { FilesetResolver, FaceLandmarker } = vision;

      const visionFiles = await FilesetResolver.forVisionTasks(
        WASM_URL
      );

      const options = {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      };

      try {
        return await FaceLandmarker.createFromOptions(
          visionFiles,
          options
        );
      } catch (gpuError) {
        // GPU delegate is not available on every machine/browser.
        // Retry on CPU before giving up.
        console.warn(
          "FaceLandmarker GPU delegate failed, retrying on CPU:",
          gpuError
        );
        return await FaceLandmarker.createFromOptions(
          visionFiles,
          {
            ...options,
            baseOptions: {
              ...options.baseOptions,
              delegate: "CPU",
            },
          }
        );
      }
    })().catch((error) => {
      // Do not cache a failed load forever: a later retry (for
      // example after the network comes back) should try again.
      landmarkerPromise = null;
      throw error;
    });
  }

  return landmarkerPromise;
}

// Runs one detection pass on the camera video element.
// Returns { eyeContact: 0-100, faceVisible: boolean }, or null when
// the video is not ready yet / detection itself throws (caller
// should just skip that tick, not treat it as fatal).
export function detectEyeContact(video, landmarker) {
  if (!video || !landmarker) return null;
  if (video.readyState < 2) return null;
  if (!video.videoWidth || !video.videoHeight) return null;

  try {
    const result = landmarker.detectForVideo(
      video,
      performance.now()
    );

    const faceLandmarks = result?.faceLandmarks?.[0];

    if (!faceLandmarks) {
      // No face in frame: not looking at the camera.
      return { eyeContact: 0, faceVisible: false };
    }

    const eyeContact = estimateEyeContact(faceLandmarks);

    if (eyeContact === null) {
      return { eyeContact: 0, faceVisible: true };
    }

    return { eyeContact, faceVisible: true };
  } catch (error) {
    console.warn("FaceLandmarker detection failed:", error);
    return null;
  }
}
