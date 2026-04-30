import { useState, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle2, XCircle, ScanLine, Shield, ArrowRight, Clock } from 'lucide-react';
import { FaceDetection } from '@mediapipe/face_detection';
import * as cam from '@mediapipe/camera_utils';
import * as faceapi from 'face-api.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3333';

interface PunchLog {
  type: string;
  time: string;
}

export default function App() {
  const [status, setStatus] = useState<'IDLE' | 'LOADING' | 'RECOGNIZING' | 'SUCCESS' | 'ERROR'>('LOADING');
  const [message, setMessage] = useState('Iniciando motores...');
  const [employeeName, setEmployeeName] = useState('');
  const [punchType, setPunchType] = useState('');
  const [logsToday, setLogsToday] = useState<PunchLog[]>([]);
  const [companyId, setCompanyId] = useState(localStorage.getItem('ponto_mg_company_id') || '');
  const [isConfiguring, setIsConfiguring] = useState(!localStorage.getItem('ponto_mg_company_id'));
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isLocked = useRef(false);

  // 0. AUTO-CONFIG VIA URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idFromUrl = params.get('id') || params.get('companyId');
    if (idFromUrl) {
      localStorage.setItem('ponto_mg_company_id', idFromUrl);
      setCompanyId(idFromUrl);
      setIsConfiguring(false);
    }
  }, []);

  // 1. CARREGAR MODELOS FACE-API
  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = '/models';
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        console.log("✅ Modelos Carregados");
        setStatus('IDLE'); // LIBERA O STATUS PARA O MODO IDLE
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
    let faceDetection: FaceDetection | null = null;

    const startCamera = async () => {
      // Pequeno delay para garantir que o elemento <video> foi renderizado no DOM
      await new Promise(r => setTimeout(r, 300));

      if (!videoRef.current) {
        console.warn("Vídeo não disponível ainda...");
        return;
      }

      faceDetection = new FaceDetection({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
      });

      faceDetection.setOptions({ model: 'short', minDetectionConfidence: 0.7 });

      faceDetection.onResults((results) => {
        if (results.detections.length > 0 && !isLocked.current) {
          handleFaceDetected();
        }
      });

      camera = new cam.Camera(videoRef.current, {
        onFrame: async () => {
          try {
            if (faceDetection && !isLocked.current) {
              await faceDetection.send({ image: videoRef.current! });
            }
          } catch (e) {}
        },
        width: 640,
        height: 480
      });
      camera.start();
    };

    startCamera();

    return () => {
      camera?.stop();
      faceDetection?.close();
      console.log("🛑 Limpeza de Hardware Efetuada");
    };
  }, [isConfiguring, status === 'IDLE']);

  const handleFaceDetected = async () => {
    if (isLocked.current || !videoRef.current) return;
    isLocked.current = true;

    if (canvasRef.current && videoRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx?.drawImage(videoRef.current, 0, 0);
    }

    setStatus('RECOGNIZING');
  };

  // 3. PROCESSAMENTO (QUANDO CÂMERA JÁ ESTÁ DESLIGADA)
  useEffect(() => {
    if (status !== 'RECOGNIZING') return;

    const runRecognition = async () => {
      setMessage('Identificando...');
      try {
        await new Promise(r => setTimeout(r, 600)); // Tempo para o hardware liberar

        if (!canvasRef.current) throw new Error("Erro ao capturar imagem.");

        const detection = await faceapi
          .detectSingleFace(canvasRef.current, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!detection) {
          throw new Error('Rosto não lido. Aproxime mais.');
        }

        let coords = { lat: 0, lng: 0 };
        try {
          const pos: any = await new Promise((res, rej) => 
            navigator.geolocation.getCurrentPosition(res, rej, { timeout: 2000 })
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
          setLogsToday(data.logsToday || []);
          setStatus('SUCCESS');
        } else {
          throw new Error(data.error || 'Não reconhecido');
        }
      } catch (err: any) {
        setStatus('ERROR');
        setMessage(err.message);
        setTimeout(resetApp, 3000);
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
          <h1 className="text-2xl font-black text-white mb-2 uppercase italic tracking-tighter leading-none">Vínculo de Empresa</h1>
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-8">Bio-Sync V8.1</p>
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

  const types = ['Entrada', 'Saída Almoço', 'Retorno', 'Saída'];

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans overflow-hidden">
      {/* HEADER PREMIUM */}
      <div className="p-6 flex items-center justify-between">
        <div className="flex flex-col">
          <h1 className="text-2xl font-black text-white tracking-tighter leading-none italic">
            Ponto<span className="text-[#03DAC6]">MG</span>
          </h1>
          <span className="text-[8px] font-black text-slate-600 uppercase tracking-[0.4em]">Biometria Facial</span>
        </div>
        <div className="bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-800 flex items-center gap-2">
           <div className="w-1.5 h-1.5 bg-[#03DAC6] rounded-full animate-pulse shadow-[0_0_8px_#03DAC6]" />
           <span className="text-[9px] font-black text-white tracking-widest uppercase">Bio-Sync V8.1</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4">
        <div className="relative w-full max-w-sm aspect-[3/4] rounded-[3.5rem] overflow-hidden border-[8px] border-slate-900 shadow-2xl bg-black">
          
          {/* VÍDEO SÓ RODA SE STATUS === IDLE */}
          {status === 'IDLE' ? (
            <video ref={videoRef} className="w-full h-full object-cover scale-x-[-1]" playsInline muted />
          ) : (
            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
               <canvas ref={canvasRef} className="hidden" />
               {status === 'RECOGNIZING' && <RefreshCw size={60} className="animate-spin text-[#03DAC6] opacity-20" />}
            </div>
          )}

          {/* SUCESSO */}
          {status === 'SUCCESS' && (
            <div className="absolute inset-0 bg-[#03DAC6] flex flex-col items-center justify-between p-10 text-slate-950 animate-in fade-in zoom-in duration-300 z-50">
              <div className="flex flex-col items-center justify-center flex-1">
                <CheckCircle2 size={100} className="mb-6 animate-bounce text-white" />
                <h2 className="text-4xl font-black mb-1 uppercase tracking-tighter leading-tight text-center italic">{employeeName}</h2>
                <span className="bg-black/10 px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-8">{punchType} REGISTRADA</span>
                
                <div className="grid grid-cols-4 gap-3 w-full max-w-[280px]">
                   {types.map((t, idx) => {
                     const isDone = logsToday.some(l => l.type === t);
                     return (
                       <div key={idx} className="flex flex-col items-center gap-2">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border-2 ${isDone ? 'bg-white border-white' : 'border-black/10 opacity-30'}`}>
                             {isDone ? <CheckCircle2 size={24} className="text-[#03DAC6]" /> : <Clock size={20} />}
                          </div>
                          <span className="text-[7px] font-black uppercase text-center leading-none opacity-60">{t}</span>
                       </div>
                     )
                   })}
                </div>
              </div>
              <button 
                onClick={resetApp}
                className="w-full bg-slate-950 text-white font-black py-5 rounded-3xl shadow-2xl flex items-center justify-center gap-3 active:scale-95 transition-all text-sm uppercase tracking-[0.2em]"
              >
                PRÓXIMO FUNCIONÁRIO <ArrowRight size={20} />
              </button>
            </div>
          )}

          {/* ERRO */}
          {status === 'ERROR' && (
            <div className="absolute inset-0 bg-rose-600 flex flex-col items-center justify-center p-10 text-white animate-in fade-in duration-300 z-50 text-center">
              <XCircle size={100} className="mb-6" />
              <h2 className="text-3xl font-black mb-2 uppercase tracking-tighter italic">FALHA</h2>
              <p className="text-sm font-bold opacity-90 uppercase">{message}</p>
              <p className="mt-8 text-[8px] opacity-60 uppercase tracking-widest">Tentando novamente...</p>
            </div>
          )}

          {status === 'RECOGNIZING' && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white z-40">
              <RefreshCw size={60} className="animate-spin text-[#03DAC6]" />
              <p className="mt-4 text-[10px] font-black uppercase tracking-[0.4em] text-[#03DAC6]">Identificando...</p>
            </div>
          )}

          <div className="absolute inset-0 pointer-events-none border-[20px] border-transparent">
             <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-[#03DAC6]/40 rounded-tl-3xl" />
             <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-[#03DAC6]/40 rounded-tr-3xl" />
             <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-[#03DAC6]/40 rounded-bl-3xl" />
             <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-[#03DAC6]/40 rounded-br-3xl" />
          </div>
        </div>
      </div>

      <div className="p-8">
        <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-6 flex items-center gap-5 shadow-xl">
           <div className="w-12 h-12 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center">
              <ScanLine size={24} className="text-[#03DAC6] animate-pulse" />
           </div>
           <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Status do Sensor</span>
              <span className="text-xs font-black text-white uppercase tracking-widest">{message}</span>
           </div>
        </div>
      </div>
    </div>
  );
}
