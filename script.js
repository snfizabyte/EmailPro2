// -------------------------------
// Tilt-to-Answer Classroom Game
// -------------------------------
// Beginner-friendly code with clear comments.
// Uses MediaPipe Face Landmarker to detect head tilt.

const questions = [
  {
    prompt: "Which animal is a mammal? 🐘",
    optionA: "Elephant",
    optionB: "Frog",
    correctAnswer: "LEFT",
    explanation: "Elephants are mammals because they have hair and drink milk as babies.",
  },
  {
    prompt: "Pick the word that means the same as HAPPY 😊",
    optionA: "Joyful",
    optionB: "Sleepy",
    correctAnswer: "LEFT",
    explanation: "Joyful means happy and cheerful.",
  },
  {
    prompt: "True or False: The Sun is a star ☀️",
    optionA: "True",
    optionB: "False",
    correctAnswer: "LEFT",
    explanation: "The Sun is the closest star to Earth.",
  },
];

const webcam = document.getElementById("webcam");
const startButton = document.getElementById("startButton");
const cameraStatus = document.getElementById("cameraStatus");
const gamePanel = document.getElementById("gamePanel");
const promptText = document.getElementById("prompt");
const optionAText = document.getElementById("optionAText");
const optionBText = document.getElementById("optionBText");
const feedbackText = document.getElementById("feedbackText");
const explanationText = document.getElementById("explanationText");
const tiltStatus = document.getElementById("tiltStatus");
const questionCount = document.getElementById("questionCount");
const optionLeft = document.getElementById("optionLeft");
const optionRight = document.getElementById("optionRight");

let currentIndex = 0;
let waitingForAnswer = true;
let tiltHistory = [];
const tiltHistoryLimit = 6;
const tiltThreshold = 0.16; // Radians (~9 degrees). Increase to make it less sensitive.

let faceLandmarker;
let running = false;
let lastAnswerTime = 0;
const answerCooldownMs = 1200;

function loadQuestion() {
  const current = questions[currentIndex];
  promptText.textContent = current.prompt;
  optionAText.textContent = current.optionA;
  optionBText.textContent = current.optionB;
  feedbackText.textContent = "";
  explanationText.textContent = "";
  questionCount.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
  waitingForAnswer = true;
}

function setOptionHighlight(direction) {
  optionLeft.classList.remove("option--active-left");
  optionRight.classList.remove("option--active-right");

  if (direction === "LEFT") {
    optionLeft.classList.add("option--active-left");
  } else if (direction === "RIGHT") {
    optionRight.classList.add("option--active-right");
  }
}

function showFeedback(isCorrect, explanation) {
  if (isCorrect) {
    feedbackText.textContent = "✅ Correct!";
  } else {
    feedbackText.textContent = "❌ Try again!";
  }
  explanationText.textContent = explanation;
}

function handleAnswer(direction) {
  if (!waitingForAnswer) {
    return;
  }

  const now = Date.now();
  if (now - lastAnswerTime < answerCooldownMs) {
    return;
  }

  const current = questions[currentIndex];
  const isCorrect = direction === current.correctAnswer;
  showFeedback(isCorrect, current.explanation);
  lastAnswerTime = now;

  if (isCorrect) {
    waitingForAnswer = false;
    setTimeout(() => {
      currentIndex = (currentIndex + 1) % questions.length;
      loadQuestion();
    }, 1500);
  }
}

function addTiltSample(direction) {
  tiltHistory.push(direction);
  if (tiltHistory.length > tiltHistoryLimit) {
    tiltHistory.shift();
  }

  const leftCount = tiltHistory.filter((item) => item === "LEFT").length;
  const rightCount = tiltHistory.filter((item) => item === "RIGHT").length;

  if (leftCount >= 4) {
    return "LEFT";
  }
  if (rightCount >= 4) {
    return "RIGHT";
  }
  return "CENTER";
}

function updateTiltStatus(direction) {
  if (direction === "LEFT") {
    tiltStatus.textContent = "Tilt: LEFT";
  } else if (direction === "RIGHT") {
    tiltStatus.textContent = "Tilt: RIGHT";
  } else {
    tiltStatus.textContent = "Tilt: CENTER";
  }
}

async function createFaceLandmarker() {
  const vision = await window.tasksVision.FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm"
  );

  return await window.tasksVision.FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    },
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
    numFaces: 1,
    runningMode: "VIDEO",
  });
}

function getHeadTiltDirection(landmarks) {
  // Landmarks are points on the face. We use the outer corners of the eyes.
  // Indexes: 33 (left eye outer), 263 (right eye outer).
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];

  const deltaX = rightEye.x - leftEye.x;
  const deltaY = rightEye.y - leftEye.y;
  const angle = Math.atan2(deltaY, deltaX);

  if (angle < -tiltThreshold) {
    return "LEFT";
  }
  if (angle > tiltThreshold) {
    return "RIGHT";
  }
  return "CENTER";
}

async function detectLoop() {
  if (!running || !faceLandmarker) {
    return;
  }

  const now = performance.now();
  const result = faceLandmarker.detectForVideo(webcam, now);

  if (result.faceLandmarks && result.faceLandmarks.length > 0) {
    const direction = getHeadTiltDirection(result.faceLandmarks[0]);
    const stableDirection = addTiltSample(direction);
    updateTiltStatus(stableDirection);
    setOptionHighlight(stableDirection);

    if (stableDirection === "LEFT" || stableDirection === "RIGHT") {
      handleAnswer(stableDirection);
    }
  } else {
    updateTiltStatus("CENTER");
    setOptionHighlight("CENTER");
    tiltHistory = [];
  }

  requestAnimationFrame(detectLoop);
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false,
    });

    webcam.srcObject = stream;
    cameraStatus.textContent = "Camera on";
    gamePanel.classList.remove("is-hidden");

    if (!faceLandmarker) {
      faceLandmarker = await createFaceLandmarker();
    }

    if (!running) {
      running = true;
      loadQuestion();
      detectLoop();
    }
  } catch (error) {
    cameraStatus.textContent = "Camera blocked";
    feedbackText.textContent = "Please allow camera access to play.";
    console.error(error);
  }
}

startButton.addEventListener("click", startCamera);

// Helpful message for older browsers.
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
  startButton.disabled = true;
  cameraStatus.textContent = "Camera not supported";
}
