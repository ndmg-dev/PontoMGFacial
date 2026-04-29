import { useState, useEffect, useRef } from "react";
import { ScanFace, Camera, ChevronDown, CheckCircle2, Loader2 } from "lucide-react";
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
  const [status, setStatus] = useState("Selecione um colaborador");
  const [success, setSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  // 1. CARREGAR DADOS
  const fetchEmployees = async () => {
    try {
      const res = await fetchApi("/api/employees");
      if (res.ok) {
        const data: Employee[] = await res.json();
        setEmployees(data);
      }
    } catch (err) {
      console.error("Erro ao buscar funcionários:", err);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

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
      if (!selectedEmpId) return;
      setIsCameraActive(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setStatus("Posicione o rosto");
        }
      } catch {
        setStatus("Erro na câmera");
        setIsCameraActive(false);
      }
    }
  };

  const captureAndSave = async () => {
    if (!videoRef.current || !selectedEmpId) return;
    
    setIsProcessing(true);
    setStatus("Processando biometria...");

    try {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Erro ao criar imagem");
      
      ctx.drawImage(videoRef.current, 0, 0);
      const imageBase64 = canvas.toDataURL("image/jpeg", 0.9);

      const response = await fetchApi(`/api/employees/${selectedEmpId}/face`, {
        method: "PATCH",
        body: JSON.stringify({ image_base64: imageBase64 }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setStatus("Biometria salva!");
        fetchEmployees();
        setTimeout(() => {
          setSuccess(false);
          toggleCamera();
          setSelectedEmpId("");
          setStatus("Selecione um colaborador");
        }, 2000);
      } else {
        setStatus(`Erro: ${data.error || "Rosto não detectado"}`);
      }
    } catch (err: any) {
      setStatus("Erro de conexão");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full p-4">
      <div className="w-full max-w-md bg-slate-900/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden">
        
        <div className="flex flex-col items-center mb-8 relative z-10 text-center">
          <div className="w-16 h-16 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#03DAC6]/20">
            <ScanFace className="w-8 h-8 text-[#03DAC6]" />
          </div>
          <h2 className="text-2xl font-black text-white">Cadastro Biométrico</h2>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest font-bold">Processamento em Nuvem Ativo</p>
        </div>

        <div className="space-y-6 relative z-10">
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 ml-1">COLABORADOR</label>
            <div className="relative">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                disabled={isCameraActive}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-4 text-white font-bold appearance-none outline-none focus:border-[#03DAC6] transition-all"
              >
                <option value="">Selecione na lista...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.name} {emp.faceDescriptor ? "✅" : "❌"}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            </div>
          </div>

          <div className="relative w-full aspect-square bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 flex items-center justify-center group">
             {isCameraActive ? (
               <video ref={videoRef} autoPlay muted className="w-full h-full object-cover scale-x-[-1]" />
             ) : (
               <div className="flex flex-col items-center text-slate-700">
                  <Camera className="w-12 h-12 mb-2 opacity-20" />
                  <span className="text-xs font-black uppercase tracking-widest">Aguardando Câmera</span>
               </div>
             )}
             
             {isProcessing && (
               <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-[#03DAC6]">
                  <Loader2 className="w-10 h-10 animate-spin mb-4" />
                  <span className="text-xs font-black uppercase tracking-widest animate-pulse">{status}</span>
               </div>
             )}

             {success && (
               <div className="absolute inset-0 bg-[#03DAC6] flex flex-col items-center justify-center text-slate-950 text-center p-6 animate-in zoom-in duration-300">
                  <CheckCircle2 size={60} className="mb-4" />
                  <span className="text-xl font-black uppercase">Cadastro Concluído!</span>
               </div>
             )}

             {/* Cantos decorativos */}
             <div className="absolute top-6 left-6 w-8 h-8 border-t-2 border-l-2 border-[#03DAC6]/20 rounded-tl-xl" />
             <div className="absolute top-6 right-6 w-8 h-8 border-t-2 border-r-2 border-[#03DAC6]/20 rounded-tr-xl" />
             <div className="absolute bottom-6 left-6 w-8 h-8 border-b-2 border-l-2 border-[#03DAC6]/20 rounded-bl-xl" />
             <div className="absolute bottom-6 right-6 w-8 h-8 border-b-2 border-r-2 border-[#03DAC6]/20 rounded-br-xl" />
          </div>

          <div className="flex gap-3">
             {!isCameraActive ? (
               <button 
                 onClick={toggleCamera} 
                 disabled={!selectedEmpId} 
                 className="w-full py-4 bg-[#03DAC6] text-slate-950 font-black rounded-2xl shadow-lg shadow-[#03DAC6]/20 hover:scale-[1.02] active:scale-95 transition-all"
               >
                 INICIAR CAPTURA
               </button>
             ) : (
               <>
                 <button onClick={toggleCamera} className="flex-1 py-4 bg-slate-800 text-white font-bold rounded-2xl">VOLTAR</button>
                 <button 
                    onClick={captureAndSave} 
                    disabled={isProcessing} 
                    className="flex-[2] py-4 bg-[#03DAC6] text-slate-950 font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-[#03DAC6]/20"
                 >
                   <ScanFace className="w-5 h-5" /> ESCANEAR AGORA
                 </button>
               </>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}