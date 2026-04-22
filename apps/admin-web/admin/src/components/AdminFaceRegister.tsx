import { useState, useEffect, useRef } from "react";
import * as faceapi from "face-api.js";
import { ScanFace, Camera, ChevronDown, CheckCircle2, Loader2, X, RefreshCw } from "lucide-react";
import { API_URL, fetchApi } from "../config";


interface Employee {
  id: string;
  name: string;
  position: string | null;
  faceDescriptor: string | null;
}

export default function AdminFaceRegister() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [status, setStatus] = useState("Selecione um colaborador");
  const [success, setSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 1. CARREGAR DADOS E MODELOS
  const fetchEmployees = async () => {
    try {
      const res = await fetchApi("/employees");
      if (res.ok) {
        const data: Employee[] = await res.json();
        setEmployees(data);
      } else {
        console.error("Erro ao carregar funcionários:", await res.text());
        setEmployees([]);
      }
    } catch (err) {
      console.error("Erro ao buscar funcionários:", err);
      setEmployees([]);
    }
  };


  useEffect(() => {
    fetchEmployees();

    const loadModels = async () => {
      const MODEL_URL = "/models";
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setIsModelsLoaded(true);
      } catch (err) {
        console.error("Erro ao carregar modelos da IA:", err);
      }
    };
    loadModels();
  }, []);

  // 2. CONTROLE DE CÂMERA
  const toggleCamera = async () => {
    if (isCameraActive) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      setIsCameraActive(false);
      setStatus("Câmera desligada");
    } else {
      if (!selectedEmpId) {
        setStatus("Erro: Selecione um colaborador primeiro.");
        return;
      }
      setIsCameraActive(true);
      setStatus("Iniciando câmera...");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setStatus("Posicione o rosto para o escaneamento");
        }
      } catch {
        setStatus("Erro ao acessar câmera.");
        setIsCameraActive(false);
      }
    }
  };

  // 3. EFEITO DE HUD (MALHA FACIAL V4.0)
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;

    if (isCameraActive && !isProcessing) {
      intervalId = setInterval(async () => {
        if (videoRef.current && canvasRef.current) {
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video.videoWidth > 0) {
            const displaySize = { width: video.videoWidth, height: video.videoHeight };
            faceapi.matchDimensions(canvas, displaySize);

            const detection = await faceapi.detectSingleFace(
              video, 
              new faceapi.TinyFaceDetectorOptions({ inputSize: 416 })
            ).withFaceLandmarks();

            const ctx = canvas.getContext("2d");
            ctx?.clearRect(0, 0, canvas.width, canvas.height);

            if (detection) {
              const resizedDetection = faceapi.resizeResults(detection, displaySize);
              const drawOptions = { lineColor: '#03DAC6', lineWidth: 2 };
              const faceLandmarksDrawer = new faceapi.draw.DrawFaceLandmarks(
                resizedDetection.landmarks, 
                drawOptions
              );
              faceLandmarksDrawer.draw(canvas);
            }
          }
        }
      }, 100);
    }

    return () => { if (intervalId) clearInterval(intervalId); };
  }, [isCameraActive, isProcessing]);

  // 4. CAPTURAR E SALVAR (LÓGICA V4.0)
  const captureAndSave = async () => {
    if (!videoRef.current || !selectedEmpId) return;
    
    setIsProcessing(true);
    setStatus("Analisando biometria...");

    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const result = await faceapi.detectSingleFace(
      canvas,
      new faceapi.TinyFaceDetectorOptions({ inputSize: 416 })
    ).withFaceLandmarks().withFaceDescriptor();

    if (!result || !result.descriptor) {
      setStatus("Rosto não detectado. Tente novamente.");
      setIsProcessing(false);
      return;
    }

    const faceDescriptorArray = Array.from(result.descriptor);

    try {
      setStatus("Salvando biometria...");
      const response = await fetchApi(`/employees/${selectedEmpId}/face`, {
        method: "PATCH",
        body: JSON.stringify({ faceDescriptor: faceDescriptorArray }),
      });


      if (response.ok) {
        setSuccess(true);
        setStatus("Biometria salva com sucesso!");
        fetchEmployees();
        setTimeout(() => {
          setSuccess(false);
          toggleCamera();
          setSelectedEmpId("");
          setStatus("Selecione um colaborador");
        }, 3000);
      } else {
        setStatus("Erro ao salvar biometria.");
      }
    } catch {
      setStatus("Erro de conexão.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full relative">
      {/* Efeito de Fundo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#03DAC6]/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="w-full max-w-md bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-[0_0_40px_rgba(0,0,0,0.3)] relative overflow-hidden">
        
        {/* CABEÇALHO */}
        <div className="flex flex-col items-center mb-8 text-center relative z-10">
          <div className="w-16 h-16 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#03DAC6]/20 shadow-[0_0_15px_rgba(3,218,198,0.15)]">
            <ScanFace className="w-8 h-8 text-[#03DAC6]" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            Biometria Facial
          </h2>
          <p className="text-sm font-medium text-slate-400 mt-2">
            Autenticação Sincronizada Ativa
          </p>
        </div>

        <div className="space-y-6 relative z-10">
          
          {/* SELEÇÃO */}
          <div className="relative">
            <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1 uppercase">
              SELECIONE O COLABORADOR
            </label>
            <div className="relative">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                disabled={isCameraActive || employees.length === 0}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3.5 text-slate-200 font-medium appearance-none focus:outline-none focus:border-[#03DAC6] focus:ring-1 focus:ring-[#03DAC6] transition-all cursor-pointer disabled:opacity-50 appearance-none"
              >
                <option value="" disabled>Escolha na lista...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id} className="bg-slate-800">
                    {emp.name} {emp.faceDescriptor ? "✅" : "❌"}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
            </div>
          </div>

          {/* VIEWPORT DA CÂMERA */}
          <div className="relative w-full aspect-square bg-slate-900/80 rounded-2xl border border-slate-700 overflow-hidden flex flex-col items-center justify-center group shadow-inner">
            
            {/* Cantos do Scanner */}
            <div className={`absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 rounded-tl-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 rounded-tr-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 rounded-bl-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 rounded-br-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />

            {success ? (
              <div className="flex flex-col items-center text-[#03DAC6] animate-[bounce_0.5s_ease-in-out] z-20">
                <CheckCircle2 className="w-16 h-16 mb-2" />
                <span className="font-bold tracking-wide">Rosto Cadastrado!</span>
              </div>
            ) : !isModelsLoaded ? (
              <div className="flex flex-col items-center text-slate-500 z-20">
                <Loader2 className="w-8 h-8 animate-spin mb-2" />
                <span className="text-xs font-bold uppercase tracking-widest">Carregando IA...</span>
              </div>
            ) : isCameraActive ? (
              <div className="w-full h-full relative">
                <video ref={videoRef} autoPlay muted className="w-full h-full object-cover scale-x-[-1] grayscale-[30%]" />
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none z-10" />
                
                {/* Linha de Scan Animada */}
                <div className={`absolute left-0 w-full h-1 bg-[#03DAC6] shadow-[0_0_20px_#03DAC6] z-10 ${isProcessing ? 'animate-[scan_1.5s_ease-in-out_infinite]' : 'top-1/2 -translate-y-1/2 opacity-40'}`} />
                
                {status && (
                  <div className="absolute bottom-4 left-4 right-4 bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold uppercase tracking-widest py-2 px-4 rounded-xl text-center border border-white/10 z-30">
                    {status}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center text-slate-500 transition-colors group-hover:text-slate-400 z-20">
                <Camera className="w-12 h-12 mb-3 opacity-30" />
                <span className="text-sm font-medium">Câmera inativa</span>
              </div>
            )}
          </div>

          {/* BOTÕES */}
          <div className="flex gap-3">
            {!isCameraActive ? (
              <button
                disabled={!selectedEmpId || !isModelsLoaded}
                onClick={toggleCamera}
                className="w-full py-4 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-xl tracking-wide shadow-[0_0_20px_rgba(3,218,198,0.2)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Camera className="w-5 h-5" />
                LIGAR CÂMERA
              </button>
            ) : (
              <>
                <button
                  disabled={isProcessing}
                  onClick={toggleCamera}
                  className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl tracking-wide transition-all disabled:opacity-50"
                >
                  FECHAR
                </button>
                <button
                  disabled={isProcessing}
                  onClick={captureAndSave}
                  className="flex-[2] py-4 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-xl tracking-wide shadow-[0_0_20px_rgba(3,218,198,0.2)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isProcessing ? <Loader2 className="animate-spin w-5 h-5" /> : <ScanFace className="w-5 h-5" />}
                  {isProcessing ? "ANALISANDO..." : "ESCANEAR ROSTO"}
                </button>
              </>
            )}
          </div>

        </div>
      </div>

      <style>{`
        @keyframes scan {
          0% { top: 0; opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}