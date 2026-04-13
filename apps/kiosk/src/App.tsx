import { useState, useEffect, useRef, useCallback } from "react";
import * as faceapi from "face-api.js";
import { CheckCircle, Camera, Loader2, AlertCircle } from "lucide-react";

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isLocked = useRef<boolean>(false);

  const [modelsLoaded, setModelsLoaded] = useState(false); // NOVO: Trava de carregamento
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [identifiedUser, setIdentifiedUser] = useState<{
    name: string;
    type: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const API_URL = "http://10.0.0.232:3333";

  // Carrega os modelos primeiro
  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = "/models";
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setModelsLoaded(true); // Libera o sistema
        console.log("✅ Modelos carregados com sucesso.");
      } catch (err) {
        setErrorMessage("Erro ao baixar arquivos do modelo.");
        console.error("Erro nos modelos:", err);
      }
    };
    loadModels();
  }, []);

  const startCamera = async () => {
    setErrorMessage(null);
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setErrorMessage("Erro ao acessar a câmera.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const handleRecognition = useCallback(
    async (descriptor: Float32Array) => {
      if (isLocked.current || isProcessing) return;

      isLocked.current = true;
      setIsProcessing(true);

      try {
        const response = await fetch(`${API_URL}/api/check-in/facial`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ faceDescriptor: Array.from(descriptor) }),
        });

        if (response.ok) {
          const data = await response.json();
          stopCamera();
          setIdentifiedUser({
            name: data.message.replace("Reconhecido: ", ""),
            type: data.type,
          });

          setTimeout(() => {
            setIdentifiedUser(null);
            isLocked.current = false;
            setIsProcessing(false);
          }, 5000);
        } else if (response.status === 404) {
          isLocked.current = false;
          setIsProcessing(false);
        } else if (response.status === 429) {
          setErrorMessage("Aguarde alguns segundos...");
          setTimeout(() => {
            isLocked.current = false;
            setIsProcessing(false);
            setErrorMessage(null);
          }, 5000);
        } else {
          setErrorMessage("Erro de comunicação.");
          setTimeout(() => {
            isLocked.current = false;
            setIsProcessing(false);
            setErrorMessage(null);
          }, 3000);
        }
      } catch {
        setErrorMessage("Servidor offline.");
        setTimeout(() => {
          isLocked.current = false;
          setIsProcessing(false);
          setErrorMessage(null);
        }, 3000);
      }
    },
    [isProcessing, stopCamera],
  );

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;

    // SÓ RODA SE modelsLoaded == true
    if (modelsLoaded && isCameraActive && !isProcessing && !identifiedUser) {
      interval = setInterval(async () => {
        if (
          videoRef.current &&
          !isLocked.current &&
          videoRef.current.videoWidth > 0
        ) {
          try {
            const det = await faceapi
              .detectSingleFace(
                videoRef.current,
                new faceapi.TinyFaceDetectorOptions(),
              )
              .withFaceLandmarks()
              .withFaceDescriptor();

            if (det) {
              handleRecognition(det.descriptor);
            }
          } catch {
            console.warn("Frame ignorado, aguardando modelo...");
          }
        }
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [
    isCameraActive,
    isProcessing,
    identifiedUser,
    handleRecognition,
    modelsLoaded,
  ]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#0F172A",
        color: "white",
        padding: "4vh",
        fontFamily: "sans-serif",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: "40px",
              fontWeight: 900,
              fontStyle: "italic",
              margin: 0,
            }}
          >
            <span style={{ color: "#d8d9db" }}>Look</span>
            <span style={{ color: "#03DAC6" }}>In</span>
          </h1>
          <p
            style={{
              fontSize: "10px",
              fontWeight: "bold",
              color: "#03DAC6",
              letterSpacing: "3px",
              marginTop: "5px",
            }}
          >
            Sistema de Ponto com Biometria Facial
          </p>
        </div>
        <div style={{ fontSize: "30px", fontWeight: 900 }}>
          {new Date().toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!identifiedUser ? (
          <div
            style={{
              display: "flex",
              gap: "60px",
              alignItems: "center",
              maxWidth: "1100px",
            }}
          >
            <div style={{ maxWidth: "400px" }}>
              <h2
                style={{
                  fontSize: "70px",
                  fontWeight: 900,
                  lineHeight: 0.85,
                  margin: "0 0 20px 0",
                }}
              >
                SCANNER
                <br />
                DIGITAL
              </h2>
              {errorMessage ? (
                <div
                  style={{
                    color: "#F87171",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontWeight: "bold",
                  }}
                >
                  <AlertCircle size={20} /> {errorMessage}
                </div>
              ) : !modelsLoaded ? (
                <div
                  style={{
                    color: "#FBBF24",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontWeight: "bold",
                  }}
                >
                  <Loader2 size={20} className="animate-spin" /> Carregando
                  IA...
                </div>
              ) : (
                <p style={{ color: "#94A3B8", fontSize: "20px" }}>
                  Aproxime seu rosto para o reconhecimento.
                </p>
              )}
            </div>

            <div
              style={{
                position: "relative",
                width: "380px",
                height: "500px",
                borderRadius: "40px",
                overflow: "hidden",
                backgroundColor: "#1E293B",
                boxShadow: "0 25px 50px rgba(0,0,0,0.5)",
                border: isProcessing
                  ? "4px solid #6200EE"
                  : "4px solid transparent",
                transition: "0.3s",
              }}
            >
              {isCameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: "scaleX(-1)",
                    }}
                  />
                  {isProcessing && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.7)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Loader2
                        className="animate-spin"
                        size={48}
                        color="#03DAC6"
                      />
                      <span
                        style={{
                          marginTop: "15px",
                          fontWeight: 900,
                          fontSize: "14px",
                        }}
                      >
                        VALIDANDO...
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: 0.1,
                  }}
                >
                  <Camera size={80} />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            style={{
              backgroundColor: "white",
              padding: "60px",
              borderRadius: "50px",
              textAlign: "center",
              color: "#0F172A",
              width: "500px",
              boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
            }}
          >
            <CheckCircle
              size={80}
              color="#03DAC6"
              style={{ margin: "0 auto 20px" }}
            />
            <p
              style={{
                fontWeight: 900,
                color: "#94A3B8",
                letterSpacing: "2px",
              }}
            >
              {identifiedUser.type.toUpperCase()} REGISTRADA
            </p>
            <h3
              style={{
                fontSize: "50px",
                fontWeight: 900,
                margin: "10px 0 30px",
              }}
            >
              {identifiedUser.name}
            </h3>
            <div
              style={{
                backgroundColor: "#0F172A",
                color: "white",
                padding: "20px",
                borderRadius: "25px",
                fontSize: "40px",
                fontWeight: 900,
              }}
            >
              {new Date().toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
        )}
      </main>

      <footer
        style={{
          display: "flex",
          justifyContent: "center",
          paddingBottom: "2vh",
        }}
      >
        {!identifiedUser && (
          <button
            onClick={isCameraActive ? stopCamera : startCamera}
            disabled={!modelsLoaded || isProcessing}
            style={{
              backgroundColor: !modelsLoaded
                ? "#475569"
                : isCameraActive
                  ? "#334155"
                  : "#17ac9d",
              color: !modelsLoaded ? "#94A3B8" : "white",
              padding: "20px 60px",
              borderRadius: "25px",
              border: "none",
              fontWeight: 900,
              cursor: !modelsLoaded ? "not-allowed" : "pointer",
              fontSize: "18px",
              transition: "0.2s",
            }}
          >
            {!modelsLoaded
              ? "CARREGANDO..."
              : isCameraActive
                ? "DESLIGAR"
                : "INICIAR RECONHECIMENTO"}
          </button>
        )}
      </footer>

      <style>{`
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
