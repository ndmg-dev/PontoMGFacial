import { useState, useEffect, useRef } from "react";
import * as faceapi from "face-api.js";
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
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [status, setStatus] = useState("Selecione um colaborador");
  const [success, setSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  // 1. CARREGAR DADOS E MODELOS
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

    const loadModels = async () => {
      try {
        const MODEL_URL = "/models";
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setIsModelsLoaded(true);
      } catch (err) {
        console.error("Erro ao carregar modelos:", err);
      }
    };
    loadModels();
  }, []);

  const toggleCamera = async () => {
    if (isCameraActive) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      setIsCameraActive(false);
    } else {
      if (!selectedEmpId) return;
      setIsCameraActive(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        setIsCameraActive(false);
      }
    }
  };

  const captureAndSave = async () => {
    if (!videoRef.current || !selectedEmpId) return;
    
    setIsProcessing(true);
    setStatus("Analisando rosto...");

    const result = await faceapi
      .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!result) {
      setStatus("Rosto não detectado. Tente novamente.");
      setIsProcessing(false);
      return;
    }

    try {
      setStatus("Salvando biometria...");
      const response = await fetchApi(`/api/employees/${selectedEmpId}/face`, {
        method: "PATCH",
        body: JSON.stringify({ faceDescriptor: Array.from(result.descriptor) }),
      });

      if (response.ok) {
        setSuccess(true);
        setStatus("Sucesso!");
        fetchEmployees();
        setTimeout(() => {
          setSuccess(false);
          toggleCamera();
          setSelectedEmpId("");
          setStatus("Selecione um colaborador");
        }, 2000);
      } else {
        setStatus("Erro ao salvar.");
      }
    } catch {
      setStatus("Erro de conexão.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <ScanFace className="w-10 h-10 text-[#03DAC6] mb-4" />
          <h2 className="text-2xl font-black text-white">Cadastrar Biometria</h2>
        </div>

        <div className="space-y-6">
          <select
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            disabled={isCameraActive}
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-4 text-white font-bold outline-none"
          >
            <option value="">Escolha um colaborador...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name} {emp.faceDescriptor ? "✅" : "❌"}</option>
            ))}
          </select>

          <div className="relative w-full aspect-square bg-black rounded-3xl overflow-hidden border-2 border-slate-800 flex items-center justify-center">
             {isCameraActive ? (
               <video ref={videoRef} autoPlay muted className="w-full h-full object-cover scale-x-[-1]" />
             ) : (
               <Camera className="w-12 h-12 text-slate-700" />
             )}
             {isProcessing && <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-[#03DAC6] font-bold">{status}</div>}
             {success && <div className="absolute inset-0 bg-emerald-500/90 flex items-center justify-center text-white font-bold text-2xl">SUCESSO!</div>}
          </div>

          <div className="flex gap-3">
             {!isCameraActive ? (
               <button onClick={toggleCamera} disabled={!selectedEmpId || !isModelsLoaded} className="w-full py-4 bg-[#03DAC6] text-slate-950 font-black rounded-2xl">LIGAR CÂMERA</button>
             ) : (
               <>
                 <button onClick={toggleCamera} className="flex-1 py-4 bg-slate-800 text-white font-bold rounded-2xl">CANCELAR</button>
                 <button onClick={captureAndSave} disabled={isProcessing} className="flex-[2] py-4 bg-[#03DAC6] text-slate-950 font-black rounded-2xl flex items-center justify-center gap-2">
                   {isProcessing ? <Loader2 className="animate-spin" /> : <ScanFace />} ESCANEAR
                 </button>
               </>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}