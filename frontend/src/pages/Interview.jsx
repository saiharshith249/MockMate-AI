import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { supabase } from "../lib/supabase";
import {
  loadFaceLandmarker,
  detectEyeContact,
} from "../services/visual";
import AppLayout from "../components/AppLayout";
import "./Interview.css";

function Interview() {
  const location = useLocation();
  const navigate = useNavigate();

  const interviewConfig = location.state || {
    domain: "JavaScript",
    difficulty: "Medium",
    questions: 10,
    duration: 5,
    format: "HR + Technical",
  };

  // =====================================================
  // STATE
  // =====================================================

  const [questions, setQuestions] = useState([]);

  const [questionNumber, setQuestionNumber] = useState(1);

  const [timeLeft, setTimeLeft] = useState(
    Number(interviewConfig.duration || 5) * 60
  );

  const [answer, setAnswer] = useState("");

  const [transcript, setTranscript] = useState("");

  const [isListening, setIsListening] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);

  // True while a Next-Question transition is in flight
  // (answer evaluation + adaptive next-question call).
  const [isAdvancing, setIsAdvancing] = useState(false);

  const [displayedQuestion, setDisplayedQuestion] = useState("");

  const [loadingQuestions, setLoadingQuestions] = useState(true);

  const [error, setError] = useState("");

  const [cameraError, setCameraError] = useState("");

  const [showTyping, setShowTyping] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);

  const [interviewAnswers, setInterviewAnswers] =
  useState([]);
  const [answerEvaluations, setAnswerEvaluations] =
  useState([]);

  const [currentEyeContact, setCurrentEyeContact] =
  useState(0);

  // "idle" | "loading" | "active" | "unavailable"
  const [eyeTrackingStatus, setEyeTrackingStatus] =
    useState("idle");

  // Latest detected face box (normalised 0-1 video coords, or
  // null when no face is in frame). Updated by the eye-tracking
  // interval (~2x/sec, well under the 8x/sec re-render budget)
  // and drawn as the tracking box on the user video.
  const [faceBox, setFaceBox] = useState(null);

  // Seconds spent answering the current question (ticks while
  // the mic is on; kept as the final duration after stopping).
  const [answerElapsed, setAnswerElapsed] =
    useState(0);

  // =====================================================
  // REFS
  // =====================================================

  const videoRef = useRef(null);
const cameraStreamRef = useRef(null);
const recognitionRef = useRef(null);
const answerEvaluationsRef = useRef([]);
const advancingRef = useRef(false);

  const fallbackTypingRef = useRef(null);

  const interviewEndedRef = useRef(false);

  const audioContextRef = useRef(null);

  const recognitionTextRef = useRef("");

  const userStoppedRecognitionRef = useRef(false);

  const micSoundReadyRef = useRef(false);

  const eyeLandmarkerRef = useRef(null);
  const faceVisibleRef = useRef(false);
  const answerStartRef = useRef(null);
  const questionNumberRef = useRef(1);


  // =====================================================
  // GENERATE QUESTIONS
  // =====================================================

  useEffect(() => {
    let mounted = true;

    const generateQuestions = async () => {
      try {
        setLoadingQuestions(true);
        setError("");

        const formData = new FormData();

        formData.append(
          "domain",
          interviewConfig.domain
        );

        formData.append(
          "difficulty",
          interviewConfig.difficulty
        );

        // Send the signed-in user id so question-set rotation is
        // strictly per-user (the backend cycles 3 sets per user).
        // Best effort: rotation still works without it, under a
        // shared key.
        try {
          const { data } = await supabase.auth.getUser();
          if (data?.user?.id) {
            formData.append("user_id", data.user.id);
          }
        } catch {
          // No session id — rotation falls back to the shared key.
        }

        const response = await api.post(
          "/api/interview/questions",
          formData
        );

        if (!mounted) return;

        if (
          response.data?.status === "success" &&
          Array.isArray(response.data.questions)
        ) {
          setQuestions(response.data.questions);
        } else {
          setError(
            "Unable to generate interview questions."
          );
        }
      } catch (err) {
        console.error(
          "Question generation error:",
          err
        );

        if (mounted) {
          setError(
            "Unable to connect to the interview server."
          );
        }
      } finally {
        if (mounted) {
          setLoadingQuestions(false);
        }
      }
    };

    generateQuestions();

    return () => {
      mounted = false;
    };
  }, [
    interviewConfig.domain,
    interviewConfig.difficulty,
  ]);

  // =====================================================
  // CAMERA
  // Handles reload + NotReadableError
  // =====================================================

  useEffect(() => {
    let mounted = true;

    let retryTimer = null;

    let initialTimer = null;

    let localStream = null;

    const stopStream = (stream) => {
      if (!stream) return;

      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Already stopped
        }
      });
    };

    const startCamera = async (attempt = 1) => {
      if (!mounted) return;

      try {
        setCameraError("");

        if (
          !navigator.mediaDevices ||
          !navigator.mediaDevices.getUserMedia
        ) {
          throw new Error(
            "Camera access is not supported by this browser."
          );
        }

        console.log(
          `Starting interview camera... Attempt ${attempt}`
        );

       const stream =
  await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: false,
  });

        if (!mounted) {
          stopStream(stream);
          return;
        }

        localStream = stream;

        cameraStreamRef.current = stream;

        setCameraActive(true);

        setCameraError("");

        if (videoRef.current) {
          videoRef.current.srcObject = stream;

          try {
            await videoRef.current.play();
          } catch (videoError) {
            console.log(
              "Video play waiting:",
              videoError
            );
          }
        }

        console.log(
          "Interview camera started successfully."
        );
      } catch (err) {
        console.error(
          `Camera attempt ${attempt} failed:`,
          err
        );

        if (!mounted) return;

        /*
         * Chrome/Windows can temporarily report
         * NotReadableError after a page reload.
         *
         * Retry several times before showing error.
         */

        if (
          (
            err?.name === "NotReadableError" ||
            err?.name === "AbortError"
          ) &&
          attempt < 6
        ) {
          const delay = attempt * 800;

          console.log(
            `Camera busy. Retrying in ${delay}ms...`
          );

          retryTimer = setTimeout(() => {
            startCamera(attempt + 1);
          }, delay);

          return;
        }

        setCameraActive(false);

        setCameraError(
          `Unable to open camera: ${
            err?.name || "CameraError"
          }`
        );
      }
    };

    /*
     * Small delay after page reload.
     * This gives Chrome time to release the
     * previous MediaStream.
     */

   initialTimer = setTimeout(() => {
  startCamera();
}, 2500);

    return () => {
      mounted = false;

      if (initialTimer) {
        clearTimeout(initialTimer);
      }

      if (retryTimer) {
        clearTimeout(retryTimer);
      }

      console.log(
        "Cleaning up interview camera..."
      );

      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {
          // Ignore
        }

        videoRef.current.srcObject = null;
      }

      const activeStream =
        cameraStreamRef.current ||
        localStream;

      if (activeStream) {
        stopStream(activeStream);
      }

      cameraStreamRef.current = null;

      localStream = null;

      setCameraActive(false);
    };
  }, []);

  // =====================================================
  // KEEP questionNumberRef IN SYNC
  // (mount-once effects such as speech recognition close over
  // stale state, so they read the current question via this ref)
  // =====================================================

  useEffect(() => {
    questionNumberRef.current = questionNumber;
  }, [questionNumber]);

  // =====================================================
  // EYE-CONTACT TRACKING (MediaPipe FaceLandmarker)
  // Runs on the camera video every ~500ms while the camera
  // is active. Smoothed with a rolling average so the %
  // does not jump frame to frame. If MediaPipe cannot load
  // (offline / CDN blocked) the interview keeps working
  // with eye contact at 0 and a small "unavailable" note.
  // =====================================================

  useEffect(() => {
    if (!cameraActive) return;

    let stopped = false;
    let intervalId = null;

    const run = async () => {
      try {
        setEyeTrackingStatus("loading");

        const landmarker =
          await loadFaceLandmarker();

        if (stopped) return;

        eyeLandmarkerRef.current = landmarker;

        setEyeTrackingStatus("active");

        const history = [];

        intervalId = setInterval(() => {
          const video = videoRef.current;

          if (!video) return;

          const result = detectEyeContact(
            video,
            landmarker
          );

          // null = video not ready / transient detection
          // failure: skip this tick, keep the last value.
          if (!result) return;

          faceVisibleRef.current =
            result.faceVisible;

          // Keep the tracking box in step with the face.
          // The user video is mirrored (scaleX(-1)), so the
          // overlay x is flipped when it is rendered.
          setFaceBox(
            result.faceVisible
              ? result.faceBox || null
              : null
          );

          history.push(result.eyeContact);

          if (history.length > 6) {
            history.shift();
          }

          const average = Math.round(
            history.reduce(
              (total, value) => total + value,
              0
            ) / history.length
          );

          setCurrentEyeContact(average);
        }, 500);
      } catch (error) {
        console.warn(
          "Eye-contact tracking unavailable:",
          error
        );

        if (!stopped) {
          setEyeTrackingStatus("unavailable");
        }
      }
    };

    run();

    return () => {
      stopped = true;

      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [cameraActive]);

  // =====================================================
  // ANSWER TIMER — ticks while the mic is on
  // =====================================================

  useEffect(() => {
    if (!isListening) return;

    const timer = setInterval(() => {
      if (answerStartRef.current) {
        setAnswerElapsed(
          Math.max(
            0,
            Math.round(
              (Date.now() -
                answerStartRef.current) /
                1000
            )
          )
        );
      }
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [isListening]);

  // =====================================================
  // MICROPHONE SOUND ENGINE
  // =====================================================

  const initializeAudio = async () => {
    try {
      const AudioContext =
        window.AudioContext ||
        window.webkitAudioContext;

      if (!AudioContext) {
        console.warn(
          "Web Audio API is not supported."
        );

        return null;
      }

      if (!audioContextRef.current) {
        audioContextRef.current =
          new AudioContext();
      }

      const audioContext =
        audioContextRef.current;

      if (
        audioContext.state === "suspended"
      ) {
        await audioContext.resume();
      }

      micSoundReadyRef.current = true;

      return audioContext;
    } catch (error) {
      console.error(
        "Audio initialization error:",
        error
      );

      return null;
    }
  };

  // =====================================================
  // PLAY MIC SOUND
  // =====================================================

  const playMicSound = async (type) => {
    try {
      const audioContext =
        await initializeAudio();

      if (!audioContext) return;

      const oscillator =
        audioContext.createOscillator();

      const gainNode =
        audioContext.createGain();

      oscillator.connect(gainNode);

      gainNode.connect(
        audioContext.destination
      );

      const now =
        audioContext.currentTime;

      if (type === "on") {
        /*
         * Rising sound
         */

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
          420,
          now
        );

        oscillator.frequency.exponentialRampToValueAtTime(
          760,
          now + 0.10
        );
      } else {
        /*
         * Falling sound
         */

        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
          700,
          now
        );

        oscillator.frequency.exponentialRampToValueAtTime(
          360,
          now + 0.10
        );
      }

      gainNode.gain.setValueAtTime(
        0.0001,
        now
      );

      gainNode.gain.exponentialRampToValueAtTime(
        0.08,
        now + 0.02
      );

      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + 0.16
      );

      oscillator.start(now);

      oscillator.stop(now + 0.17);
    } catch (error) {
      console.log(
        "Microphone sound error:",
        error
      );
    }
  };

  // =====================================================
  // SPEECH RECOGNITION
  // INDIAN ENGLISH
  // =====================================================

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn(
        "Speech Recognition is not supported in this browser."
      );

      return;
    }

    const recognition =
      new SpeechRecognition();

    recognition.continuous = true;

    recognition.interimResults = true;

    recognition.lang = "en-IN";

    recognition.maxAlternatives = 1;

    // ---------------------------------------------------
    // START
    // ---------------------------------------------------

    recognition.onstart = () => {
      console.log(
        "Indian English speech recognition started."
      );

      setIsListening(true);

      // Speech timing: first mic start for this question.
      if (!answerStartRef.current) {
        answerStartRef.current = Date.now();
      }

      /*
       * Sound is also played here as a backup.
       * The click handler plays it immediately.
       */

      if (
        !micSoundReadyRef.current
      ) {
        playMicSound("on");
      }
    };

    // ---------------------------------------------------
    // RESULT
    // ---------------------------------------------------

    recognition.onresult = (event) => {
      let finalText = "";

      let interimText = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        const spokenText =
          event.results[i][0].transcript;

        if (
          event.results[i].isFinal
        ) {
          finalText += spokenText;
        } else {
          interimText += spokenText;
        }
      }

      /*
       * Store FINAL transcript separately.
       * This prevents stale React state from
       * duplicating words.
       */

      if (finalText) {
        recognitionTextRef.current =
          `${recognitionTextRef.current} ${finalText}`
            .replace(/\s+/g, " ")
            .trim();

        setTranscript(
          recognitionTextRef.current
        );

        setAnswer(
          recognitionTextRef.current
        );

        // Re-answering invalidates the previous evaluation
        // for this question (recognition callbacks close over
        // stale state, so the current question comes from
        // the ref). Inlined here instead of calling the
        // helper below: this effect is defined before it.
        const answeredIndex =
          questionNumberRef.current - 1;

        if (
          answerEvaluationsRef.current[
            answeredIndex
          ]
        ) {
          answerEvaluationsRef.current[
            answeredIndex
          ] = undefined;

          setAnswerEvaluations((previous) => {
            const updated = [...previous];

            updated[answeredIndex] = undefined;

            return updated;
          });
        }
      }

      /*
       * Show interim result temporarily.
       */

      if (interimText) {
        const combined =
          `${recognitionTextRef.current} ${interimText}`
            .replace(/\s+/g, " ")
            .trim();

        setAnswer(combined);
      }
    };

    // ---------------------------------------------------
    // ERROR
    // ---------------------------------------------------

    recognition.onerror = (event) => {
      console.error(
        "Speech recognition error:",
        event.error
      );

      /*
       * Do not show popup.
       *
       * Common Chrome errors:
       * - no-speech
       * - aborted
       * - network
       */

      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setError(
          "Microphone permission was denied. Please allow microphone access in Chrome."
        );
      }

      setIsListening(false);
    };

    // ---------------------------------------------------
    // END
    // ---------------------------------------------------

    recognition.onend = () => {
      console.log(
        "Speech recognition ended."
      );

      setIsListening(false);

      /*
       * Only play OFF sound if the user
       * intentionally stopped the microphone.
       */

      if (
        userStoppedRecognitionRef.current
      ) {
        playMicSound("off");

        userStoppedRecognitionRef.current =
          false;
      }
    };

    recognitionRef.current =
      recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // Already stopped
      }

      recognitionRef.current = null;
    };
  }, []);

  // =====================================================
  // SPEECH VOICES
  // =====================================================

  useEffect(() => {
    const loadVoices = () => {
      const voices =
        window.speechSynthesis?.getVoices?.() ||
        [];

      console.log(
        "Available speech voices:",
        voices
      );
    };

    loadVoices();

    window.speechSynthesis?.addEventListener(
      "voiceschanged",
      loadVoices
    );

    return () => {
      window.speechSynthesis?.removeEventListener(
        "voiceschanged",
        loadVoices
      );
    };
  }, []);

  // =====================================================
  // FIND INDIAN FEMALE VOICE
  // =====================================================

  const getIndianFemaleVoice = () => {
    if (!window.speechSynthesis) {
      return null;
    }

    const voices =
      window.speechSynthesis.getVoices();

    if (!voices.length) {
      return null;
    }

    const indianVoices =
      voices.filter((voice) =>
        voice.lang
          ?.toLowerCase()
          .startsWith("en-in")
      );

    const femaleKeywords = [
      "female",
      "heera",
      "neerja",
      "aditi",
      "raveena",
      "priya",
      "lekha",
      "veena",
      "google हिन्दी",
    ];

    const indianFemale =
      indianVoices.find((voice) => {
        const name =
          voice.name?.toLowerCase() ||
          "";

        return femaleKeywords.some(
          (keyword) =>
            name.includes(
              keyword.toLowerCase()
            )
        );
      });

    if (indianFemale) {
      return indianFemale;
    }

    if (indianVoices.length > 0) {
      return indianVoices[0];
    }

    const generalFemale =
      voices.find((voice) => {
        const name =
          voice.name?.toLowerCase() ||
          "";

        return (
          name.includes("female") ||
          name.includes("zira") ||
          name.includes("samantha") ||
          name.includes("aria")
        );
      });

    return (
      generalFemale ||
      voices[0]
    );
  };

  // =====================================================
  // SPEAK QUESTION
  // WORD-BY-WORD DISPLAY
  // =====================================================

  const speakQuestion = (question) => {
    if (!question) return;

    if (!window.speechSynthesis) {
      setDisplayedQuestion(question);

      return;
    }

    /*
     * Stop previous speech.
     */

    window.speechSynthesis.cancel();

    if (fallbackTypingRef.current) {
      clearInterval(
        fallbackTypingRef.current
      );

      fallbackTypingRef.current = null;
    }

    setDisplayedQuestion("");

    setIsSpeaking(true);

    const speech =
      new SpeechSynthesisUtterance(
        question
      );

    const voice =
      getIndianFemaleVoice();

    if (voice) {
      speech.voice = voice;
    }

    speech.lang = "en-IN";

    speech.rate = 0.88;

    speech.pitch = 1.08;

    speech.volume = 1;

    let boundaryDetected = false;

    // ---------------------------------------------------
    // WORD BOUNDARY
    // ---------------------------------------------------

    speech.onboundary = (event) => {
      if (
        event.name &&
        event.name !== "word"
      ) {
        return;
      }

      if (
        typeof event.charIndex !==
        "number"
      ) {
        return;
      }

      boundaryDetected = true;

      if (
        fallbackTypingRef.current
      ) {
        clearInterval(
          fallbackTypingRef.current
        );

        fallbackTypingRef.current =
          null;
      }

      const start =
        event.charIndex;

      const remaining =
        question.slice(start);

      const nextSpace =
        remaining.search(/\s/);

      const end =
        nextSpace === -1
          ? question.length
          : start + nextSpace;

      setDisplayedQuestion(
        question.slice(0, end)
      );
    };

    // ---------------------------------------------------
    // END
    // ---------------------------------------------------

    speech.onend = () => {
      if (
        fallbackTypingRef.current
      ) {
        clearInterval(
          fallbackTypingRef.current
        );

        fallbackTypingRef.current =
          null;
      }

      setDisplayedQuestion(
        question
      );

      setIsSpeaking(false);
    };

    // ---------------------------------------------------
    // ERROR
    // ---------------------------------------------------

    speech.onerror = (event) => {
      /*
       * Chrome reports "canceled" when
       * speechSynthesis.cancel() is called.
       *
       * That is NOT a real error.
       */

      if (
        event.error === "canceled" ||
        event.error === "interrupted"
      ) {
        return;
      }

      console.error(
        "Speech synthesis error:",
        event.error
      );

      if (
        fallbackTypingRef.current
      ) {
        clearInterval(
          fallbackTypingRef.current
        );

        fallbackTypingRef.current =
          null;
      }

      setDisplayedQuestion(
        question
      );

      setIsSpeaking(false);
    };

    // ---------------------------------------------------
    // FALLBACK WORD ANIMATION
    // ---------------------------------------------------

    const words =
      question.split(/\s+/);

    let wordIndex = 0;

    fallbackTypingRef.current =
      setInterval(() => {
        if (boundaryDetected) {
          clearInterval(
            fallbackTypingRef.current
          );

          fallbackTypingRef.current =
            null;

          return;
        }

        wordIndex++;

        setDisplayedQuestion(
          words
            .slice(0, wordIndex)
            .join(" ")
        );

        if (
          wordIndex >=
          words.length
        ) {
          clearInterval(
            fallbackTypingRef.current
          );

          fallbackTypingRef.current =
            null;
        }
      }, 260);

    window.speechSynthesis.speak(
      speech
    );
  };

  // =====================================================
  // AUTOMATICALLY SPEAK NEW QUESTION
  // =====================================================

  useEffect(() => {
    if (
      loadingQuestions ||
      !questions.length
    ) {
      return;
    }

    const question =
      questions[
        questionNumber - 1
      ];

    if (!question) return;

    const timeout =
      setTimeout(() => {
        speakQuestion(question);
      }, 600);

    return () => {
      clearTimeout(timeout);

      window.speechSynthesis?.cancel();

      if (
        fallbackTypingRef.current
      ) {
        clearInterval(
          fallbackTypingRef.current
        );

        fallbackTypingRef.current =
          null;
      }
    };
  }, [
    loadingQuestions,
    questions,
    questionNumber,
  ]);

  // =====================================================
  // TIMER
  // =====================================================

  useEffect(() => {
    if (timeLeft <= 0) {
      // Save the in-progress answer (and its evaluation, if
      // one exists) instead of dropping it.
      endInterviewNow();

      return;
    }

    const timer =
      setInterval(() => {
        setTimeLeft((previous) => {
          if (previous <= 1) {
            clearInterval(timer);

            return 0;
          }

          return previous - 1;
        });
      }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [timeLeft]);

  // =====================================================
  // MICROPHONE
  // =====================================================

  const handleMicrophone = async () => {
    const recognition =
      recognitionRef.current;

    if (!recognition) {
      console.error(
        "Speech recognition is not initialized."
      );

      setError(
        "Microphone is still initializing. Please try again."
      );

      return;
    }

    // ---------------------------------------------------
    // STOP
    // ---------------------------------------------------

    if (isListening) {
      userStoppedRecognitionRef.current =
        true;

      try {
        recognition.stop();
      } catch (error) {
        console.log(
          "Recognition stop:",
          error
        );

        setIsListening(false);

        playMicSound("off");
      }

      return;
    }

    // ---------------------------------------------------
    // START
    // ---------------------------------------------------

    try {
      /*
       * IMPORTANT:
       *
       * Audio is initialized directly from
       * the user's click.
       *
       * This avoids Chrome autoplay restrictions.
       */

      await initializeAudio();

      /*
       * Play ON sound immediately.
       */

      await playMicSound("on");

      /*
       * Prepare transcript.
       */

      recognitionTextRef.current =
        transcript || answer || "";

      userStoppedRecognitionRef.current =
        false;

      /*
       * Start speech recognition.
       */

      recognition.start();

      console.log(
        "Microphone start requested."
      );
    } catch (error) {
      console.error(
        "Could not start speech recognition:",
        error
      );

      /*
       * Chrome can throw InvalidStateError
       * if start() is called twice.
       */

      if (
        error?.name ===
        "InvalidStateError"
      ) {
        console.log(
          "Recognition was already running."
        );

        return;
      }

      setIsListening(false);
    }
  };

  // =====================================================
  // CLEAR ANSWER
  // =====================================================

  const clearAnswer = () => {
    setAnswer("");

    setTranscript("");

    recognitionTextRef.current = "";

    answerStartRef.current = null;

    setAnswerElapsed(0);

    // Clearing the answer means the stored evaluation for
    // this question is stale.
    clearEvaluationForCurrentQuestion();
  };

  // =====================================================
  // REPEAT QUESTION
  // =====================================================

  const handleRepeatQuestion = () => {
    const question =
      questions[
        questionNumber - 1
      ];

    if (question) {
      speakQuestion(question);
    }
  };

  // =====================================================
  // STOP MICROPHONE
  // =====================================================

  const stopMicrophoneSilently = () => {
    userStoppedRecognitionRef.current =
      false;

    try {
      recognitionRef.current?.stop();
    } catch {
      // Already stopped
    }

    setIsListening(false);
  };

  // =====================================================
  // NEXT QUESTION
  // =====================================================
// =====================================================
  // SPEECH TIMING + FILLER WORDS
  // =====================================================

const countFillerWords = (text) => {
  if (!text) return 0;

  const matches = text.toLowerCase().match(
    /\b(?:um|uh|er|erm|like)\b|\byou know\b/g
  );

  return matches ? matches.length : 0;
};

const getAnswerSeconds = () => {
  if (!answerStartRef.current) return 0;

  return Math.max(
    0,
    Math.round(
      (Date.now() - answerStartRef.current) / 1000
    )
  );
};

// One answer record, in the shape the report expects, plus
// the new architecture fields (answer_seconds, filler_words,
// face_visible). Built from current state, so call it from
// event handlers / effects that run after a render.
const getCurrentAnswerData = () => {
  const currentAnswer =
    answer || transcript || "";

  return {
    questionNumber,
    question: currentQuestion,
    answer: currentAnswer,
    eyeContact: currentEyeContact,
    answer_seconds: getAnswerSeconds(),
    filler_words: countFillerWords(currentAnswer),
    face_visible: faceVisibleRef.current,
  };
};

const saveCurrentAnswer = () => {
  const currentAnswerData = getCurrentAnswerData();

  setInterviewAnswers((previous) => {
    const updated = [...previous];

    updated[questionNumber - 1] =
      currentAnswerData;

    return updated;
  });
};

// Clear the stored evaluation at one index (ref + state).
// Used when a question is re-answered, so a stale score is
// never shown if the new evaluation fails.
const clearEvaluationForIndex = (index) => {
  answerEvaluationsRef.current[index] =
    undefined;

  setAnswerEvaluations((previous) => {
    const updated = [...previous];

    updated[index] = undefined;

    return updated;
  });
};

const clearEvaluationForCurrentQuestion = () => {
  clearEvaluationForIndex(questionNumber - 1);
};

// =====================================================
// ANSWER EVALUATION
// Tries the new /api/interview/analyze-answer endpoint
// first (it can return speech / nlp / skills / careers
// analysis alongside the evaluation); on any failure
// (404, error payload, network) falls back to the
// existing /api/interview/evaluate endpoint. Returns the
// merged evaluation object, or null on failure.
// =====================================================

const evaluateCurrentAnswer = async (
  currentAnswerData
) => {
  const buildForm = () => {
    const formData = new FormData();

    formData.append(
      "question",
      currentAnswerData.question
    );

    formData.append(
      "answer",
      currentAnswerData.answer
    );

    formData.append(
      "domain",
      interviewConfig?.domain || "General"
    );

    formData.append(
      "eye_contact",
      String(currentAnswerData.eyeContact)
    );

    formData.append(
      "answer_seconds",
      String(currentAnswerData.answer_seconds ?? 0)
    );

    formData.append(
      "face_visible",
      String(currentAnswerData.face_visible ?? false)
    );

    return formData;
  };

  // The new endpoint may return the evaluation nested
  // under `evaluation`, or flat, with speech / nlp /
  // skills / careers at the top level. Merge everything
  // into one evaluation object for the report.
  const mergeEvaluation = (data) => {
    if (!data || typeof data !== "object") {
      return null;
    }

    const core =
      data.evaluation &&
      typeof data.evaluation === "object"
        ? data.evaluation
        : data;

    const merged = { ...core };

    for (const key of [
      "speech",
      "nlp",
      "skills",
      "careers",
    ]) {
      if (data[key] !== undefined) {
        merged[key] = data[key];
      }
    }

    return merged;
  };

  const storeEvaluation = (evaluation) => {
    if (!evaluation) return;

    answerEvaluationsRef.current[
      questionNumber - 1
    ] = evaluation;

    setAnswerEvaluations((previous) => {
      const updated = [...previous];

      updated[questionNumber - 1] =
        evaluation;

      return updated;
    });
  };

  try {
    const response = await api.post(
      "/api/interview/analyze-answer",
      buildForm()
    );

    if (response.data?.status === "success") {
      const evaluation = mergeEvaluation(
        response.data
      );

      if (evaluation) {
        storeEvaluation(evaluation);

        return evaluation;
      }
    }
    // Error payload from the new endpoint: fall through
    // to the legacy endpoint below.
  } catch (error) {
    // 404 / network error: the new endpoint is not
    // deployed yet. This is expected until the backend
    // track lands it — fall back silently.
    console.log(
      "analyze-answer unavailable, falling back to evaluate:",
      error?.response?.status || error?.message
    );
  }

  try {
    const response = await api.post(
      "/api/interview/evaluate",
      buildForm()
    );

    if (
      response.data?.status === "success" &&
      response.data.evaluation
    ) {
      const evaluation = mergeEvaluation(
        response.data
      );

      storeEvaluation(evaluation);

      return evaluation;
    }
  } catch (error) {
    console.error(
      "Answer evaluation error:",
      error
    );
  }

  return null;
};

// =====================================================
// ADAPTIVE NEXT QUESTION
// Asks the backend for a follow-up question adapted to
// how the last answer scored. Returns the question text,
// or null when the endpoint is unavailable / declines.
// The caller applies it together with the question-number
// advance so the auto-speak effect only fires once.
// =====================================================

const fetchAdaptiveQuestion = async (
  evaluation
) => {
  if (questionNumber >= questions.length) {
    return null;
  }

  const previousScore = evaluation?.overall_score;

  if (typeof previousScore !== "number") {
    return null;
  }

  try {
    const formData = new FormData();

    formData.append(
      "domain",
      interviewConfig?.domain || "General"
    );

    formData.append(
      "difficulty",
      interviewConfig?.difficulty || "Medium"
    );

    formData.append(
      "previous_score",
      String(previousScore)
    );

    formData.append(
      "previous_question",
      currentQuestion
    );

    formData.append(
      "previous_answer",
      answer || transcript || ""
    );

    const response = await api.post(
      "/api/interview/next-question",
      formData
    );

    const nextQuestion =
      response.data?.question ||
      response.data?.next_question ||
      (Array.isArray(response.data?.questions)
        ? response.data.questions[0]
        : null);

    if (
      response.data?.status === "success" &&
      typeof nextQuestion === "string" &&
      nextQuestion.trim()
    ) {
      return nextQuestion.trim();
    }

    return null;
  } catch {
    console.log(
      "Adaptive next-question unavailable, keeping original list."
    );

    return null;
  }
};

// End the interview from the timer or the End button,
// saving the in-progress answer (and its evaluation, if
// one exists) instead of dropping it.
const endInterviewNow = () => {
  if (interviewEndedRef.current) return;

  const currentAnswerData = getCurrentAnswerData();

  const currentEvaluation =
    answerEvaluationsRef.current[
      questionNumber - 1
    ] || null;

  handleEndInterview(
    currentAnswerData,
    currentEvaluation
  );
};


 const handleNextQuestion = async () => {
  // Guard: the transition awaits the answer evaluation and the
  // adaptive next-question call (~1s). Without this, rapid
  // clicks fire overlapping transitions and skip 2-3 questions.
  if (advancingRef.current) return;
  advancingRef.current = true;
  setIsAdvancing(true);

  try {
  const currentAnswerData = getCurrentAnswerData();

  // Save answer locally
  setInterviewAnswers((previous) => {
    const updated = [...previous];

    updated[questionNumber - 1] =
      currentAnswerData;

    return updated;
  });

  // -----------------------------------------
  // Evaluate current answer
  // -----------------------------------------

  let evaluation = null;

  if (currentAnswerData.answer.trim()) {
    // A re-answered question must not keep its old score
    // if the new evaluation fails or is still pending.
    clearEvaluationForCurrentQuestion();

    evaluation =
      await evaluateCurrentAnswer(
        currentAnswerData
      );
  }

  // -----------------------------------------
  // Finish interview
  // -----------------------------------------

  if (
  questionNumber >=
  questions.length
) {
  console.log(
    "Final question evaluated. Ending interview..."
  );

  const finalEvaluation =
    evaluation ||
    answerEvaluationsRef.current[
      questionNumber - 1
    ] ||
    null;

  handleEndInterview(
    currentAnswerData,
    finalEvaluation
  );

  return;
}

  // -----------------------------------------
  // Adaptive next question (best effort — the
  // original list is kept when the endpoint is
  // unavailable). Applied together with the
  // question-number advance below so the
  // auto-speak effect only fires once.
  // -----------------------------------------

  let adaptedQuestion = null;

  if (evaluation) {
    adaptedQuestion =
      await fetchAdaptiveQuestion(evaluation);
  }

  if (adaptedQuestion) {
    setQuestions((previous) => {
      const updated = [...previous];

      updated[questionNumber] = adaptedQuestion;

      return updated;
    });
  }

  // -----------------------------------------
  // Prepare next question
  // -----------------------------------------

  stopMicrophoneSilently();

  window.speechSynthesis?.cancel();

  if (
    fallbackTypingRef.current
  ) {
    clearInterval(
      fallbackTypingRef.current
    );

    fallbackTypingRef.current =
      null;
  }

  setIsSpeaking(false);

  setTranscript("");

  setAnswer("");

  recognitionTextRef.current = "";

  answerStartRef.current = null;

  setAnswerElapsed(0);

  setDisplayedQuestion("");

  setQuestionNumber(
    (previous) =>
      previous + 1
  );
  } finally {
    advancingRef.current = false;
    setIsAdvancing(false);
  }
};

  // =====================================================
  // PREVIOUS QUESTION
  // =====================================================

  const handlePreviousQuestion = () => {
    if (questionNumber <= 1) {
      return;
    }

    // Save the current answer before leaving the question,
    // so nothing is lost when going back.
    saveCurrentAnswer();

    stopMicrophoneSilently();

    window.speechSynthesis?.cancel();

    if (
      fallbackTypingRef.current
    ) {
      clearInterval(
        fallbackTypingRef.current
      );

      fallbackTypingRef.current =
        null;
    }

    setIsSpeaking(false);

    // Restore the saved answer for the previous question,
    // if one was recorded.
    const previousAnswer =
      interviewAnswers[questionNumber - 2]?.answer ||
      "";

    setTranscript(previousAnswer);

    setAnswer(previousAnswer);

    recognitionTextRef.current = previousAnswer;

    answerStartRef.current = null;

    setAnswerElapsed(0);

    setDisplayedQuestion("");

    setQuestionNumber(
      (previous) =>
        previous - 1
    );
  };

  // =====================================================
  // END INTERVIEW
  // =====================================================

  const handleEndInterview = async (
    finalAnswerData = null,
    finalEvaluation = null
  ) => {
    if (
      interviewEndedRef.current
    ) {
      return;
    }

    interviewEndedRef.current =
      true;

    userStoppedRecognitionRef.current =
      false;

    try {
      recognitionRef.current?.stop();
    } catch {
      // Already stopped
    }

    window.speechSynthesis?.cancel();

    if (
      fallbackTypingRef.current
    ) {
      clearInterval(
        fallbackTypingRef.current
      );

      fallbackTypingRef.current =
        null;
    }

    if (
      cameraStreamRef.current
    ) {
      cameraStreamRef.current
        .getTracks()
        .forEach((track) => {
          try {
            track.stop();
          } catch {
            // Already stopped
          }
        });

      cameraStreamRef.current =
        null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject =
        null;
    }

    /*
     * Close audio context.
     */

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {
        // Already closed
      }

      audioContextRef.current =
        null;
    }

    // Make sure the final evaluation is included
  const finalEvaluations = [
    ...answerEvaluationsRef.current,
  ];

  if (finalEvaluation) {
    finalEvaluations[questionNumber - 1] =
      finalEvaluation;
  }

  // Make sure the final answer is included
  const finalAnswers = [
    ...interviewAnswers,
  ];

  if (finalAnswerData) {
    finalAnswers[questionNumber - 1] =
      finalAnswerData;
  }

  console.log(
    "FINAL INTERVIEW EVALUATIONS:",
    finalEvaluations
  );

  console.log(
    "FINAL INTERVIEW ANSWERS:",
    finalAnswers
  );

  // ---- Aggregate the per-answer analysis into the report ----
  // (skill-gap + careers live on each evaluation; the report reads
  // them from the top level, so aggregate them here. The report
  // also reads speech/nlp per evaluation, which is already merged.)
  const scored = finalEvaluations.filter(
    (ev) => ev && Number.isFinite(Number(ev.overall_score))
  );
  const overallScore =
    scored.length > 0
      ? Math.round(
          scored.reduce(
            (sum, ev) => sum + Number(ev.overall_score),
            0
          ) / scored.length
        )
      : 0;

  const foundSkills = new Set();
  const missingSkills = new Set();
  finalEvaluations.forEach((ev) => {
    const skills = ev?.skills;
    if (skills) {
      (skills.found || []).forEach((s) => foundSkills.add(s));
      (skills.missing || []).forEach((s) => missingSkills.add(s));
    }
    (ev?.nlp?.skills_found || []).forEach((s) =>
      foundSkills.add(s)
    );
  });
  missingSkills.forEach((s) => {
    if (foundSkills.has(s)) missingSkills.delete(s);
  });
  const skillsFound = [...foundSkills];
  const skillsMissing = [...missingSkills];
  const skillGap =
    skillsFound.length > 0 || skillsMissing.length > 0
      ? {
          skills_found: skillsFound,
          skills_missing: skillsMissing,
          coverage_pct:
            skillsFound.length + skillsMissing.length > 0
              ? Math.round(
                  (skillsFound.length /
                    (skillsFound.length + skillsMissing.length)) *
                    100
                )
              : null,
        }
      : null;

  const careerByRole = new Map();
  finalEvaluations.forEach((ev) => {
    (ev?.careers || []).forEach((career) => {
      const prev = careerByRole.get(career.role);
      if (
        !prev ||
        Number(career.suitability) > Number(prev.suitability)
      ) {
        careerByRole.set(career.role, career);
      }
    });
  });
  const careers = [...careerByRole.values()]
    .sort(
      (a, b) => Number(b.suitability) - Number(a.suitability)
    )
    .slice(0, 3);

  const meta = {
    date: new Date().toISOString(),
    domain: interviewConfig?.domain || "General",
    difficulty: interviewConfig?.difficulty || "Medium",
  };

  // ---- Save the interview (best effort, 3s cap) ----
  // History on the dashboard reads GET /api/interviews?user_id=,
  // so the save needs the real user id when a session exists.
  // A failed/slow save must never block reaching the report.
  try {
    let userId = null;
    try {
      const { data } = await supabase.auth.getUser();
      userId = data?.user?.id || null;
    } catch {
      userId = null;
    }
    await Promise.race([
      api.post("/api/interviews/save", {
        user_id: userId,
        domain: meta.domain,
        difficulty: meta.difficulty,
        overall_score: overallScore,
        evaluations: finalEvaluations,
        answers: finalAnswers,
        skill_gap: skillGap,
        careers,
      }),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    // History save is best-effort; the report still shows.
  }

  navigate("/interview-report", {
    state: {
      report: {
        evaluations: finalEvaluations,
        answers: finalAnswers,
        meta,
        skill_gap: skillGap,
        careers,
        overall_score: overallScore,
      },
    },
  });
  };

  // =====================================================
  // FORMAT TIMER
  // =====================================================

  const formatTime = (seconds) => {
    const minutes =
      Math.floor(seconds / 60);

    const remaining =
      seconds % 60;

    return `${String(minutes).padStart(
      2,
      "0"
    )}:${String(remaining).padStart(
      2,
      "0"
    )}`;
  };

  // =====================================================
  // CURRENT QUESTION
  // =====================================================

  const currentQuestion =
    questions[
      questionNumber - 1
    ] ||
    "Preparing your interview question...";

  const totalQuestions =
    Number(
      interviewConfig.questions || 10
    );

  const progress =
    totalQuestions > 0
      ? Math.round(
          (questionNumber /
            totalQuestions) *
            100
        )
      : 0;

  // =====================================================
  // UI
  // =====================================================

  return (
    <AppLayout variant="room" active="interview">
      <div className="interview-page">

      {/* ===============================================
          BACKGROUND
      =============================================== */}

      <div className="bg-grid"></div>

      <div className="bg-circle bg-circle-one"></div>

      <div className="bg-circle bg-circle-two"></div>

      <div className="bg-circle bg-circle-three"></div>

      <div className="bg-dot bg-dot-one"></div>

      <div className="bg-dot bg-dot-two"></div>

      {/* ===============================================
          HEADER
      =============================================== */}

      <header className="interview-header">

        <div className="brand-area">

          <div className="brand-logo">
            M
          </div>

          <div>
            <h1>
              MockMate AI
            </h1>

            <p>
              AI Interview Platform
            </p>
          </div>

        </div>

        <div className="header-center-info">

          <span>
            {interviewConfig.domain}
          </span>

          <span>•</span>

          <span>
            {interviewConfig.difficulty}
          </span>

          <span>•</span>

          <span>
            {interviewConfig.format}
          </span>

        </div>

        <div className="header-right">

          <div className="timer-pill">

            <span className="timer-icon">
              ◷
            </span>

            {formatTime(timeLeft)}

          </div>

          <button
            className="end-button"
            onClick={
              endInterviewNow
            }
          >
            End Interview
          </button>

        </div>

      </header>

      {/* ===============================================
          INTERVIEW WORKSPACE
      =============================================== */}

      <main className="interview-container">

        {/* =============================================
            VIDEO AREA
        ============================================= */}

        <section className="top-interview-area">

          {/* ===========================================
              AI HR
          =========================================== */}

          <div
            className={`ai-video-card${
              isSpeaking
                ? " avatar-speaking"
                : isListening
                  ? " avatar-listening"
                  : ""
            }`}
          >

            <div className="ai-live-badge">

              <span></span>

              AI Interviewer

            </div>

            {/* Friendly white robot interviewer — pure CSS/SVG,
                matching the reference: white rounded head with
                a dark screen face, cyan happy-arch eyes and
                smile, antenna, ear discs, rounded body and
                arms. It animates from the app's speech state:
                equalizer bars + bob while speaking, widened
                eyes + head tilt + pulsing dots while listening,
                gentle float + blinking while idle. A soft halo
                behind it blends the white body into the dark
                panel. The question itself lives only in the
                question banner below — nothing is absolutely
                positioned over the bot. */}
            <div className="bot-stage" aria-label="AI Interviewer avatar">
              <div className="bot-avatar-wrap">
                <div className="bot-glow-ring" />
                <svg
                  className="bot-svg"
                  viewBox="0 0 220 220"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="botHeadGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="55%" stopColor="#eef1f7" />
                      <stop offset="100%" stopColor="#d5dbe8" />
                    </linearGradient>
                    <linearGradient
                      id="botBodyGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#dfe4ee" />
                    </linearGradient>
                    <linearGradient
                      id="botScreenGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#0a1120" />
                      <stop offset="100%" stopColor="#1d2f4d" />
                    </linearGradient>
                  </defs>
                  <ellipse
                    className="bot-shadow"
                    cx="110"
                    cy="212"
                    rx="62"
                    ry="7"
                  />
                  <ellipse
                    className="bot-arm"
                    cx="60"
                    cy="178"
                    rx="9"
                    ry="21"
                    transform="rotate(10 60 178)"
                  />
                  <ellipse
                    className="bot-arm"
                    cx="160"
                    cy="178"
                    rx="9"
                    ry="21"
                    transform="rotate(-10 160 178)"
                  />
                  <path
                    className="bot-body"
                    d="M76 150 C90 138 130 138 144 150 C150 158 152 176 150 188 C146 202 130 208 110 208 C90 208 74 202 70 188 C68 176 70 158 76 150 Z"
                  />
                  <path
                    className="bot-seam"
                    d="M78 176 Q110 184 142 176"
                  />
                  <rect
                    className="bot-neck"
                    x="100"
                    y="126"
                    width="20"
                    height="14"
                    rx="5"
                  />
                  <circle
                    className="bot-ear"
                    cx="40"
                    cy="80"
                    r="10"
                  />
                  <circle
                    className="bot-ear-inner"
                    cx="40"
                    cy="80"
                    r="4"
                  />
                  <circle
                    className="bot-ear"
                    cx="180"
                    cy="80"
                    r="10"
                  />
                  <circle
                    className="bot-ear-inner"
                    cx="180"
                    cy="80"
                    r="4"
                  />
                  <rect
                    className="bot-antenna"
                    x="103"
                    y="24"
                    width="14"
                    height="14"
                    rx="7"
                  />
                  <circle
                    className="bot-antenna-orb"
                    cx="110"
                    cy="20"
                    r="5"
                  />
                  <rect
                    className="bot-head"
                    x="46"
                    y="36"
                    width="128"
                    height="90"
                    rx="32"
                  />
                  <ellipse
                    className="bot-head-shine"
                    cx="110"
                    cy="46"
                    rx="46"
                    ry="9"
                  />
                  <rect
                    className="bot-face"
                    x="60"
                    y="50"
                    width="100"
                    height="62"
                    rx="22"
                  />
                  <g className="bot-eyes">
                    <path
                      className="bot-eye"
                      d="M84 88 Q94 74 104 88"
                    />
                    <path
                      className="bot-eye"
                      d="M116 88 Q126 74 136 88"
                    />
                  </g>
                  <path
                    className="bot-smile"
                    d="M102 101 Q110 109 118 101"
                  />
                  <g className="bot-talk-bars">
                    <rect x="98" y="100" width="4" height="9" rx="2" />
                    <rect x="106" y="97" width="4" height="13" rx="2" />
                    <rect x="114" y="100" width="4" height="9" rx="2" />
                  </g>
                  <g className="bot-listen-dots">
                    <circle cx="192" cy="56" r="3" />
                    <circle cx="200" cy="62" r="3" />
                    <circle cx="207" cy="70" r="3" />
                  </g>
                </svg>
                <span className="bot-chip bot-chip-one">
                  ✦ AI
                </span>
                <span className="bot-chip bot-chip-two">
                  3D
                </span>
                <span className="bot-dot bot-dot-one" />
                <span className="bot-dot bot-dot-two" />
              </div>
            </div>

            {/* AI STATUS — in flow at the bottom of the card,
                never overlapping the avatar. */}
            <div className="ai-status-strip">
              <span
                className={
                  isSpeaking
                    ? "speaking-dot active"
                    : "speaking-dot"
                }
              ></span>

              <span className="ai-status-text">
                {isSpeaking
                  ? "AI is speaking…"
                  : isListening
                    ? "Listening to you…"
                    : "AI Interviewer"}
              </span>

              <div className="voice-bars">

                <i></i>
                <i></i>
                <i></i>
                <i></i>
                <i></i>

              </div>
            </div>

          </div>

          {/* =========================================
              RIGHT SIDE
          ========================================= */}

          <div className="interview-side">

            {/* =======================================
                CAMERA
            ======================================= */}

            <div className="candidate-card">

              <div className="candidate-badge">

                <span>
                  ●
                </span>

                You

              </div>

              <div className="camera-active">

                <span></span>

                {cameraActive
                  ? "Camera Active"
                  : "Camera"}

              </div>

              {eyeTrackingStatus === "active" && (
                <div
                  className={`eye-contact-badge ${
                    currentEyeContact >= 70
                      ? "eye-good"
                      : currentEyeContact >= 40
                        ? "eye-mid"
                        : "eye-low"
                  }`}
                >
                  Eye contact {currentEyeContact}%
                </div>
              )}

              {eyeTrackingStatus === "loading" && (
                <div className="eye-contact-badge">
                  Starting eye tracking…
                </div>
              )}

              {eyeTrackingStatus === "unavailable" && (
                <div className="eye-contact-badge eye-contact-unavailable">
                  Eye-contact tracking unavailable
                </div>
              )}

              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="candidate-video"
              />

              {/* Eye-contact tracking box — drawn on the video
                  from the MediaPipe face box. The video is
                  mirrored (scaleX(-1)), so the x is flipped.
                  Corner brackets + thin border only; it never
                  covers the whole panel. */}
              {eyeTrackingStatus === "active" &&
                faceBox && (
                  <div
                    className={`face-track-box ${
                      currentEyeContact >= 70
                        ? "eye-good"
                        : currentEyeContact >= 40
                          ? "eye-mid"
                          : "eye-low"
                    }`}
                    style={{
                      left: `${
                        (1 -
                          (faceBox.x +
                            faceBox.width)) *
                        100
                      }%`,
                      top: `${faceBox.y * 100}%`,
                      width: `${faceBox.width * 100}%`,
                      height: `${faceBox.height * 100}%`,
                    }}
                    aria-hidden="true"
                  >
                    <i className="ft-corner ft-tl" />
                    <i className="ft-corner ft-tr" />
                    <i className="ft-corner ft-bl" />
                    <i className="ft-corner ft-br" />
                  </div>
                )}

              {eyeTrackingStatus === "active" &&
                !faceBox && (
                  <div className="face-hint">
                    No face detected — move into frame
                  </div>
                )}

              {eyeTrackingStatus === "active" &&
                faceBox &&
                currentEyeContact < 40 && (
                  <div className="face-hint face-hint-look">
                    👁 Look at the camera
                  </div>
                )}

              {cameraError && (
                <div className="camera-error">

                  <strong>
                    Camera unavailable
                  </strong>

                  <span>
                    {cameraError}
                  </span>

                </div>
              )}

              <div className="camera-controls">

                <button
                  type="button"
                  title="Camera"
                >
                  ◉
                </button>

                <button
                  type="button"
                  title={
                    isListening
                      ? "Stop microphone"
                      : "Start microphone"
                  }
                  onClick={
                    handleMicrophone
                  }
                  className={
                    isListening
                      ? "camera-mic-active"
                      : ""
                  }
                >
                  🎙
                </button>

                <button
                  type="button"
                  title="Settings"
                >
                  ⚙
                </button>

              </div>

            </div>

            {/* =======================================
                INTERVIEW INFO
            ======================================= */}

            <div className="interview-details">

              <div className="details-header">

                <div className="code-icon">
                  &lt;/&gt;
                </div>

                <div>

                  <h2>
                    {interviewConfig.domain}
                  </h2>

                  <p>
                    AI Technical Interview
                  </p>

                </div>

                <span className="question-count">
                  Q {questionNumber}/
                  {totalQuestions}
                </span>

              </div>

              <div className="progress-info">

                <span>
                  Interview Progress
                </span>

                <strong>
                  {progress}%
                </strong>

              </div>

              <div className="progress-bar">

                <div
                  style={{
                    width:
                      `${progress}%`,
                  }}
                ></div>

              </div>

              <div className="detail-items">

                <div>

                  <span className="detail-icon">
                    ◫
                  </span>

                  <small>
                    Difficulty
                  </small>

                  <strong>
                    {
                      interviewConfig.difficulty
                    }
                  </strong>

                </div>

                <div>

                  <span className="detail-icon">
                    ▤
                  </span>

                  <small>
                    Format
                  </small>

                  <strong>
                    {
                      interviewConfig.format
                    }
                  </strong>

                </div>

                <div>

                  <span className="detail-icon">
                    ◷
                  </span>

                  <small>
                    Time
                  </small>

                  <strong>
                    {
                      interviewConfig.duration
                    }{" "}
                    min
                  </strong>

                </div>

              </div>

            </div>

          </div>

        </section>

        {/* =============================================
            ERROR
        ============================================= */}

        {error && (
          <div className="interview-error">
            {error}
          </div>
        )}

        {/* =============================================
            QUESTION + ANSWER
        ============================================= */}

        <section className="question-answer-card">

          {/* ===========================================
              QUESTION
          =========================================== */}

          <div className="question-section">

            <div className="question-label">
              Question {questionNumber} of{" "}
              {totalQuestions}
            </div>

            <div className="ai-question-status">

              <span
                className={
                  isSpeaking
                    ? "speaking-dot active"
                    : "speaking-dot"
                }
              ></span>

              {isSpeaking
                ? "AI is speaking..."
                : "Question"}

            </div>

            <div className="question-speaking-text">

              {loadingQuestions
                ? "Preparing your question..."
                : displayedQuestion ||
                  currentQuestion}

            </div>

            <button
              className="repeat-button"
              onClick={
                handleRepeatQuestion
              }
            >
              🔊 Repeat Question
            </button>

          </div>

          {/* ===========================================
              ANSWER
          =========================================== */}

          <div className="answer-section">

            <div className="transcript-panel">

              <div className="transcript-header">

                <div className="transcript-title">

                  <span>
                    🎙
                  </span>

                  <strong>
                    Your Answer
                  </strong>

                  <small>
                    Live Transcript
                  </small>

                  {isListening && (
                    <b>
                      ● Listening...
                    </b>
                  )}

                </div>

                <button
                  className="clear-button"
                  onClick={
                    clearAnswer
                  }
                >
                  Clear
                </button>

              </div>

              <div className="transcript-content">

                {answer ||
                transcript ? (
                  <span>
                    {answer ||
                      transcript}
                  </span>
                ) : (
                  <span className="transcript-placeholder">
                    Start speaking. Your
                    answer will appear
                    here...
                  </span>
                )}

                {isListening && (
                  <span className="typing-cursor">
                    |
                  </span>
                )}

              </div>

            </div>

            {/* =========================================
                MICROPHONE
            ========================================= */}

            <div className="microphone-area">

              <button
                type="button"
                className={
                  isListening
                    ? "main-mic listening"
                    : "main-mic"
                }
                onClick={
                  handleMicrophone
                }
                aria-label={
                  isListening
                    ? "Stop microphone — tap to stop speaking"
                    : "Tap to speak — start your answer"
                }
              >
                <span
                  className="mic-pulse-ring"
                  aria-hidden="true"
                />
                🎙
              </button>

              {isListening && (
                <div
                  className="mic-waveform"
                  aria-hidden="true"
                >
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                </div>
              )}

              <strong>
                {isListening
                  ? "Listening… Tap to stop"
                  : "Tap to speak"}
              </strong>

              <span>
                {isListening
                  ? "Speak now — tap the mic again to stop"
                  : "Speech-to-text • English (India)"}
              </span>

              {(answerElapsed > 0 ||
                answer ||
                transcript) && (
                <span className="speech-stats">
                  Answer time {answerElapsed}s
                  {" • "}Fillers{" "}
                  {countFillerWords(
                    answer || transcript
                  )}
                  {" • "}Eye contact {currentEyeContact}%
                </span>
              )}

              <button
                type="button"
                className="type-answer-button"
                onClick={() =>
                  setShowTyping(
                    (previous) =>
                      !previous
                  )
                }
              >
                {showTyping
                  ? "Hide typing"
                  : "Type instead"}
              </button>

            </div>

          </div>

          {/* ===========================================
              OPTIONAL TYPING
          =========================================== */}

          {showTyping && (
            <div className="typing-answer-area">

              <textarea
                value={answer}
                onChange={(event) => {
                  setAnswer(
                    event.target.value
                  );

                  setTranscript(
                    event.target.value
                  );

                  recognitionTextRef.current =
                    event.target.value;

                  if (!answerStartRef.current) {
                    answerStartRef.current =
                      Date.now();
                  }

                  if (
                    answerEvaluationsRef.current[
                      questionNumber - 1
                    ]
                  ) {
                    clearEvaluationForCurrentQuestion();
                  }
                }}
                placeholder="Type your answer here..."
                rows={3}
              />

            </div>
          )}

        </section>

        {/* =============================================
            BOTTOM NAVIGATION
        ============================================= */}

        <div className="bottom-navigation">

          <button
            className="previous-button"
            disabled={
              questionNumber === 1 || isAdvancing
            }
            onClick={
              handlePreviousQuestion
            }
          >
            ←

            <span>
              Previous
            </span>
          </button>

          <div className="question-dots">

            {Array.from({
              length: Math.min(
                totalQuestions,
                10
              ),
            }).map(
              (_, index) => (
                <span
                  key={index}
                  className={
                    index + 1 ===
                    questionNumber
                      ? "active"
                      : index + 1 <
                        questionNumber
                      ? "completed"
                      : ""
                  }
                ></span>
              )
            )}

          </div>

          <button
            className="next-button"
            disabled={isAdvancing || loadingQuestions}
            onClick={
              handleNextQuestion
            }
          >

            {isAdvancing ? (
              <span>
                <span className="btn-spinner" />
                Loading next question…
              </span>
            ) : (
              <span>
                {questionNumber >=
                questions.length
                  ? "Finish Interview"
                  : "Next Question"}
              </span>
            )}

            {!isAdvancing && "→"}

          </button>

        </div>

      </main>
      </div>
    </AppLayout>
  );
}

export default Interview;