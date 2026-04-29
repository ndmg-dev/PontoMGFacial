import { useState, useEffect, useRef } from 'react';
import { Camera, RefreshCw, CheckCircle2, XCircle, ScanLine, Shield } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';
import * as faceapi from 'face-api.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'SCANNING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [message, setMessage] = useState('Aproxime o rosto');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const faceDetectionRef = useRef<FaceDetection | null>(null);
  const isLocked = useRef(false);

  // 1. CARREGAR MODELOS FACE-API (PARA EXTRAÇÃO)
  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = '/models';
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setIsModelsLoaded(true);
        console.log("✅ Modelos Face-API carregados");
      } catch (err) {
        console.error("Erro ao carregar modelos:", err);
      }
    };
    loadModels();
  }, []);

  // 2. INICIALIZAÇÃO MEDIAPIPE (PARA DETECÇÃO RÁPIDA)
  useEffect(() => {
    if (isConfiguring || !isModelsLoaded) return;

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
  }, [isConfiguring, isModelsLoaded]);

  const handleFaceDetected = async () => {
    if (isLocked.current || !videoRef.current) return;
    isLocked.current = true;
    
    setStatus('RECOGNIZING');
    setMessage('Analisando...');

    try {
      // Extrai o descritor usando Face-API
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        isLocked.current = false;
        setStatus('IDLE');
        return;
      }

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
          faceDescriptor: Array.from(detection.descriptor),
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
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <Shield className="w-12 h-12 text-[#03DAC6] mb-4" />
            <h1 className="text-2xl font-black text-white">Configuração Kiosk</h1>
          </div>
          <input 
            type="text" 
            placeholder="ID da Empresa"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl px-6 py-4 text-white font-bold mb-6 outline-none"
          />
          <button 
            onClick={() => {
              localStorage.setItem('ponto_mg_company_id', companyId);
              setIsConfiguring(false);
            }}
            className="w-full bg-[#03DAC6] text-slate-950 font-black py-4 rounded-2xl shadow-lg"
          >
            CONFIRMAR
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
            <div className="bg-white/20 px-4 py-1 rounded-full text-xs font-black uppercase">{punchType} REGISTRADA</div>
          </div>
        )}

        {status === 'ERROR' && (
          <div className="absolute inset-0 bg-rose-500/90 backdrop-blur-sm flex flex-col items-center justify-center text-white p-8 text-center">
            <XCircle size={80} className="mb-4" />
            <h2 className="text-2xl font-black mb-2 uppercase">Falha</h2>
            <p className="text-sm font-bold opacity-80 uppercase">{message}</p>
          </div>
        )}

        {status === 'RECOGNIZING' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white">
            <RefreshCw size={60} className="animate-spin text-[#03DAC6]" />
            <p className="mt-4 text-xs font-black uppercase tracking-widest text-[#03DAC6]">Validando...</p>
          </div>
        )}

        {/* HUD de Scan */}
        <div className="absolute inset-0 pointer-events-none border-[40px] border-black/20">
           <div className="absolute inset-0 border-2 border-[#03DAC6]/20 rounded-2xl" />
        </div>
      </div>

      <div className="mt-8 px-8 py-4 rounded-full bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-3">
        <ScanLine size={20} className="animate-pulse" />
        <span className="text-sm font-black uppercase tracking-widest">{message}</span>
      </div>
    </div>
  );
}
