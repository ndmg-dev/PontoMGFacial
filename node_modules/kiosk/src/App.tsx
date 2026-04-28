import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Human } from "@vladmandic/human";
import { CheckCircle, Camera, Loader2, AlertCircle } from "lucide-react";

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isLocked = useRef<boolean>(false);

  const [modelsLoaded, setModelsLoaded] = useState(false); // NOVO: Trava de carregamento
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [identifiedUser, setIdentifiedUser] = useState<{
    name: string;
    type: string;
    isOffline?: boolean;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [currentTime, setCurrentTime] = useState(new Date());

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333";


  // Identificação do Tenant (Empresa) - Prioridade: 1. Env, 2. URL, 3. LocalStorage
  const [companyId, setCompanyId] = useState<string | null>(
    import.meta.env.VITE_COMPANY_ID || 
    new URLSearchParams(window.location.search).get("companyId") || 
    localStorage.getItem("lookin_tenant_id")
  );

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const idFromUrl = urlParams.get("companyId");
    if (idFromUrl) {
      localStorage.setItem("lookin_tenant_id", idFromUrl);
      setCompanyId(idFromUrl);
    }
  }, []);


  // Instância do Human AI com configurações otimizadas para baixo custo
  const human = useMemo(() => {
    const h = new Human({
      modelBasePath: "/models/human",
      backend: "webgl",
      async: true,
      softwareKernels: true,
      filter: { enabled: true, equalization: false, flip: false },
      face: {
        enabled: true,
        detector: { rotation: false, modelPath: "blazeface-back.json" },
        mesh: { enabled: false },
        iris: { enabled: false },
        description: { enabled: true, modelPath: "mobilefacenet.json" },
        emotion: { enabled: false },
        antispoof: { enabled: false },
        liveness: { enabled: false },
      },
      body: { enabled: false },
      hand: { enabled: false },
      object: { enabled: false },
      gesture: { enabled: false },
      segmentation: { enabled: false },
    });
    
    return h;
  }, []);

  // Carrega os modelos do Human
  useEffect(() => {
    const loadModels = async () => {
      try {
        // Tenta forçar o backend diretamente no TFJS interno do Human
        if (human.tf && human.tf.setBackend) {
          await human.tf.setBackend('webgl');
          await (human.tf as any).ready();
        }
        await human.load();
        await human.warmup(); // Pré-aquece para primeira detecção ser rápida
        setModelsLoaded(true);
        console.log("✅ Human AI carregado com sucesso.");
      } catch (err) {
        setErrorMessage("Erro ao carregar IA do Human.");
        console.error("Erro nos modelos:", err);
      }
    };
    loadModels();
  }, [human]);

  // Monitora conectividade e sincroniza
  const syncOfflinePunches = useCallback(async () => {
    const stored = localStorage.getItem("offline_punches");
    if (!stored) return;
    try {
      const punches: { faceDescriptor: number[]; timestamp: string }[] = JSON.parse(stored);
      if (punches.length === 0) return;

      console.log(`Sincronizando ${punches.length} batidas offline...`);
      const failedPunches = [];

      for (const punch of punches as any[]) {
        try {
          const response = await fetch(`${API_URL}/api/checkin`, {
            method: "POST",
            headers: { 
              "Content-Type": "application/json",
              ...(companyId ? { "x-tenant-id": companyId } : {})
            },
            body: JSON.stringify({
              faceDescriptor: punch.faceDescriptor,
              timestamp: punch.timestamp,
              latitude: punch.latitude,
              longitude: punch.longitude
            }),
          });


          // Se não houver exceção de rede, consideramos processado pelo backend
          // (mesmo que 404 ou 403, pois a batida em si foi enviada)
        } catch (err) {
          failedPunches.push(punch);
        }
      }

      localStorage.setItem("offline_punches", JSON.stringify(failedPunches));
    } catch (err) {
      console.error("Erro ao sincronizar", err);
    }
  }, [API_URL]);

  useEffect(() => {
    const checkConnectivity = async () => {
      try {
        // Tenta pingar a própria API (usando o link direto que você configurou)
        const response = await fetch(`${API_URL}/debug`, { method: "HEAD", cache: "no-store" });
        if (response.ok || response.status < 500) {
          setIsOnline(true);
          syncOfflinePunches();
        } else {
          setIsOnline(false);
        }
      } catch (err) {
        setIsOnline(false);
      }
    };

    const handleOnline = () => {
      checkConnectivity();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Checagem periódica (30s) para garantir sincronia real
    const interval = setInterval(checkConnectivity, 30000);

    // Checagem inicial
    checkConnectivity();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
  }, [API_URL, syncOfflinePunches]);

  // Relógio vivo e de alta performance
  useEffect(() => {
    let animationFrameId: number;
    const updateTime = () => {
      setCurrentTime(new Date());
      animationFrameId = requestAnimationFrame(updateTime);
    };
    animationFrameId = requestAnimationFrame(updateTime);
    return () => cancelAnimationFrame(animationFrameId);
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

      const timestamp = new Date().toISOString();

      // CAPTURA DE GEOLOCALIZAÇÃO
      let latitude: number | null = null;
      let longitude: number | null = null;

      try {
        const pos: any = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 0
          });
        });
        latitude = pos.coords.latitude;
        longitude = pos.coords.longitude;
      } catch (err) {
        console.warn("Não foi possível obter geolocalização:", err);
      }

      try {
        const response = await fetch(`${API_URL}/api/checkin`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            ...(companyId ? { "x-tenant-id": companyId } : {})
          },
          body: JSON.stringify({ 
            faceDescriptor: Array.from(descriptor), 
            timestamp,
            latitude,
            longitude
          }),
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
        } else {
          // Trata erros de validação (403 rede/gps, 404 rosto, etc)
          const data = await response.json();
          setErrorMessage(data.error || "Erro de validação");
          
          setTimeout(() => {
            isLocked.current = false;
            setIsProcessing(false);
            setErrorMessage(null);
          }, 4000);
        }
      } catch {
        // Fallback para offline
        const stored = localStorage.getItem("offline_punches");
        const punches = stored ? JSON.parse(stored) : [];
        punches.push({ 
          faceDescriptor: Array.from(descriptor), 
          timestamp,
          latitude,
          longitude
        });
        localStorage.setItem("offline_punches", JSON.stringify(punches));

        stopCamera();
        setIdentifiedUser({
          name: "Sincronização pendente",
          type: "PONTO SALVO OFFLINE",
          isOffline: true,
        });

        setTimeout(() => {
          setIdentifiedUser(null);
          isLocked.current = false;
          setIsProcessing(false);
          setErrorMessage(null);
        }, 5000);
      }
    },
    [isProcessing, stopCamera, API_URL],
  );


  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout>;

    const detectionLoop = async () => {
      if (!isMounted) return;

      if (modelsLoaded && isCameraActive && !isProcessing && !identifiedUser && !isLocked.current) {
        if (videoRef.current && videoRef.current.videoWidth > 0) {
          try {
            const result = await human.detect(videoRef.current);

            // Verificação ultra-segura do resultado
            if (result && Array.isArray(result.face) && result.face.length > 0) {
              const face = result.face[0];
              if (face.embedding) {
                // result.face[0].embedding é o equivalente ao descriptor de 128d
                await handleRecognition(face.embedding as any);
              }
            }
          } catch (e) {
            console.warn("Frame ignorado:", e);
          }
        }
      }

      // O Human é muito mais rápido, podemos diminuir o delay para 400ms
      timeoutId = setTimeout(detectionLoop, 400);
    };

    detectionLoop();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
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
            <span style={{ color: "#d8d9db" }}>Ponto</span>
            <span style={{ color: "#03DAC6" }}>MG</span>
          </h1>
          <p
            style={{
              fontSize: "10px",
              fontWeight: "bold",
              color: "#94A3B8",
              letterSpacing: "3px",
              marginTop: "5px",
            }}
          >
            PONTO ELETRÔNICO COM BIOMETRIA FACIAL
          </p>
        </div>
        <div style={{ fontSize: "30px", fontWeight: 900, display: "flex", alignItems: "center", gap: "15px" }}>
          {!isOnline && (
            <span style={{ fontSize: "16px", backgroundColor: "#FBBF24", color: "#1E293B", padding: "5px 15px", borderRadius: "20px" }}>
              MODO OFFLINE
            </span>
          )}
          {currentTime.toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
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
              ) : !companyId ? (
                <div
                  style={{
                    color: "#EF4444",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontWeight: "bold",
                    background: "rgba(239, 68, 68, 0.1)",
                    padding: "15px 30px",
                    borderRadius: "20px",
                    border: "1px solid rgba(239, 68, 68, 0.2)"
                  }}
                >
                  <AlertCircle size={24} /> Erro de Configuração: companyId ausente na URL.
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
                  {/* LINHA DE SCANNER (NOVO) */}
                  {!isProcessing && (
                    <>
                      <div 
                        className="animate-scan"
                        style={{
                          position: "absolute",
                          left: 0,
                          width: "100%",
                          height: "2px",
                          backgroundColor: "#03DAC6",
                          boxShadow: "0 0 15px #03DAC6",
                          zIndex: 30
                        }} 
                      />
                      <div 
                        className="animate-scan"
                        style={{
                          position: "absolute",
                          left: 0,
                          width: "100%",
                          height: "120px",
                          background: "linear-gradient(to bottom, rgba(3, 218, 198, 0.2), transparent)",
                          zIndex: 20,
                          transform: "translateY(-100%)"
                        }} 
                      />
                    </>
                  )}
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
              color={identifiedUser.isOffline ? "#FBBF24" : "#03DAC6"}
              style={{ margin: "0 auto 20px" }}
            />
            <p
              style={{
                fontWeight: 900,
                color: "#94A3B8",
                letterSpacing: "2px",
              }}
            >
              {identifiedUser.isOffline ? identifiedUser.type : `${identifiedUser.type.toUpperCase()} REGISTRADA`}
            </p>
            <h3
              style={{
                fontSize: "50px",
                fontWeight: 900,
                margin: "10px 0 30px",
                color: identifiedUser.isOffline ? "#FBBF24" : "inherit"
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
              {currentTime.toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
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
