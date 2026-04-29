import { useState, useEffect, useRef } from 'react';
import { Camera, RefreshCw, CheckCircle2, XCircle, ScanLine, Shield } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';
import * as faceapi from 'face-api.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'LOADING' | 'CONFIRMING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('LOADING');
  const [message, setMessage] = useState('Iniciando motores...');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const faceDetectionRef = useRef<FaceDetection | null>(null);
  const cameraRef = useRef<cam.Camera | null>(null);
  const isLocked = useRef(false);

  // AUTO-CONFIG VIA URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idFromUrl = params.get('id') || params.get('companyId');
    if (idFromUrl) {
      localStorage.setItem('ponto_mg_company_id', idFromUrl);
      setCompanyId(idFromUrl);
      setIsConfiguring(false);
    }
  }, []);

  // 1. CARREGAR MODELOS FACE-API (LEITURA)
  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = '/models';
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setStatus('IDLE');
        setMessage('Aproxime o rosto');
      } catch (err) {
        setStatus('ERROR');
        setMessage('Erro ao carregar IA');
      }
    };
    loadModels();
  }, []);

  // 2. INICIALIZAÇÃO MEDIAPIPE (DETECÇÃO RÁPIDA)
  useEffect(() => {
    if (isConfiguring || status === 'LOADING') return;

    const faceDetection = new FaceDetection({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
    });

    faceDetection.setOptions({
      model: 'short',
      minDetectionConfidence: 0.7
    });

    faceDetection.onResults((results) => {
      if (results.detections.length > 0 && !isLocked.current && status === 'IDLE') {
        isLocked.current = true;
        setStatus('CONFIRMING');
        setMessage('Rosto detectado');
      }
    });

    faceDetectionRef.current = faceDetection;

    if (videoRef.current) {
      cameraRef.current = new cam.Camera(videoRef.current, {
        onFrame: async () => {
          if (faceDetectionRef.current && !isLocked.current) {
            await faceDetectionRef.current.send({ image: videoRef.current! });
          }
        },
        width: 640,
        height: 480
      });
      cameraRef.current.start();
    }

    return () => {
      faceDetection.close();
      cameraRef.current?.stop();
    };
  }, [isConfiguring, status === 'LOADING', status === 'IDLE']);

  const handleFaceDetected = async () => {
    if (!videoRef.current) return;
    
    setStatus('RECOGNIZING');
    setMessage('Identificando...');

    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        isLocked.current = false;
        setStatus('IDLE');
        setMessage('Rosto não lido. Tente de novo');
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
        setMessage('Aproxime o rosto');
        isLocked.current = false;
      }, 3000);
    }
  };

  const cancelConfirm = () => {
    isLocked.current = false;
    setStatus('IDLE');
    setMessage('Aproxime o rosto');
  };

  if (isConfiguring) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 shadow-2xl text-center">
          <Shield className="w-16 h-16 text-[#03DAC6] mx-auto mb-6" />
          <h1 className="text-2xl font-black text-white mb-2">PontoMG Kiosk</h1>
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
        
        {status === 'CONFIRMING' && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center p-8 animate-in fade-in duration-300">
            <div className="w-full max-w-[280px] bg-slate-900 border border-[#03DAC6]/30 rounded-[2rem] p-6 shadow-2xl text-center">
              <div className="w-16 h-16 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#03DAC6]/20">
                <Camera size={32} className="text-[#03DAC6] animate-pulse" />
              </div>
              <h3 className="text-white font-black text-lg uppercase mb-6 tracking-tighter">Rosto Detectado</h3>
              
              <button 
                onClick={handleFaceDetected}
                className="w-full bg-[#03DAC6] text-slate-950 font-black py-5 rounded-2xl shadow-lg shadow-[#03DAC6]/20 active:scale-95 transition-transform mb-3 uppercase tracking-widest text-xs"
              >
                BATER PONTO
              </button>
              
              <button 
                onClick={cancelConfirm}
                className="w-full bg-slate-800 text-slate-400 font-bold py-3 rounded-2xl text-[10px] uppercase tracking-widest"
              >
                CANCELAR
              </button>
            </div>
          </div>
        )}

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
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-[#03DAC6]">Identificando...</p>
          </div>
        )}

        {status === 'LOADING' && (
          <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-white">
            <LoaderIcon />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-slate-500">Iniciando IA...</p>
          </div>
        )}
      </div>

      <div className="mt-8 px-8 py-4 rounded-full bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-3">
        <ScanLine size={20} className="animate-pulse" />
        <span className="text-xs font-black uppercase tracking-[0.2em]">{message}</span>
      </div>
    </div>
  );
}

function LoaderIcon() {
  return (
    <svg className="w-12 h-12 text-[#03DAC6] animate-spin" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  );
}
