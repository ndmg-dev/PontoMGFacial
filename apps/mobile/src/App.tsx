import { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, XCircle, ScanLine, Shield } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'SCANNING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [message, setMessage] = useState('Aproxime o rosto');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const faceDetectionRef = useRef<FaceDetection | null>(null);
  const isLocked = useRef(false);

  // INICIALIZAÇÃO MEDIAPIPE (EXTREMAMENTE LEVE PARA O CELULAR)
  useEffect(() => {
    if (isConfiguring) return;

    const faceDetection = new FaceDetection({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
    });

    faceDetection.setOptions({
      model: 'short',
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
    if (isLocked.current || !videoRef.current) return;
    isLocked.current = true;
    
    setStatus('RECOGNIZING');
    setMessage('Autenticando...');

    try {
      // Captura o frame atual para enviar ao servidor
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Erro ao preparar imagem");
      
      ctx.drawImage(videoRef.current, 0, 0);
      const imageBase64 = canvas.toDataURL('image/jpeg', 0.8);

      // Pega Geolocalização
      let coords = { lat: 0, lng: 0 };
      try {
        const pos: any = await new Promise((res, rej) => 
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3000 })
        );
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } catch {}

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
        throw new Error(data.error || 'Não reconhecido');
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
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl text-center">
          <Shield className="w-16 h-16 text-[#03DAC6] mx-auto mb-6" />
          <h1 className="text-2xl font-black text-white mb-2">PontoMG Kiosk</h1>
          <p className="text-slate-400 text-sm mb-8">Vínculo de Empresa Ativo</p>
          <input 
            type="text" 
            placeholder="ID da Empresa"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-6 py-4 text-white font-bold mb-6 outline-none focus:border-[#03DAC6]"
          />
          <button 
            onClick={() => {
              localStorage.setItem('ponto_mg_company_id', companyId);
              setIsConfiguring(false);
            }}
            className="w-full bg-[#03DAC6] text-slate-950 font-black py-4 rounded-2xl shadow-lg"
          >
            VINCULAR AGORA
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="relative w-full max-w-sm aspect-[3/4] rounded-[3rem] overflow-hidden border-[6px] border-slate-900 shadow-2xl bg-black">
        <video ref={videoRef} className="w-full h-full object-cover scale-x-[-1]" playsInline muted />
        
        {status === 'SUCCESS' && (
          <div className="absolute inset-0 bg-emerald-500/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-8 text-center animate-in fade-in zoom-in">
            <CheckCircle2 size={80} className="mb-4" />
            <h2 className="text-3xl font-black mb-2 uppercase">{employeeName}</h2>
            <div className="bg-white/20 px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">{punchType} REGISTRADA</div>
          </div>
        )}

        {status === 'ERROR' && (
          <div className="absolute inset-0 bg-rose-500/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-8 text-center">
            <XCircle size={80} className="mb-4" />
            <h2 className="text-2xl font-black mb-2 uppercase tracking-tighter">ERRO</h2>
            <p className="text-sm font-bold opacity-80 uppercase">{message}</p>
          </div>
        )}

        {status === 'RECOGNIZING' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white">
            <RefreshCw size={60} className="animate-spin text-[#03DAC6]" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-[#03DAC6]">Validando...</p>
          </div>
        )}

        <div className="absolute inset-0 pointer-events-none">
           <div className="absolute top-10 left-10 w-10 h-10 border-t-2 border-l-2 border-[#03DAC6]/40 rounded-tl-2xl" />
           <div className="absolute top-10 right-10 w-10 h-10 border-t-2 border-r-2 border-[#03DAC6]/40 rounded-tr-2xl" />
           <div className="absolute bottom-10 left-10 w-10 h-10 border-b-2 border-l-2 border-[#03DAC6]/40 rounded-bl-2xl" />
           <div className="absolute bottom-10 right-10 w-10 h-10 border-b-2 border-r-2 border-[#03DAC6]/40 rounded-br-2xl" />
        </div>
      </div>

      <div className="mt-8 px-8 py-4 rounded-full bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-3">
        <ScanLine size={20} className="animate-pulse" />
        <span className="text-xs font-black uppercase tracking-[0.2em]">{message}</span>
      </div>
    </div>
  );
}
