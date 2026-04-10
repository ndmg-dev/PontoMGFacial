import { useState, useEffect, useRef, useCallback } from "react";
import * as faceapi from "face-api.js";
import { CheckCircle, Camera, X, Loader2 } from "lucide-react";

export default function Kiosk() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // TRAVA DE SEGURANÇA (Anti-Spam 429)
  const isLocked = useRef(false);

  // ESTADOS DO SISTEMA
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [kioskStatus, setKioskStatus] = useState<string>("Sistema Pronto");
  const [identifiedUser, setIdentifiedUser] = useState<{ name: string; email: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isFaceDetected, setIsFaceDetected] = useState(false);

  const API_URL = "http://10.0.0.232:3333";

  // --- CONTROLE DA CÂMERA ---
  const startScanning = async () => {
    setIsCameraActive(true);
    setKioskStatus("Iniciando sensor...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setKioskStatus("Aguardando biometria");
      }
    } catch (err) {
      console.error(err);
      setKioskStatus("Erro de Hardware");
      setIsCameraActive(false);
    }
  };

  const cancelScanning = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsProcessing(false);
    setIsFaceDetected(false);
    isLocked.current = false; // Reset da trava física
    setKioskStatus("Sistema Pronto");
  }, []);

  // --- LÓGICA DE RECONHECIMENTO (COM TRAVA BLINDADA) ---
  const handleRecognition = useCallback(async (descriptor: Float32Array) => {
    // Se a trava estiver ativa ou já houver usuário, ignora completamente
    if (isLocked.current || identifiedUser) return; 
    
    isLocked.current = true; // Trava no exato microssegundo
    setIsProcessing(true);
    setKioskStatus("Validando Identidade...");

    try {
      const response = await fetch(`${API_URL}/api/check-in/facial`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceDescriptor: Array.from(descriptor) }),
      });

      if (response.ok) {
        const data = await response.json();
        const fullName = data.message.replace("Reconhecido: ", "");
        
        cancelScanning(); // Desliga a câmera imediatamente no sucesso
        setIdentifiedUser({ name: fullName, email: "LookIn - Check-in realizado" });

        // Libera para o próximo após 5 segundos de exibição de sucesso
        setTimeout(() => {
          setIdentifiedUser(null);
          setIsProcessing(false);
          isLocked.current = false;
          setKioskStatus("Sistema Pronto");
        }, 5000);

      } else {
        // Trata erro ou 429 (Ponto Duplicado)
        const msg = response.status === 429 ? "Ponto já registrado!" : "Rosto não cadastrado";
        setKioskStatus(msg);
        
        // Mantém travado por 3 segundos para evitar loop infinito de erros
        setTimeout(() => {
          setIsProcessing(false);
          isLocked.current = false;
        }, 3000);
      }
    } catch (error) {
      console.error("Erro na API:", error);
      setIsProcessing(false);
      isLocked.current = false;
      setKioskStatus("Erro de Conexão");
    }
  }, [identifiedUser, cancelScanning]);

  // Carregar Modelos IA
  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = "/models";
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
      } catch (err) {
        console.error("Erro na IA:", err);
      }
    };
    loadModels();
  }, []);

  // Loop de Detecção
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    if (isCameraActive && !isProcessing && !identifiedUser) {
      intervalId = setInterval(async () => {
        if (videoRef.current && canvasRef.current && !isLocked.current) {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          const ctx = canvas.getContext("2d");

          if (video.videoWidth > 0) {
            const detection = await faceapi
              .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
              .withFaceLandmarks()
              .withFaceDescriptor();

            ctx?.clearRect(0, 0, canvas.width, canvas.height);

            if (detection) {
              setIsFaceDetected(true);
              const { x, y, width, height } = detection.detection.box;
              if (ctx) {
                ctx.strokeStyle = "#FF52D9"; 
                ctx.lineWidth = 4;
                ctx.strokeRect(x, y, width, height);
              }
              handleRecognition(detection.descriptor);
            } else {
              setIsFaceDetected(false);
            }
          }
        }
      }, 200);
    }
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [isCameraActive, isProcessing, identifiedUser, handleRecognition]);

  return (
    <div style={{
      position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', 
      backgroundColor: '#0F172A', color: 'white', fontFamily: 'sans-serif',
      padding: 'max(20px, 4vh)', zIndex: 999
    }}>
      
      {/* HEADER LookIn */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2vh' }}>
        <div>
          <h1 style={{ fontSize: 'min(38px, 7vw)', fontWeight: 900, fontStyle: 'italic', margin: 0, textTransform: 'uppercase', letterSpacing: '-1px' }}>
            <span style={{ color: '#6B7280' }}>Look</span>
            <span style={{ color: '#03DAC6' }}>In</span>
          </h1>
          <p style={{ fontSize: '10px', fontWeight: 'bold', color: '#94A3B8', letterSpacing: '3px' }}>
            {kioskStatus.toUpperCase()}
          </p>
        </div>
        <div style={{ fontSize: 'min(32px, 6vw)', fontWeight: 900 }}>
          {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
        </div>
      </header>

      {/* CONTEÚDO CENTRAL */}
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {!identifiedUser ? (
          <div style={{ 
            display: 'flex', gap: 'max(40px, 6vw)', 
            flexDirection: window.innerWidth < 900 ? 'column' : 'row',
            alignItems: 'center', justifyContent: 'center', maxWidth: '1100px'
          }}>
            
            <div style={{ textAlign: window.innerWidth < 900 ? 'center' : 'left', flex: '0 1 auto' }}>
              <h2 style={{ fontSize: 'min(80px, 12vw)', fontWeight: 900, lineHeight: 0.85, margin: '0 0 20px 0' }}>
                SCANNER<br />DIGITAL
              </h2>
              <p style={{ fontSize: 'min(20px, 4vw)', color: '#94A3B8', marginBottom: '4vh' }}>
                Aproxime seu rosto do sensor.
              </p>
              
              {isCameraActive && (
                <div style={{ 
                  display: 'inline-flex', alignItems: 'center', gap: '12px', 
                  backgroundColor: 'rgba(30, 41, 59, 0.7)', padding: '15px 25px', 
                  borderRadius: '20px', border: '1px solid #334155' 
                }}>
                  <div style={{ 
                    width: '12px', height: '12px', borderRadius: '50%', 
                    backgroundColor: isFaceDetected ? '#03DAC6' : '#CF6679',
                    boxShadow: isFaceDetected ? '0 0 15px #03DAC6' : 'none'
                  }} />
                  <span style={{ fontWeight: 800, textTransform: 'uppercase', fontSize: '12px', letterSpacing: '2px' }}>
                    {isFaceDetected ? "Detectado" : "Buscando..."}
                  </span>
                </div>
              )}
            </div>

            <div style={{ flex: '0 0 auto' }}>
              <div style={{ 
                position: 'relative', width: 'min(400px, 75vw)', aspectRatio: '3/4', 
                borderRadius: '45px', overflow: 'hidden', 
                backgroundColor: '#1E293B', boxShadow: '0 25px 50px rgba(0,0,0,0.5)'
              }}>
                {isCameraActive ? (
                  <>
                    <video ref={videoRef} autoPlay muted style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
                    <canvas ref={canvasRef} style={{ position: 'absolute', width: '100%', height: '100%', transform: 'scaleX(-1)', zIndex: 10 }} />
                    
                    {isFaceDetected && !isProcessing && (
                      <div style={{
                        position: 'absolute', width: '100%', height: '4px', backgroundColor: '#FF52D9', 
                        boxShadow: '0 0 25px #FF52D9', zIndex: 20, animation: 'scan 2s linear infinite alternate'
                      }} />
                    )}

                    {/* Efeito de Vinheta Suave */}
                    <div style={{ 
                      position: 'absolute', inset: 0, 
                      background: 'radial-gradient(circle, transparent 40%, rgba(15, 23, 42, 0.9) 150%)', 
                      zIndex: 15, pointerEvents: 'none' 
                    }} />
                    
                    {isProcessing && (
                      <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 30, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <Loader2 className="animate-spin text-white" size={48} />
                        <span style={{ marginTop: '20px', fontWeight: 900, fontSize: '12px', letterSpacing: '3px' }}>AUTENTICANDO</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.1 }}>
                    <Camera size={80} />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ 
            backgroundColor: 'white', padding: 'max(40px, 6vh)', borderRadius: '50px', textAlign: 'center', 
            width: 'min(600px, 90vw)', color: '#0F172A', boxShadow: '0 40px 80px rgba(0,0,0,0.6)'
          }}>
            <CheckCircle size={90} color="#03DAC6" style={{ margin: '0 auto 30px' }} />
            <p style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '4px', color: '#94A3B8', fontSize: '14px' }}>ACESSO CONFIRMADO</p>
            <h3 style={{ fontSize: 'min(70px, 11vw)', fontWeight: 900, margin: '20px 0 40px', letterSpacing: '-2px' }}>{identifiedUser.name}</h3>
            <div style={{ backgroundColor: '#0F172A', color: 'white', padding: '25px 45px', borderRadius: '30px', display: 'inline-block', fontSize: 'min(60px, 10vw)', fontWeight: 900 }}>
              {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        )}
      </main>

      {/* FOOTER ALINHADO COM O TEXTO */}
      <footer style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
        <div style={{ width: '100%', maxWidth: '1100px', display: 'flex', justifyContent: window.innerWidth < 900 ? 'center' : 'flex-start' }}>
          {!identifiedUser && (
            <button onClick={isCameraActive ? cancelScanning : startScanning} style={{
              backgroundColor: isCameraActive ? '#1E293B' : '#6200EE',
              color: 'white', border: 'none', padding: '25px 50px', borderRadius: '30px',
              fontSize: 'min(18px, 4.5vw)', fontWeight: 900, textTransform: 'uppercase', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '20px', width: window.innerWidth < 900 ? '100%' : 'auto',
              justifyContent: 'center', boxShadow: '0 15px 30px rgba(0,0,0,0.3)'
            }}>
              {isCameraActive ? <X size={28} /> : <Camera size={28} />}
              {isCameraActive ? "CANCELAR" : "INICIAR SCANNER"}
            </button>
          )}
        </div>
      </footer>

      <style>{`
        @keyframes scan { from { top: 20%; } to { top: 80%; } }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}