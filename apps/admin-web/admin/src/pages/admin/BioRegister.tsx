import React, { useState, useEffect, useRef } from "react";
import * as faceapi from "@vladmandic/face-api";
import { Camera, UserCheck, RefreshCw, ShieldCheck, Loader2 } from "lucide-react";

interface Employee {
  id: string;
  name: string;
}

export default function BioRegister() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [status, setStatus] = useState<"idle" | "scanning" | "loading" | "success" | "error">("idle");

  // USAR O IP DA REDE PARA NÃO DAR 404
  const API_URL = "http://10.0.0.232:3333";

  useEffect(() => {
    const loadModelsAndData = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
          faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
        ]);
        const res = await fetch(`${API_URL}/employees`);
        setEmployees(await res.json());
      } catch (e) {
        console.error("Erro ao carregar modelos/dados", e);
      }
    };
    loadModelsAndData();
  }, []);

  const startCamera = async () => {
    if (!selectedUser) return alert("Selecione um colaborador!");
    setStatus("scanning");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      setStatus("error");
    }
  };

  const handleCaptureFace = async () => {
    if (!videoRef.current || !selectedUser) return;
    setStatus("loading");

    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        alert("Rosto não detectado!");
        setStatus("scanning");
        return;
      }

      const res = await fetch(`${API_URL}/api/employees/face`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: selectedUser,
          faceDescriptor: Array.from(detection.descriptor)
        }),
      });

      if (res.ok) {
        setStatus("success");
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(t => t.stop());
      } else {
        alert("Erro ao salvar no banco!");
        setStatus("scanning");
      }
    } catch  {
      setStatus("error");
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-200">
        <h3 className="text-xl font-black flex items-center gap-2 mb-6">
          <ShieldCheck className="text-red-600" /> Cadastro Biométrico
        </h3>
        
        <select 
          onChange={(e) => setSelectedUser(e.target.value)}
          className="w-full p-4 bg-slate-50 border rounded-2xl font-bold mb-6"
        >
          <option value="">Selecione o Colaborador...</option>
          {employees.map(emp => (
            <option key={emp.id} value={emp.id}>{emp.name}</option>
          ))}
        </select>

        <div className="relative aspect-video bg-slate-900 rounded-[32px] overflow-hidden shadow-inner flex items-center justify-center">
          {status === "scanning" || status === "loading" || status === "success" ? (
            <video ref={videoRef} autoPlay muted className={`w-full h-full object-cover ${status === 'success' ? 'opacity-20' : ''}`} />
          ) : (
            <Camera size={48} className="text-slate-700" />
          )}

          {status === "success" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-green-500 animate-in zoom-in">
              <UserCheck size={80} />
              <p className="font-black uppercase mt-4">Rosto Mapeado!</p>
            </div>
          )}
        </div>

        <div className="mt-8 flex gap-4">
          {status === "idle" || status === "error" ? (
            <button onClick={startCamera} className="flex-1 bg-slate-900 text-white font-black py-4 rounded-2xl">
              Abrir Câmera
            </button>
          ) : status === "scanning" ? (
            <button onClick={handleCaptureFace} className="flex-1 bg-red-600 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2">
              <RefreshCw size={20} /> Mapear Agora
            </button>
          ) : status === "loading" ? (
            <button disabled className="flex-1 bg-slate-200 text-slate-400 font-black py-4 rounded-2xl flex items-center justify-center gap-2">
              <Loader2 className="animate-spin" /> Processando...
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}