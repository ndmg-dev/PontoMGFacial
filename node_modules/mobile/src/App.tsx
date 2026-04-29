import { useState, useEffect, useRef } from 'react';
import { Camera, MapPin, Wifi, Shield, RefreshCw, CheckCircle2, XCircle, AlertTriangle, ScanLine } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'SCANNING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [message, setMessage] = useState('Pressione para iniciar');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceDetectionRef = useRef<FaceDetection | null>(null);
  const isLocked = useRef(false);

  // 1. INICIALIZAÇÃO MEDIAPIPE (EXTREMAMENTE ESTÁVEL)
  useEffect(() => {
    if (isConfiguring) return;

    const faceDetection = new FaceDetection({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
    });

    faceDetection.setOptions({
      model: 'short', // 'short' é melhor para câmeras de celular (até 2 metros)
      minDetectionConfidence: 0.7
    });

    faceDetection.onResults((results) => {
      if (results.detections.length > 0 && !isLocked.current) {
        handleFaceDetected();
      }
    });

    faceDetectionRef.current = faceDetection;

    if (videoRef.current) {
      const camera = new cam.Camera(videoRef.current, {
        onFrame: async () => {
          if (faceDetectionRef.current) {
            await faceDetectionRef.current.send({ image: videoRef.current! });
          }
        },
        width: 640,
        height: 480
      });
      camera.start();
    }

    return () => {
      faceDetection.close();
    };
  }, [isConfiguring]);

  const handleFaceDetected = async () => {
    if (isLocked.current) return;
    isLocked.current = true;
    
    setStatus('RECOGNIZING');
    setMessage('Autenticando...');

    try {
      // Captura o frame atual do vídeo
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current?.videoWidth || 640;
      canvas.height = videoRef.current?.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx && videoRef.current) {
        ctx.drawImage(videoRef.current, 0, 0);
        const imageBase64 = canvas.toDataURL('image/jpeg', 0.8);

        // Pega Geolocalização
        let coords = { lat: 0, lng: 0 };
        try {
          const pos: any = await new Promise((res, rej) => 
            navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
          );
          coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch {
          console.warn("GPS falhou, continuando...");
        }

        const response = await fetch(`${API_URL}/api/checkin`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-tenant-id': companyId
          },
          body: JSON.stringify({
            image_base64: imageBase64,
            latitude: coords.lat,
            longitude: coords.lng,
            timestamp: new Date().toISOString()
          })
        });

        const data = await response.json();

        if (response.ok) {
          setEmployeeName(data.message.replace('Reconhecido: ', ''));
          setPunchType(data.type);
          setStatus('SUCCESS');
          setMessage('Ponto Registrado!');
          
          setTimeout(() => {
            setStatus('IDLE');
            setMessage('Aproxime o rosto');
            isLocked.current = false;
          }, 4000);
        } else {
          throw new Error(data.error || 'Erro desconhecido');
        }
      }
    } catch (err: any) {
      setStatus('ERROR');
      setMessage(err.message);
      setTimeout(() => {
        setStatus('IDLE');
        setMessage('Tente novamente');
        isLocked.current = false;
      }, 3000);
    }
  };

  if (isConfiguring) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center mb-4 border border-[#03DAC6]/20">
              <Shield className="w-8 h-8 text-[#03DAC6]" />
            </div>
            <h1 className="text-2xl font-black text-white">Configuração Kiosk</h1>
            <p className="text-slate-400 text-sm mt-1">Identificador da Empresa</p>
          </div>
          
          <input 
            type="text" 
            placeholder="ID da Empresa"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-6 py-4 text-white font-bold mb-6 focus:border-[#03DAC6] outline-none transition-all"
          />
          
          <button 
            onClick={() => {
              localStorage.setItem('ponto_mg_company_id', companyId);
              setIsConfiguring(false);
            }}
            className="w-full bg-[#03DAC6] text-slate-950 font-black py-4 rounded-2xl shadow-lg shadow-[#03DAC6]/20 active:scale-95 transition-all"
          >
            CONFIRMAR VÍNCULO
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 font-sans overflow-hidden">
      
      {/* HUD SUPERIOR */}
      <div className="fixed top-8 left-0 right-0 px-6 flex justify-between items-center z-50">
        <div className="bg-slate-900/80 backdrop-blur-md border border-white/10 px-4 py-2 rounded-full flex items-center gap-2">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-[10px] font-black text-white tracking-widest uppercase">Bio-Sync V5.0</span>
        </div>
        <button onClick={() => setIsConfiguring(true)} className="w-10 h-10 bg-slate-900/80 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 text-slate-400">
          <RefreshCw size={18} />
        </button>
      </div>

      {/* VIEWPORT PRINCIPAL */}
      <div className="relative w-full max-w-sm aspect-[3/4] rounded-[3rem] overflow-hidden border-[6px] border-slate-900 shadow-2xl bg-black">
        
        {/* CAMERA FEED */}
        <video 
          ref={videoRef} 
          className={`w-full h-full object-cover transition-all duration-700 ${status === 'SUCCESS' ? 'scale-110 blur-sm' : ''}`}
          playsInline
          muted
        />

        {/* HUD DE ESCANEAMENTO */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Cantos */}
          <div className="absolute top-12 left-12 w-12 h-12 border-t-4 border-l-4 border-[#03DAC6] rounded-tl-2xl opacity-40" />
          <div className="absolute top-12 right-12 w-12 h-12 border-t-4 border-r-4 border-[#03DAC6] rounded-tr-2xl opacity-40" />
          <div className="absolute bottom-12 left-12 w-12 h-12 border-b-4 border-l-4 border-[#03DAC6] rounded-bl-2xl opacity-40" />
          <div className="absolute bottom-12 right-12 w-12 h-12 border-b-4 border-r-4 border-[#03DAC6] rounded-br-2xl opacity-40" />

          {/* Linha de Scan */}
          {status === 'IDLE' && (
            <div className="absolute inset-0 flex items-center justify-center">
               <div className="w-full h-[2px] bg-[#03DAC6]/40 shadow-[0_0_20px_#03DAC6] animate-[scan_3s_infinite_ease-in-out]" />
            </div>
          )}
        </div>

        {/* OVERLAYS DE STATUS */}
        {status === 'SUCCESS' && (
          <div className="absolute inset-0 bg-emerald-500/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-8 text-center animate-in fade-in zoom-in duration-300">
            <CheckCircle2 size={80} className="mb-4" />
            <h2 className="text-3xl font-black mb-2 leading-tight uppercase tracking-tighter">{employeeName}</h2>
            <div className="bg-white/20 px-4 py-1 rounded-full text-xs font-black uppercase mb-6">{punchType} REGISTRADA</div>
            <p className="text-sm font-bold opacity-80 uppercase tracking-widest">Pode retornar ao trabalho</p>
          </div>
        )}

        {status === 'ERROR' && (
          <div className="absolute inset-0 bg-rose-500/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-8 text-center">
            <XCircle size={80} className="mb-4" />
            <h2 className="text-2xl font-black mb-2 uppercase">Falha na Biometria</h2>
            <p className="text-sm font-bold opacity-80 uppercase tracking-widest">{message}</p>
          </div>
        )}

        {status === 'RECOGNIZING' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white">
            <div className="relative">
              <RefreshCw size={60} className="animate-spin text-[#03DAC6]" />
              <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black uppercase">IA</div>
            </div>
            <p className="mt-4 text-xs font-black uppercase tracking-[0.3em] text-[#03DAC6]">Processando...</p>
          </div>
        )}
      </div>

      {/* BARRA INFERIOR DE MENSAGEM */}
      <div className="mt-8 flex flex-col items-center gap-4">
        <div className={`px-8 py-4 rounded-full border transition-all duration-500 flex items-center gap-3 ${
          status === 'SUCCESS' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 scale-105' :
          status === 'ERROR' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' :
          'bg-slate-900 border-slate-800 text-slate-300'
        }`}>
          {status === 'SUCCESS' ? <CheckCircle2 size={20} /> : <ScanLine size={20} className="animate-pulse" />}
          <span className="text-sm font-black uppercase tracking-widest leading-none translate-y-[1px]">{message}</span>
        </div>
      </div>

      <style>{`
        @keyframes scan {
          0% { transform: translateY(-150px); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateY(150px); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
