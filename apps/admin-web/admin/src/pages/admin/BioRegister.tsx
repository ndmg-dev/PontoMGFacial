import React, { useState, useEffect, useRef } from "react";
import * as faceapi from "@vladmandic/face-api";
import {
  Camera,
  UserCheck,
  RefreshCw,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface Employee {
  id: string;
  name: string;
  hasBiometry: boolean;
}

export default function BioRegister() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [status, setStatus] = useState<
    "idle" | "scanning" | "loading" | "success" | "error"
  >("idle");

  const API_URL = "http://10.0.0.232:3333";

  // Função para carregar os dados do banco
  const fetchEmployees = async () => {
    try {
      const res = await fetch(`${API_URL}/employees`);
      const data = await res.json();
      setEmployees(data);
    } catch (e) {
      console.error("Erro ao buscar funcionários", e);
    }
  };

  useEffect(() => {
    const loadModelsAndData = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
          faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
        ]);
        await fetchEmployees();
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
        .detectSingleFace(
          videoRef.current,
          new faceapi.TinyFaceDetectorOptions(),
        )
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
          faceDescriptor: Array.from(detection.descriptor),
        }),
      });

      if (res.ok) {
        setStatus("success");
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
        await fetchEmployees(); // Atualiza a lista para o ✅ aparecer
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  };

  // Identifica se o usuário selecionado já tem biometria
  const selectedEmployeeData = employees.find(
    (e) => String(e.id) === String(selectedUser),
  );

  return (
    <div className="max-w-md mx-auto p-4">
      <div className="bg-white p-6 rounded-[32px] shadow-lg border border-slate-100 flex flex-col items-center">
        <header className="flex flex-col items-center mb-6">
          <ShieldCheck className="text-red-600 mb-2" size={32} />
          <h3 className="text-xl font-black text-slate-800">
            Cadastro Biométrico
          </h3>
        </header>

        <div className="w-full space-y-4 mb-6">
          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className={`w-full p-4 border-2 rounded-2xl font-bold transition-all outline-none ${
              selectedEmployeeData?.hasBiometry
                ? "border-green-500 bg-green-50 text-green-700"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <option value="">Selecione o Colaborador...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.hasBiometry ? "✅" : "❌"} {emp.name}
              </option>
            ))}
          </select>

          {/* AQUI ESTÁ A CORREÇÃO DO STATUS PENDENTE/CADASTRADO */}
          {selectedUser && (
            <div className="flex items-center justify-center gap-2 font-bold text-sm tracking-tight">
              {selectedEmployeeData?.hasBiometry ? (
                <span className="text-green-600 flex items-center gap-1 uppercase">
                  <CheckCircle2 size={16} /> Biometria Cadastrada
                </span>
              ) : (
                <span className="text-red-600 flex items-center gap-1 uppercase">
                  <XCircle size={16} /> Pendente
                </span>
              )}
            </div>
          )}
        </div>

        <div className="relative w-full aspect-square bg-slate-900 rounded-[40px] overflow-hidden flex items-center justify-center shadow-inner">
          {status === "idle" || status === "error" ? (
            <Camera size={48} className="text-slate-700" />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              muted
              className={`w-full h-full object-cover ${status === "success" ? "opacity-30" : ""}`}
            />
          )}

          {status === "loading" && (
            <div className="absolute inset-0 bg-slate-900/50 flex flex-col items-center justify-center">
              <Loader2 className="animate-spin text-white" size={40} />
            </div>
          )}

          {status === "success" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-green-500">
              <UserCheck size={80} />
              <p className="font-black mt-2">ROSTO SALVO!</p>
            </div>
          )}
        </div>

        <footer className="w-full mt-8">
          <button
            onClick={status === "scanning" ? handleCaptureFace : startCamera}
            disabled={status === "loading"}
            className="w-full bg-slate-900 text-white font-black py-5 rounded-2xl hover:bg-slate-800 transition-all active:scale-95 uppercase tracking-widest disabled:opacity-50"
          >
            {status === "scanning" ? (
              <span className="flex items-center justify-center gap-2">
                <RefreshCw size={20} /> Mapear Agora
              </span>
            ) : status === "loading" ? (
              "Processando..."
            ) : (
              "Abrir Câmera"
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}
