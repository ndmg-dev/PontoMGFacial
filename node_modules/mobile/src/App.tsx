import { useState, useEffect, useRef, useMemo } from "react";
import { Human } from "@vladmandic/human";
import { CheckCircle, Camera, X, ScanFace } from "lucide-react";
import { PontoTheme } from "./theme";
import { useSecurity } from "./hooks/useSecurity";

export default function App() {
  const { getSecurityData } = useSecurity();

  // Estados da Câmera e IA
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [status, setStatus] = useState("Iniciando...");
  const [isProcessing, setIsProcessing] = useState(false);
  const isLocked = useRef(false);
  const [identifiedUser, setIdentifiedUser] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // URL da API e Tenant
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333";
  const [companyId] = useState<string | null>(
    import.meta.env.VITE_COMPANY_ID || 
    new URLSearchParams(window.location.search).get("companyId") || 
    localStorage.getItem("lookin_tenant_id")
  );

  // 1. RELÓGIO ATUALIZADO
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Instância do Human AI
  const human = useMemo(() => new Human({
    modelBasePath: "/models/human",
    backend: "webgl", // Força WebGL (mais estável que WebGPU para biometria)
    async: true,
    softwareKernels: true,
    face: {
      enabled: true,
      detector: { modelPath: "blazeface-back.json" },
      mesh: { enabled: false },
      iris: { enabled: false },
      description: { enabled: true, modelPath: "mobilefacenet.json" },
      emotion: { enabled: false },
    },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    gesture: { enabled: false },
    segmentation: { enabled: false },
  }), []);

  // 2. CARREGAR MODELOS DA IA
  useEffect(() => {
    const loadModels = async () => {
      try {
        if (human.tf && human.tf.setBackend) {
          await human.tf.setBackend('webgl');
          await (human.tf as any).ready();
        }
        await human.load();
        await human.warmup();
        setIsModelsLoaded(true);
        setStatus("Toque para iniciar");
      } catch (err) {
        console.error("Erro na IA do Human:", err);
        setStatus("Erro ao carregar IA");
      }
    };
    loadModels();
  }, [human]);

  // 3. CONTROLE DA CÂMERA
  const startCamera = async () => {
    setIsCameraActive(true);
    setStatus("Ligando câmera...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
        },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setStatus("Posicione o rosto");
      }
    } catch {
      setStatus("Câmera bloqueada");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsProcessing(false);
    setStatus("Toque para iniciar");
  };

  // 4. CAPTURA DE GPS
  const capturarLocalizacao = (): Promise<{
    latitude: number;
    longitude: number;
  } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    });
  };

  // 5. REGISTRO DE PONTO (Via Reconhecimento Facial)
  const handleRecognition = async (descriptor: Float32Array) => {
    if (isProcessing || identifiedUser || isLocked.current) return;
    isLocked.current = true;

    setIsProcessing(true);
    setStatus("Validando Biometria...");

    const security = await getSecurityData();
    const coords = await capturarLocalizacao();

    try {
      const response = await fetch(`${API_URL}/api/checkin`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(companyId ? { "x-tenant-id": companyId } : {})
        },
        body: JSON.stringify({
          faceDescriptor: Array.from(descriptor),
          ip: security?.ip,
          latitude: coords?.latitude,
          longitude: coords?.longitude,
          timestamp: new Date().toISOString()
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const fullName = data.message.replace("Reconhecido: ", "");

        setIdentifiedUser({
          name: fullName,
          email: data.log?.employee?.email || "Colaborador",
        });

        stopCamera();
        setTimeout(() => {
          setIdentifiedUser(null);
          isLocked.current = false;
        }, 5000);
      } else {
        const errorData = await response.json();
        setStatus(errorData.error || "Erro ao processar");
        setTimeout(() => {
          setIsProcessing(false);
          isLocked.current = false;
        }, 3000);
      }
    } catch {
      setStatus("Erro de conexão");
      setIsProcessing(false);
      isLocked.current = false;
    }
  };

  // LOOP DE DETECÇÃO (HUD)
  useEffect(() => {
    let timeoutId: any = null;
    let isMounted = true;

    const detectionLoop = async () => {
      if (!isMounted) return;

      // SÓ EXECUTA SE: Câmera ativa, Modelos carregados, Não estiver processando e não houver usuário identificado
      if (isModelsLoaded && isCameraActive && !isProcessing && !identifiedUser) {
        if (videoRef.current && videoRef.current.videoWidth > 0) {
          try {
            const result = await human.detect(videoRef.current);

            // Verificação ultra-segura do resultado
            if (result && Array.isArray(result.face) && result.face.length > 0) {
              const face = result.face[0];
              if (face.embedding) {
                await handleRecognition(face.embedding as any);
              }
            }
          } catch (e) {
            console.warn("Frame ignorado:", e);
          }
        }
      }
      
      // Ajustado para 500ms para dar mais fôlego ao processador mobile
      timeoutId = setTimeout(detectionLoop, 500);
    };

    detectionLoop();

    return () => {
      isMounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isCameraActive, isProcessing, identifiedUser, human, isModelsLoaded]);

  return (
    <div
      className="relative h-[100dvh] w-full overflow-hidden flex flex-col"
      style={{ backgroundColor: PontoTheme.colors.background }}
    >
      {/* CAM LAYER */}
      {isCameraActive && !identifiedUser ? (
        <>
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-contain scale-x-[-1]"
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full object-contain scale-x-[-1] z-10 pointer-events-none"
          />
          <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
             <div className="relative w-[85vw] max-w-[320px] aspect-[3/4] border-2 border-white/30 rounded-[4rem] shadow-[0_0_0_2000px_rgba(15,23,42,0.6)] overflow-hidden">
                {/* LINHA DE SCANNER */}
                <div className="absolute left-0 w-full h-[2px] bg-[#03DAC6] shadow-[0_0_15px_#03DAC6] animate-scan z-30" />
                <div className="absolute left-0 w-full h-20 bg-gradient-to-b from-[#03DAC6]/20 to-transparent animate-scan z-20 -translate-y-full" />
             </div>
             <div className="absolute top-1/4 w-full flex justify-center">
                <div className="bg-black/60 backdrop-blur-md px-5 py-2 rounded-full border border-white/10 flex items-center gap-2">
                  <div className="w-2 h-2 bg-[#03DAC6] rounded-full animate-pulse shadow-[0_0_10px_#03DAC6]" />
                  <span className="text-[10px] text-white font-black tracking-widest uppercase">
                    {status}
                  </span>
                </div>
             </div>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0F172A]">
          <ScanFace size={80} strokeWidth={1} className="text-[#03DAC6]/10" />
        </div>
      )}

      {/* HEADER */}
      <header className="absolute top-0 left-0 w-full p-6 z-30 bg-gradient-to-b from-black/80 to-transparent flex justify-between items-start">
        <div className="space-y-1">
          <h1 className="text-3xl font-black italic tracking-tighter uppercase leading-none">
            <span className="text-slate-200">Ponto</span>
            <span style={{ color: PontoTheme.colors.primary }}>MG</span>
          </h1>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] flex items-center gap-1">
            ponto com biometria
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-black tracking-tighter tabular-nums text-white">
            {currentTime.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </header>

      {/* SUCCESS SCREEN */}
      {identifiedUser && (
        <div className="absolute inset-0 z-50 bg-[#0F172A] flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500">
          <div className="w-24 h-24 bg-[#03DAC6]/10 rounded-3xl flex items-center justify-center mb-8 border border-[#03DAC6]/20 shadow-[0_0_50px_rgba(3,218,198,0.2)]">
            <CheckCircle size={48} className="text-[#03DAC6] animate-bounce" />
          </div>
          <p className="text-[#03DAC6] font-black uppercase tracking-[0.4em] text-[12px] mb-4">
            Ponto Confirmado
          </p>
          <h3 className="text-4xl font-black text-white tracking-tight mb-8">
            {identifiedUser.name}
          </h3>
          <div className="bg-slate-900/50 backdrop-blur-2xl rounded-[40px] p-8 px-12 shadow-2xl border border-white/5">
            <p className="text-white font-black text-6xl tabular-nums tracking-tighter">
              {currentTime.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>
      )}

      {/* FOOTER ACTION */}
      {!identifiedUser && (
        <footer className="absolute bottom-0 left-0 w-full p-6 pb-12 z-30 bg-gradient-to-t from-black via-black/40 to-transparent flex flex-col items-center">
          {!isCameraActive && (
            <div className="text-center mb-8 space-y-2">
              <h2 className="text-2xl font-black text-white uppercase tracking-tight">
                Registro Facial
              </h2>
              <p className="text-slate-400 text-xs font-medium">
                Aproxime o celular do rosto para validar.
              </p>
            </div>
          )}
          <button
            onClick={isCameraActive ? stopCamera : startCamera}
            disabled={!isModelsLoaded}
            className={`w-full max-w-sm h-16 rounded-full font-black uppercase tracking-[0.2em] text-[13px] transition-all shadow-2xl ${
              isCameraActive
                ? "bg-white/10 backdrop-blur-md border border-white/20 text-white"
                : "bg-red-600 text-white"
            }`}
          >
            {!isModelsLoaded ? (
              "Carregando..."
            ) : isCameraActive ? (
              <>
                <X className="inline mr-2" size={18} /> Cancelar
              </>
            ) : (
              <>
                <Camera className="inline mr-2" size={18} /> Iniciar Câmera
              </>
            )}
          </button>
        </footer>
      )}
    </div>
  );
}
