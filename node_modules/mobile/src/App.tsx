import { useState, useEffect, useRef } from 'react';
import { Camera, RefreshCw, CheckCircle2, XCircle, ScanLine, Shield, ArrowRight } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';
import * as faceapi from 'face-api.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'LOADING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('LOADING');
  const [message, setMessage] = useState('Iniciando motores...');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  
  const videoRef = useRef<HTMLVideoElement>(null);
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

  // 1. CARREGAR MODELOS FACE-API (UMA ÚNICA VEZ)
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

  // 2. CICLO DE VIDA DO MEDIAPIPE (SÓ RODA NO MODO IDLE)
  useEffect(() => {
    if (isConfiguring || status !== 'IDLE') return;

    let camera: cam.Camera | null = null;
    const faceDetection = new FaceDetection({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
    });

    faceDetection.setOptions({
      model: 'short',
      minDetectionConfidence: 0.7
    });

    faceDetection.onResults((results) => {
      if (results.detections.length > 0 && !isLocked.current) {
        isLocked.current = true;
        setStatus('RECOGNIZING'); // MUDA O STATUS -> DISPARA CLEANUP DESTE EFFECT
      }
    });

    if (videoRef.current) {
      camera = new cam.Camera(videoRef.current, {
        onFrame: async () => {
          try {
            if (faceDetection) await faceDetection.send({ image: videoRef.current! });
          } catch (e) {
            console.warn("MediaPipe busy");
          }
        },
        width: 640,
        height: 480
      });
      camera.start();
    }

    // CLEANUP: Desliga TUDO antes de mudar para RECOGNIZING/SUCCESS
    return () => {
      camera?.stop();
      faceDetection.close();
      console.log("🛑 MediaPipe desativado para processamento");
    };
  }, [isConfiguring, status === 'IDLE']);

  // 3. PROCESSAMENTO DE RECONHECIMENTO (SÓ QUANDO STATUS === RECOGNIZING)
  useEffect(() => {
    if (status !== 'RECOGNIZING') return;

    const runRecognition = async () => {
      setMessage('Identificando...');
      
      try {
        // Pausa curta para estabilizar frame
        await new Promise(r => setTimeout(r, 300));

        const detection = await faceapi
          .detectSingleFace(videoRef.current!, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!detection) {
          throw new Error('Rosto não lido. Tente novamente.');
        }

        // Geolocalização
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
        } else {
          throw new Error(data.error || 'Não reconhecido');
        }
      } catch (err: any) {
        setStatus('ERROR');
        setMessage(err.message);
        // AUTO-RESET PARA ERROS APÓS 3 SEGUNDOS
        setTimeout(() => {
          resetApp();
        }, 3000);
      }
    };

    runRecognition();
  }, [status === 'RECOGNIZING']);

  const resetApp = () => {
    isLocked.current = false;
    setStatus('IDLE');
    setMessage('Aproxime o rosto');
  };

  if (isConfiguring) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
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
        
        {/* HUD */}
        <div className="absolute top-8 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 flex items-center gap-2">
           <div className="w-1.5 h-1.5 bg-[#03DAC6] rounded-full animate-pulse shadow-[0_0_8px_#03DAC6]" />
           <span className="text-[10px] font-black text-white tracking-widest uppercase">Bio-Sync V6.3</span>
        </div>

        {/* TELA DE SUCESSO - MANUAL */}
        {status === 'SUCCESS' && (
          <div className="absolute inset-0 bg-emerald-600 flex flex-col items-center justify-between p-10 text-white animate-in fade-in zoom-in duration-300 z-50">
            <div className="flex flex-col items-center justify-center flex-1">
              <CheckCircle2 size={100} className="mb-6 animate-bounce" />
              <h2 className="text-4xl font-black mb-2 uppercase tracking-tighter leading-tight text-center">{employeeName}</h2>
              <div className="bg-black/20 px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest">{punchType} REGISTRADA</div>
            </div>
            
            <button 
              onClick={resetApp}
              className="w-full bg-white text-emerald-700 font-black py-5 rounded-3xl shadow-2xl flex items-center justify-center gap-3 active:scale-95 transition-all text-lg uppercase tracking-widest"
            >
              PRÓXIMO <ArrowRight size={24} />
            </button>
          </div>
        )}

        {/* TELA DE ERRO - AUTOMÁTICA */}
        {status === 'ERROR' && (
          <div className="absolute inset-0 bg-rose-600 flex flex-col items-center justify-center p-10 text-white animate-in fade-in duration-300 z-50 text-center">
            <XCircle size={100} className="mb-6" />
            <h2 className="text-3xl font-black mb-2 uppercase tracking-tighter tracking-widest">FALHA</h2>
            <p className="text-base font-bold opacity-90 uppercase">{message}</p>
            <p className="mt-8 text-[10px] opacity-60 uppercase tracking-[0.2em]">Tentando novamente em instantes...</p>
          </div>
        )}

        {status === 'RECOGNIZING' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white z-40">
            <RefreshCw size={60} className="animate-spin text-[#03DAC6]" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-[#03DAC6]">Identificando...</p>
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
