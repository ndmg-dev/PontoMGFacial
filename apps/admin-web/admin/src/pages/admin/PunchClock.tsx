import { useState, useEffect, useRef } from "react";
import { Camera, Clock, CheckCircle, AlertCircle, ScanFace, ShieldCheck } from "lucide-react";
import { API_URL } from "../../config";

export default function PunchClock() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(new Date());
  const [status, setStatus] = useState<"idle" | "scanning" | "success" | "error">("idle");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    const setupCam = async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) videoRef.current.srcObject = s;
      } catch { setStatus("error"); }
    };
    setupCam();
    return () => clearInterval(timer);
  }, []);

  const handlePunch = async () => {
    setStatus("scanning");
    setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/punch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeId: 1, recordType: "ENTRADA", ipAddress: "127.0.0.1" })
        });
        const data = await res.json();
        if (res.ok) {
          setMsg(data.name);
          setStatus("success");
          setTimeout(() => setStatus("idle"), 3000);
        } else { setStatus("error"); }
      } catch { setStatus("error"); }
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white font-sans">
      <div className="mb-10 text-center">
        <h1 className="text-8xl font-black tracking-tighter tabular-nums mb-2">
          {time.toLocaleTimeString('pt-BR')}
        </h1>
        <div className="flex items-center justify-center gap-2 text-slate-500 font-bold uppercase tracking-widest text-sm">
          <ShieldCheck size={16} className="text-red-600" /> Sistema de Presença Biométrico
        </div>
      </div>

      <div className="relative w-full max-w-2xl aspect-video bg-slate-900 rounded-[50px] overflow-hidden border-[12px] border-slate-800 shadow-2xl">
        <video ref={videoRef} autoPlay muted className="w-full h-full object-cover" />
        
        {status === "idle" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <ScanFace size={80} className="text-white/30 animate-pulse" />
          </div>
        )}

        {status === "scanning" && (
          <div className="absolute inset-0 border-t-4 border-red-500 shadow-[0_0_40px_red] animate-bounce" />
        )}

        {status === "success" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-green-600/90 backdrop-blur-md animate-in fade-in zoom-in">
            <CheckCircle size={100} className="mb-4" />
            <h2 className="text-4xl font-black uppercase italic">Confirmado!</h2>
            <p className="text-xl font-bold opacity-80">{msg}</p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/90">
            <AlertCircle size={80} />
            <p className="font-bold mt-4">ERRO NA CÂMERA OU SERVIDOR</p>
          </div>
        )}
      </div>

      <button 
        onClick={handlePunch}
        disabled={status !== "idle"}
        className="mt-10 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 px-12 py-6 rounded-3xl font-black uppercase tracking-widest text-xl transition-all flex items-center gap-4 shadow-lg shadow-red-900/20"
      >
        <Camera size={28} /> {status === "scanning" ? "Analisando..." : "Bater Ponto"}
      </button>

      <div className="mt-8 flex items-center gap-2 text-slate-600 font-bold text-xs uppercase">
        <Clock size={14} /> Registro oficial PONTO MG • {time.toLocaleDateString()}
      </div>
    </div>
  );
}