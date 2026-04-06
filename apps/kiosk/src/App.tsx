import { useState, useEffect, useRef } from "react";
import * as faceapi from "face-api.js";
import { CheckCircle, Camera, X } from "lucide-react";

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [status, setStatus] = useState("Sistema Pronto");
  const [identifiedUser, setIdentifiedUser] = useState<{ name: string; email: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // --- 1. CONTROLE DA CÂMERA ---

  const startScanning = async () => {
    setIsCameraActive(true);
    setStatus("Iniciando sensor...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setStatus("Aguardando biometria");
      }
    } catch (err) {
      console.error(err);
      setStatus("Erro de Hardware");
      setIsCameraActive(false);
    }
  };

  const cancelScanning = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    // Limpa a malha desenhada ao fechar a câmera
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    
    setIsCameraActive(false);
    setIsProcessing(false);
    setStatus("Sistema Pronto");
  };

  // --- 2. LÓGICA DE RECONHECIMENTO ---

  const handleRecognition = async (descriptor: Float32Array) => {
    setIsProcessing(true);
    setStatus("Processando...");

    try {
      const response = await fetch("http://localhost:3333/api/check-in/facial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceDescriptor: Array.from(descriptor) }),
      });

      if (response.ok) {
        const data = await response.json();
        const fullName = data.message.replace("Reconhecido: ", "");
        
        cancelScanning(); 
        
        setIdentifiedUser({ 
          name: fullName, 
          email: data.log.employee?.email || "Colaborador MG"
        });
        
        setTimeout(() => {
          setIdentifiedUser(null);
        }, 5000);
      } else {
        setStatus("Não Cadastrado");
        setTimeout(() => setIsProcessing(false), 2000);
      }
    } catch{
      setIsProcessing(false);
      setStatus("Offline");
    }
  };

  // Carrega modelos IA ao abrir
  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = "/models";
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
      } catch (err) {
        console.error("Erro na IA:", err);
      }
    };
    loadModels();
  }, []);

  // Loop de detecção e DESENHO DA MALHA
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;
    
    if (isCameraActive && !isProcessing && !identifiedUser) {
      intervalId = setInterval(async () => {
        if (videoRef.current && canvasRef.current) {
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video.videoWidth > 0) {
            const displaySize = { width: video.videoWidth, height: video.videoHeight };
            faceapi.matchDimensions(canvas, displaySize);

            const detection = await faceapi.detectSingleFace(
              video, 
              new faceapi.TinyFaceDetectorOptions()
            ).withFaceLandmarks().withFaceDescriptor();

            const ctx = canvas.getContext("2d");

            if (detection) {
              const resizedDetection = faceapi.resizeResults(detection, displaySize);
              ctx?.clearRect(0, 0, canvas.width, canvas.height);

              // Cores e espessura do HUD (Sem nenhum erro TypeScript)
              const drawOptions = {
                lineColor: '#ef4444', 
                pointColor: '#ffffff', 
                lineWidth: 1.5
              };

              const faceLandmarksDrawer = new faceapi.draw.DrawFaceLandmarks(
                resizedDetection.landmarks, 
                drawOptions
              );
              
              faceLandmarksDrawer.draw(canvas);

              handleRecognition(detection.descriptor);
            } else {
              ctx?.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
        }
      }, 100);
    }
    
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [isCameraActive, isProcessing, identifiedUser]);

  return (
    <div className="h-screen bg-[#09090b] text-slate-100 font-sans overflow-hidden flex flex-col">
      
      {/* HEADER MINIMALISTA */}
      <header className="p-8 flex justify-between items-start z-10">
        <div>
          <h1 className="text-2xl font-black italic tracking-tighter uppercase leading-none">
            Ponto<span className="text-red-500">MG</span>
          </h1>
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.4em] mt-1">
            Terminal {isCameraActive ? 'Ativo' : 'Em Espera'}
          </p>
        </div>
        
        {/* Relógio Digital no Canto Superior Direito */}
        <div className="text-right">
          <p className="text-2xl font-black tracking-tighter tabular-nums">
            {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="text-[9px] font-bold text-red-500 uppercase tracking-widest mt-0.5">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}
          </p>
        </div>
      </header>

      {/* ÁREA CENTRAL HORIZONTAL (Split-screen) */}
      <main className="flex-1 flex items-center justify-center p-8 z-10">
        {!identifiedUser ? (
          <div className="flex w-full max-w-5xl gap-12 items-center">
            
            {/* LADO ESQUERDO: TEXTOS */}
            <div className="flex-1 space-y-6">
              <div className="space-y-2">
                <h2 className="text-5xl font-black tracking-tight text-white leading-tight">
                  Autenticação<br />Biométrica
                </h2>
                <p className="text-slate-400 text-lg font-medium max-w-sm">
                  {isCameraActive 
                    ? "Por favor, posicione seu rosto no centro da câmera." 
                    : "Terminal inativo. Clique no botão abaixo para iniciar o registro."}
                </p>
              </div>

              {isCameraActive && (
                <div className="inline-flex items-center gap-3 bg-white/5 border border-white/10 px-4 py-2.5 rounded-2xl">
                  <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-yellow-500 animate-pulse' : 'bg-red-500 animate-ping'}`}></div>
                  <span className="font-bold tracking-[0.2em] uppercase text-[10px] text-slate-300">
                    {status}
                  </span>
                </div>
              )}
            </div>

            {/* LADO DIREITO: CÂMERA COM O CANVAS HUD */}
            <div className="flex-1 flex justify-end">
              {isCameraActive ? (
                <div className="relative w-full max-w-sm aspect-[3/4] bg-[#18181b] rounded-[40px] overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-in fade-in slide-in-from-right-8 duration-700">
                  <video ref={videoRef} autoPlay muted className="absolute inset-0 w-full h-full object-cover scale-x-[-1]" />
                  {/* Canvas espelhado para bater com o vídeo */}
                  <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover scale-x-[-1] z-10 pointer-events-none" />
                  
                  <div className="absolute inset-0 border-[40px] border-[#09090b]/80 pointer-events-none z-20"></div>
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border border-white/20 rounded-full z-20 pointer-events-none"></div>
                </div>
              ) : (
                <div className="w-full max-w-sm aspect-[3/4] border-2 border-dashed border-white/10 rounded-[40px] flex items-center justify-center opacity-50">
                   <p className="text-slate-600 text-xs font-bold uppercase tracking-widest text-center">Aguardando<br/>Início</p>
                </div>
              )}
            </div>

          </div>
        ) : (
          /* TELA DE SUCESSO (Ocupa o centro todo) */
          <div className="animate-in zoom-in slide-in-from-bottom-10 duration-500 w-full max-w-2xl bg-white rounded-[50px] p-16 text-center shadow-[0_0_100px_rgba(255,255,255,0.1)]">
            <div className="w-24 h-24 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8 border border-green-100">
              <CheckCircle size={56} strokeWidth={2.5} />
            </div>
            
            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[10px] mb-4">Acesso Registrado</p>
            <h3 className="text-5xl font-black text-[#09090b] tracking-tight leading-tight mb-2">{identifiedUser.name}</h3>
            <p className="text-slate-500 font-medium text-lg mb-12">{identifiedUser.email}</p>
            
            <div className="bg-[#09090b] rounded-[30px] p-8 inline-block px-12 shadow-2xl">
              <p className="text-white font-black text-6xl tabular-nums tracking-tighter">
                {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER: BOTÃO INFERIOR ESQUERDO COM TEXTO */}
      <footer className="p-8 flex items-end justify-between z-10">
        {!identifiedUser && (
          <button 
            onClick={isCameraActive ? cancelScanning : startScanning}
            className={`group relative flex items-center gap-4 px-8 h-16 rounded-2xl border transition-all duration-300 z-20 ${
              isCameraActive 
                ? 'bg-[#18181b] border-white/10 text-slate-400 hover:bg-white/5 hover:text-white' 
                : 'bg-red-600 border-red-500 text-white shadow-[0_0_30px_rgba(220,38,38,0.3)] hover:bg-red-500 hover:scale-105 active:scale-95'
            }`}
          >
            {isCameraActive ? (
              <>
                <X size={20} strokeWidth={2.5} className="group-hover:text-red-500 transition-colors" />
                <span className="font-black uppercase tracking-[0.2em] text-xs">Cancelar</span>
              </>
            ) : (
              <>
                <Camera size={20} strokeWidth={2.5} />
                <span className="font-black uppercase tracking-[0.2em] text-xs">Registrar Ponto</span>
              </>
            )}
          </button>
        )}
        
        {/* Rodapé info no canto direito */}
        <div className="text-right ml-auto">
          <p className="text-[9px] font-black uppercase tracking-[0.5em] text-slate-600">
            PontoMG Core v1.0
          </p>
        </div>
      </footer>

      {/* Efeitos de Fundo Globais */}
      <div className="absolute top-0 left-0 w-full h-[500px] bg-red-600/5 blur-[120px] pointer-events-none"></div>
    </div>
  );
}