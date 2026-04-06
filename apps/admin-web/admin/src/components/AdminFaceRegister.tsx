import { useState, useEffect, useRef } from "react";
import * as faceapi from "face-api.js";
import { Camera, CheckCircle, RefreshCw, Save, ScanFace, X } from "lucide-react";

interface Employee {
  id: string;
  name: string;
  email: string;
  faceDescriptor: string | null;
}

export default function AdminFaceRegister() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState("Selecione um colaborador");
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);

  // 1. CARREGAR DADOS E MODELOS
  const fetchEmployees = async () => {
    try {
      const res = await fetch("http://localhost:3333/employees");
      const data = await res.json();
      setEmployees(data);
    } catch (err) {
      console.error("Erro ao buscar funcionários:", err);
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
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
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
        const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setStatus("Posicione o rosto e clique em Capturar");
        }
      } catch {
        setStatus("Erro ao acessar câmera.");
        setIsCameraActive(false);
      }
    }
  };

  // 3. EFEITO DE HUD (MALHA FACIAL)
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
              new faceapi.TinyFaceDetectorOptions()
            ).withFaceLandmarks();

            const ctx = canvas.getContext("2d");
            ctx?.clearRect(0, 0, canvas.width, canvas.height);

            if (detection) {
              const resizedDetection = faceapi.resizeResults(detection, displaySize);
              
              const drawOptions = { lineColor: '#ef4444', lineWidth: 2 };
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

  // 4. CAPTURAR E SALVAR
  const captureAndSave = async () => {
    if (!videoRef.current || !selectedEmpId) return;
    
    setIsProcessing(true);
    setStatus("Analisando biometria...");

    // Tira a "foto" lógica do momento exato
    const detection = await faceapi.detectSingleFace(
      videoRef.current,
      new faceapi.TinyFaceDetectorOptions()
    ).withFaceLandmarks().withFaceDescriptor();

    if (!detection) {
      setStatus("Nenhum rosto claro detectado. Tente novamente.");
      setIsProcessing(false);
      return;
    }

    try {
      setStatus("Salvando no banco de dados...");
      const response = await fetch(`http://localhost:3333/employees/${selectedEmpId}/face`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceDescriptor: Array.from(detection.descriptor) }),
      });

      if (response.ok) {
        setStatus("Biometria cadastrada com sucesso!");
        fetchEmployees(); // Atualiza a lista para mostrar o check verde
        setTimeout(() => {
          toggleCamera();
          setSelectedEmpId("");
          setStatus("Selecione um colaborador");
        }, 2000);
      } else {
        setStatus("Erro ao salvar biometria.");
      }
    } catch {
      setStatus("Erro de conexão com o servidor.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-200 h-fit space-y-6">
      
      {/* SELEÇÃO DE COLABORADOR */}
      <div className="space-y-3">
        <div className="flex justify-between items-end">
          <label className="text-sm font-bold text-slate-700">Selecione o Colaborador</label>
          <button 
            onClick={fetchEmployees}
            className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 hover:text-red-600 uppercase tracking-widest transition-colors"
          >
            <RefreshCw size={12} /> Atualizar Lista
          </button>
        </div>
        
        <select
          value={selectedEmpId}
          onChange={(e) => {
            setSelectedEmpId(e.target.value);
            if (isCameraActive) toggleCamera(); // Desliga a câmera se trocar de pessoa
          }}
          disabled={isCameraActive}
          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/5 font-medium text-slate-700 disabled:opacity-50 appearance-none"
        >
          <option value="">-- Escolha um nome --</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.name} {emp.faceDescriptor ? "(✅ Biometria Ativa)" : "(❌ Sem Biometria)"}
            </option>
          ))}
        </select>
      </div>

      {/* ÁREA DA CÂMERA */}
      <div className="relative w-full aspect-[4/3] bg-slate-900 rounded-3xl overflow-hidden border border-slate-200 shadow-inner">
        {!isModelsLoaded ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 gap-3">
            <RefreshCw className="animate-spin" size={24} />
            <span className="text-xs font-bold uppercase tracking-widest">Carregando IA...</span>
          </div>
        ) : isCameraActive ? (
          <>
            <video ref={videoRef} autoPlay muted className="absolute inset-0 w-full h-full object-cover scale-x-[-1]" />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none" />
            
            {/* Status na Câmera */}
            <div className="absolute top-4 left-4 right-4 bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold uppercase tracking-widest py-2 px-4 rounded-xl text-center border border-white/10">
              {status}
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 gap-3 bg-slate-100">
            <ScanFace size={48} strokeWidth={1.5} className="opacity-50" />
            <span className="text-xs font-bold uppercase tracking-widest opacity-50">Câmera Desligada</span>
          </div>
        )}
      </div>

      {/* BOTÕES DE AÇÃO */}
      <div className="flex gap-4">
        <button
          onClick={toggleCamera}
          disabled={!selectedEmpId || !isModelsLoaded || isProcessing}
          className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl font-black uppercase tracking-widest text-xs transition-all disabled:opacity-50 ${
            isCameraActive 
              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' 
              : 'bg-slate-900 text-white hover:bg-slate-800 shadow-lg shadow-slate-200'
          }`}
        >
          {isCameraActive ? <><X size={16} /> Cancelar</> : <><Camera size={16} /> Ligar Câmera</>}
        </button>

        {isCameraActive && (
          <button
            onClick={captureAndSave}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl font-black uppercase tracking-widest text-xs bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/20 disabled:opacity-50 transition-all"
          >
            {isProcessing ? <RefreshCw className="animate-spin" size={16} /> : <Save size={16} />}
            {isProcessing ? 'Processando' : 'Capturar Face'}
          </button>
        )}
      </div>

      {/* FEEDBACK DE SUCESSO INFERIOR */}
      {status === "Biometria cadastrada com sucesso!" && (
        <div className="flex items-center justify-center gap-2 text-green-600 bg-green-50 p-4 rounded-2xl border border-green-100 animate-in zoom-in">
          <CheckCircle size={20} />
          <span className="text-sm font-bold">{status}</span>
        </div>
      )}
    </div>
  );
}