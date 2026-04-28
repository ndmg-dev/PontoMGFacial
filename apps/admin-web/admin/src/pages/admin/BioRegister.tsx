import { useState, useEffect, useRef, useMemo } from "react";
import { ScanFace, Camera, ChevronDown, CheckCircle2, Loader2 } from "lucide-react";
import { Human } from "@vladmandic/human";

import { API_URL, fetchApi } from "../../config";

interface Employee {
  id: string;
  name: string;
  position: string | null;
  faceDescriptor: string | null;
}

export default function BioRegister() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [success, setSuccess] = useState(false);

  // Referência para o elemento de vídeo HTML
  const videoRef = useRef<HTMLVideoElement>(null);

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

  // Carrega modelos do Human
  useEffect(() => {
    const loadModels = async () => {
      try {
        if (human.tf && human.tf.setBackend) {
          await human.tf.setBackend('webgl');
          await (human.tf as any).ready();
        }
        await human.load();
        await human.warmup();
        setModelsLoaded(true);
      } catch (err) {
        console.error("Erro ao carregar modelos do Human:", err);
      }
    };
    loadModels();
  }, [human]);

  // Busca funcionários
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await fetchApi("/api/employees");
        const data: Employee[] = await res.json();
        const withoutFace = data.filter(emp => !emp.faceDescriptor);
        setEmployees(withoutFace);
      } catch (error) {
        console.error("Erro ao carregar funcionários:", error);
      }
    };
    fetchEmployees();
  }, [success]);

  // Efeito para Ligar/Desligar a Câmera
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Erro ao acessar webcam:", err);
        alert("Não foi possível acessar a câmera.");
        setIsCameraActive(false);
      }
    };

    if (isCameraActive) {
      startCamera();
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
        const currentStream = videoRef.current.srcObject as MediaStream;
        currentStream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isCameraActive]);

  const handleRegisterFace = async () => {
    if (!selectedUserId || !videoRef.current) return;
    setIsScanning(true);

    try {
      const result = await human.detect(videoRef.current);

      if (!result || !Array.isArray(result.face) || result.face.length === 0) {
        alert("Rosto não detectado. Posicione-se melhor e tente novamente.");
        setIsScanning(false);
        return;
      }

      const face = result.face[0];
      if (!face.embedding) {
        alert("Falha ao gerar mapa facial. Tente novamente.");
        setIsScanning(false);
        return;
      }

      const res = await fetchApi(`/api/employees/${selectedUserId}/face`, {
        method: "PATCH",
        body: JSON.stringify({ faceDescriptor: Array.from(face.embedding as any) }),
      });

      if (res.ok) {
        setIsScanning(false);
        setIsCameraActive(false);
        setSuccess(true);
        setSelectedUserId("");
        setTimeout(() => setSuccess(false), 3000);
      } else {
        alert("Erro ao salvar biometria.");
        setIsScanning(false);
      }
    } catch (error) {
      console.error("Erro no cadastro:", error);
      setIsScanning(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full relative">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#03DAC6]/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="w-full max-w-md bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-[0_0_40px_rgba(0,0,0,0.3)] relative overflow-hidden">
        
        <div className="flex flex-col items-center mb-8 text-center relative z-10">
          <div className="w-16 h-16 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#03DAC6]/20 shadow-[0_0_15px_rgba(3,218,198,0.15)]">
            <ScanFace className="w-8 h-8 text-[#03DAC6]" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">Cadastro Biométrico</h2>
          <p className="text-sm font-medium text-slate-400 mt-2">
            Vincule a biometria facial a um colaborador
          </p>
        </div>

        <div className="space-y-6 relative z-10">
          
          <div className="relative">
            <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">
              SELECIONE O COLABORADOR
            </label>
            <div className="relative">
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                disabled={isCameraActive || employees.length === 0}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3.5 text-slate-200 font-medium appearance-none focus:outline-none focus:border-[#03DAC6] focus:ring-1 focus:ring-[#03DAC6] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="" disabled>
                  {employees.length === 0 ? "Nenhum colaborador pendente" : "Escolha na lista..."}
                </option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id} className="bg-slate-800">
                    {emp.name} {emp.position ? `- ${emp.position}` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
            </div>
          </div>

          <div className="relative w-full aspect-square bg-slate-900/80 rounded-2xl border border-slate-700 overflow-hidden flex flex-col items-center justify-center group shadow-inner">
            
            <div className={`absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 rounded-tl-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 rounded-tr-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 rounded-bl-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />
            <div className={`absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 rounded-br-lg transition-all duration-500 z-20 ${isCameraActive ? 'border-[#03DAC6] opacity-100' : 'border-slate-600 opacity-50'}`} />

            {success ? (
              <div className="flex flex-col items-center text-[#03DAC6] animate-[bounce_0.5s_ease-in-out] z-20">
                <CheckCircle2 className="w-16 h-16 mb-2" />
                <span className="font-bold tracking-wide">Rosto Salvo!</span>
              </div>
            ) : isCameraActive ? (
              <div className="w-full h-full relative">
                {/* O VÍDEO REAL DA SUA CÂMERA AQUI */}
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover grayscale-[30%]"
                />
                
                {/* Sobreposição de escaneamento */}
                {isScanning && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/70 backdrop-blur-sm z-10">
                    <Loader2 className="w-10 h-10 text-[#03DAC6] animate-spin mb-3" />
                    <span className="text-[#03DAC6] font-mono text-sm font-bold tracking-widest">MAPEANDO ROSTO...</span>
                  </div>
                )}
                <div className={`absolute left-0 w-full h-1 bg-[#03DAC6] shadow-[0_0_20px_#03DAC6] z-10 ${isScanning ? 'animate-[scan_1.5s_ease-in-out_infinite]' : 'top-1/2 -translate-y-1/2 opacity-40'}`} />
              </div>
            ) : (
              <div className="flex flex-col items-center text-slate-500 transition-colors group-hover:text-slate-400 z-20">
                <Camera className="w-12 h-12 mb-3 opacity-30" />
                <span className="text-sm font-medium">Câmera inativa</span>
              </div>
            )}
          </div>

          {!isCameraActive ? (
            <button
              disabled={!selectedUserId}
              onClick={() => setIsCameraActive(true)}
              className="w-full py-4 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-xl tracking-wide shadow-[0_0_20px_rgba(3,218,198,0.2)] hover:shadow-[0_0_30px_rgba(3,218,198,0.4)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#03DAC6]"
            >
              <Camera className="w-5 h-5" />
              LIGAR CÂMERA
            </button>
          ) : (
            <div className="flex gap-3">
              <button
                disabled={isScanning}
                onClick={() => setIsCameraActive(false)}
                className="flex-1 py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl tracking-wide transition-all disabled:opacity-50"
              >
                CANCELAR
              </button>
              <button
                disabled={isScanning}
                onClick={handleRegisterFace}
                className="flex-[2] py-4 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-xl tracking-wide shadow-[0_0_20px_rgba(3,218,198,0.2)] hover:shadow-[0_0_30px_rgba(3,218,198,0.4)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isScanning ? "PROCESSANDO..." : "ESCANEAR ROSTO"}
              </button>
            </div>
          )}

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