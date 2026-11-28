import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import "./InterviewCheck.css";

function InterviewCheck() {
  const location = useLocation();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraStatus, setCameraStatus] = useState("Checking...");
  const [micStatus, setMicStatus] = useState("Not tested");
  const [speakerStatus, setSpeakerStatus] = useState("Not tested");
  const [internetStatus, setInternetStatus] = useState("Checking...");
  const [isMicTesting, setIsMicTesting] = useState(false);

  const interviewConfig = location.state || {
    domain: "Python",
    difficulty: "Medium",
    questions: 10,
    duration: 5,
    format: "HR + Technical",
  };

  // -----------------------------
  // CAMERA CHECK
  // -----------------------------
  useEffect(() => {
    let stream = null;

    const startCamera = async () => {
      try {
        setCameraStatus("Checking...");

        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;

          videoRef.current.onloadedmetadata = async () => {
            try {
              await videoRef.current.play();
            } catch (error) {
              console.error("Video play error:", error);
            }
          };
        }

        setCameraStatus("Ready");
      } catch (error) {
        console.error("Camera error:", error);
        setCameraStatus("Camera unavailable");
      }
    };

    startCamera();

    return () => {
  // Detach the preview from the video element first
  if (videoRef.current) {
    videoRef.current.srcObject = null;
  }

  // Release the camera cleanly
  if (streamRef.current) {
    streamRef.current.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;
  }
};
  }, []);

  // -----------------------------
  // INTERNET CHECK
  // -----------------------------
  useEffect(() => {
    const checkInternet = async () => {
      try {
        setInternetStatus("Checking...");

        const startTime = performance.now();

        await fetch("https://www.google.com/favicon.ico", {
          mode: "no-cors",
          cache: "no-store",
        });

        const endTime = performance.now();
        const responseTime = Math.round(endTime - startTime);

        if (responseTime < 1000) {
          setInternetStatus("Good connection");
        } else {
          setInternetStatus("Connection available");
        }
      } catch (error) {
        console.error("Internet check error:", error);
        setInternetStatus("Check connection");
      }
    };

    checkInternet();
  }, []);

  // Auto-run the mic + speaker tests on entry (once), so the
  // user does not have to click "Test" for each one. The buttons
  // below stay as Retest. Guarded against double-runs.
  const autoTestRef = useRef(false);

  useEffect(() => {
    if (autoTestRef.current) return;
    autoTestRef.current = true;
    const micTimer = setTimeout(() => {
      testMicrophone();
    }, 600);
    const speakerTimer = setTimeout(() => {
      testSpeaker();
    }, 1400);
    return () => {
      clearTimeout(micTimer);
      clearTimeout(speakerTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -----------------------------
  // MICROPHONE TEST
  // -----------------------------
  const testMicrophone = async () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicStatus("Not supported");
      return;
    }

    try {
      setIsMicTesting(true);
      setMicStatus("Listening...");

      const recognition = new SpeechRecognition();

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onresult = () => {
        setMicStatus("Working");
      };

      recognition.onerror = (event) => {
        console.error("Microphone test error:", event.error);
        setMicStatus("Try again");
        setIsMicTesting(false);
      };

      recognition.onend = () => {
        setIsMicTesting(false);

        setMicStatus((currentStatus) => {
          if (currentStatus === "Listening...") {
            return "Microphone ready";
          }

          return currentStatus;
        });
      };

      recognition.start();
    } catch (error) {
      console.error("Microphone error:", error);
      setMicStatus("Try again");
      setIsMicTesting(false);
    }
  };

  // -----------------------------
  // SPEAKER TEST
  // -----------------------------
  const testSpeaker = async () => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        window.webkitAudioContext;

      if (!AudioContextClass) {
        setSpeakerStatus("Not supported");
        return;
      }

      const audioContext = new AudioContextClass();

      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

      if (audioContext.state === "suspended") {
        // Autoplay policy: no sound without a tap. Keep the
        // manual Test button as the way to play the beep.
        await audioContext.close();
        setSpeakerStatus("Tap Test to play a sound");
        return;
      }

      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.frequency.value = 440;
      gainNode.gain.value = 0.05;

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start();

      setSpeakerStatus("Playing test sound");

      setTimeout(() => {
        oscillator.stop();
        audioContext.close();
        setSpeakerStatus("Working");
      }, 700);
    } catch (error) {
      console.error("Speaker test error:", error);
      setSpeakerStatus("Try again");
    }
  };

  // -----------------------------
  // START INTERVIEW
  // -----------------------------
  const handleStartInterview = () => {
    navigate("/interview", {
      state: interviewConfig,
    });
  };

  // The "Ready" badge is computed from the real check states —
  // it used to say Ready unconditionally.
  const allChecksReady =
    (internetStatus === "Good connection" ||
      internetStatus === "Connection available") &&
    cameraStatus === "Ready" &&
    (micStatus === "Working" || micStatus === "Microphone ready") &&
    speakerStatus === "Working";
  const anyCheckFailed = [
    cameraStatus,
    micStatus,
    speakerStatus,
    internetStatus,
  ].some((status) =>
    ["Camera unavailable", "Try again", "Not supported", "Check connection"].includes(status)
  );

  return (
    <AppLayout
      active="interview"
      title="System check"
      subtitle="Step 2 of 3 — we check your camera, mic, speaker and connection automatically."
      backTo="/interview-setup"
      backLabel="← Setup"
    >
      <div className="interview-check-page">

        {/* Background Effects */}
        <div className="check-orb check-orb-one"></div>
        <div className="check-orb check-orb-two"></div>
        <div className="check-orb check-orb-three"></div>

      {/* Progress Steps */}
      <div className="check-progress">

        <div className="check-step active">
          <div className="check-step-number">
            1
          </div>

          <span>System Check</span>
        </div>

        <div className="check-progress-line"></div>

        <div className="check-step">
          <div className="check-step-number">
            2
          </div>

          <span>Interview</span>
        </div>

        <div className="check-progress-line"></div>

        <div className="check-step">
          <div className="check-step-number">
            3
          </div>

          <span>Feedback</span>
        </div>

      </div>

      {/* Main Content */}
      <main className="check-main">

        {/* Title */}
        <section className="check-intro">

          <span className="check-eyebrow">
            BEFORE YOU BEGIN
          </span>

          <h1>
            Welcome to your{" "}
            <span>AI Interview</span>
          </h1>

          <p>
            Let's make sure your system is ready for
            a smooth interview experience.
          </p>

        </section>

        {/* Security */}
        <div className="check-security">

          <div className="security-icon">
            🔒
          </div>

          <div>
            <strong>Your privacy matters</strong>

            <p>
              Your camera and microphone are used only
              during the interview session.
            </p>
          </div>

        </div>

        {/* Content Grid */}
        <div className="check-content">

          {/* Left Side */}
          <div className="check-card">

            <div className="check-card-header">

              <div>
                <h3>System Check</h3>

                <p>
                  Make sure everything is ready before
                  starting.
                </p>
              </div>

              <div
                className={`check-ready-badge ${
                  allChecksReady
                    ? "ready"
                    : anyCheckFailed
                      ? "attention"
                      : "checking"
                }`}
              >
                {allChecksReady
                  ? "● Ready"
                  : anyCheckFailed
                    ? "! Needs attention"
                    : "… Checking"}
              </div>

            </div>

            {/* Internet */}
            <div className="check-item">

              <div className="check-item-icon internet-icon">
                ⚡
              </div>

              <div className="check-item-content">
                <strong>Internet Connection</strong>

                <span>
                  Stable connection required
                </span>
              </div>

              <div
                className={`check-status ${
                  internetStatus === "Checking..."
                    ? "checking"
                    : "success"
                }`}
              >
                {internetStatus === "Checking..."
                  ? "Checking..."
                  : "✓ Ready"}
              </div>

            </div>

            <div className="check-divider"></div>

            {/* Camera */}
            <div className="check-item">

              <div className="check-item-icon camera-icon">
                📷
              </div>

              <div className="check-item-content">
                <strong>Camera</strong>

                <span>
                  Required for interview monitoring
                </span>
              </div>

              <div
                className={`check-status ${
                  cameraStatus === "Ready"
                    ? "success"
                    : "checking"
                }`}
              >
                {cameraStatus === "Ready"
                  ? "✓ Ready"
                  : cameraStatus}
              </div>

            </div>

            <div className="check-divider"></div>

            {/* Microphone */}
            <div className="check-item">

              <div className="check-item-icon mic-icon">
                🎙
              </div>

              <div className="check-item-content">
                <strong>Microphone</strong>

                <span>
                  Used for voice answers
                </span>
              </div>

              <button
                className="test-button"
                onClick={testMicrophone}
                disabled={isMicTesting}
              >
                {isMicTesting
                  ? "Listening..."
                  : "Retest"}
              </button>

              <div
                className={`check-status ${
                  micStatus === "Working" ||
                  micStatus === "Microphone ready"
                    ? "success"
                    : ""
                }`}
              >
                {micStatus}
              </div>

            </div>

            <div className="check-divider"></div>

            {/* Speaker */}
            <div className="check-item">

              <div className="check-item-icon speaker-icon">
                🔊
              </div>

              <div className="check-item-content">
                <strong>Speaker</strong>

                <span>
                  Used for AI voice responses
                </span>
              </div>

              <button
                className="test-button"
                onClick={testSpeaker}
              >
                Retest
              </button>

              <div
                className={`check-status ${
                  speakerStatus === "Working"
                    ? "success"
                    : ""
                }`}
              >
                {speakerStatus}
              </div>

            </div>

            {/* Voice Wave */}
            <div className="voice-test-area">

              <div className="voice-wave">

                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>
                <span></span>

              </div>

              <p>
                {isMicTesting
                  ? "Listening… say something to test your microphone."
                  : "Your microphone will be used for speech-to-text during the interview."}
              </p>

            </div>

            {/* System Good — only when every check passed */}
            {allChecksReady && (
              <div className="system-good">

                <div className="system-good-icon">
                  ✓
                </div>

                <div>
                  <strong>System looks good!</strong>

                  <p>
                    You're ready to start your interview.
                  </p>
                </div>

              </div>
            )}

          </div>

          {/* Right Side */}
          <div className="preview-card">

            <div className="preview-header">

              <div>
                <h3>Camera Preview</h3>

                <p>
                  Position yourself comfortably
                </p>
              </div>

              <div className="live-indicator">
                <span></span>
                LIVE
              </div>

            </div>

            {/* Camera */}
            <div className="check-camera-preview">

              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="check-camera-video"
              />

              {cameraStatus !== "Ready" && (
                <div className="camera-overlay">

                  <div className="camera-loading-icon">
                    📷
                  </div>

                  <span>
                    {cameraStatus}
                  </span>

                </div>
              )}

            </div>

            {/* Preview Information */}
            <div className="preview-info">

              <div className="preview-info-item">

                <span className="preview-info-icon">
                  ✦
                </span>

                <div>
                  <strong>Camera preview ready</strong>
                  <p>
                    Make sure your face is clearly visible.
                  </p>
                </div>

              </div>

              <div className="preview-info-item">

                <span className="preview-info-icon">
                  ☀
                </span>

                <div>
                  <strong>Good lighting</strong>
                  <p>
                    Face a light source for better visibility.
                  </p>
                </div>

              </div>

            </div>

            {/* Interview Info */}
            <div className="interview-summary">

              <div className="summary-title">
                Interview Details
              </div>

              <div className="summary-row">
                <span>Domain</span>
                <strong>{interviewConfig.domain}</strong>
              </div>

              <div className="summary-row">
                <span>Difficulty</span>
                <strong>{interviewConfig.difficulty}</strong>
              </div>

              <div className="summary-row">
                <span>Questions</span>
                <strong>{interviewConfig.questions}</strong>
              </div>

              <div className="summary-row">
                <span>Duration</span>
                <strong>{interviewConfig.duration} min</strong>
              </div>

            </div>

            {/* Start Button */}
            <button
              className="start-interview-button"
              onClick={handleStartInterview}
            >
              <span>Start Interview</span>

              <span className="start-arrow">
                →
              </span>
            </button>

          </div>

        </div>

      </main>
      </div>
    </AppLayout>
  );
}

export default InterviewCheck;