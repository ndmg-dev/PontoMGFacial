import { useState, useEffect, useRef } from "react";
// Importe o seu tema aqui, se necessário (ex: PontoTheme)
// import { PontoTheme } from "../../../packages/ui-shared";

export default function KioskFacial() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  
  // Referências para a câmera e o visor
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 1. Relógio em tempo real
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Lógica para ligar a câmera quando o modal abrir
  useEffect(() => {
    if (isCameraOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    // Cleanup ao desmontar o componente
    return () => stopCamera();
  }, [isCameraOpen]);

  // Função para acessar a câmera do navegador
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user" // Usa a câmera frontal/selfie
        } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Erro ao acessar câmera:", err);
      setMessage({ text: "❌ Câmera bloqueada. Verifique as permissões.", type: "error" });
      setIsCameraOpen(false);
    }
  };

  // Função para desligar a câmera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  // 3. A Lógica de Registro (A "Batalha Naval")
  const handleCapturePoint = async () => {
    if (!videoRef.current || !canvasRef.current || isRegistering) return;

    setIsRegistering(true);
    setMessage({ text: "🔄 Processando biometria facial...", type: "info" });

    // a) Captura um frame da câmera no canvas escondido
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    // b) Converte a imagem capturada para Base64 (um formato de texto)
    const capturedPhoto = canvas.toDataURL("image/jpeg");

    // c) Envia para a API comparar (SIMULAÇÃO POR ENQUANTO)
    console.log("Mandar para a API comparar:", capturedPhoto);

    try {
      // --- CHAMADA PARA A API ---
      // const response = await fetch("http://localhost:3333/api/ponto-facial", {
      //   method: "POST",
      //   headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify({ photo: capturedPhoto, latitude: ..., longitude: ..., ip: ... })
      // });
      // const data = await response.json();
      
      // Simulação de resposta (Bom ou Ruim)
      await new Promise(resolve => setTimeout(resolve, 1500)); // Espera 1.5s
      const success = Math.random() > 0.3; // 70% de chance de sucesso

      if (success) {
        // Sucesso Simulado: O backend encontrou o rosto e bateu o ponto
        setMessage({ text: `✅ Bem-vindo, Eduardo Melo Pereira! Ponto registrado.`, type: "success" });
      } else {
        // Erro Simulado: O backend não reconheceu o rosto
        setMessage({ text: `❌ Rosto não reconhecido. Tente novamente ou procure o RH.`, type: "error" });
      }

    } catch (error) {
      console.error(error);
      setMessage({ text: "❌ Erro de conexão com o servidor.", type: "error" });
    }

    // d) Finalização: Fecha a câmera e limpa o terminal
    setIsRegistering(false);
    stopCamera();
    setTimeout(() => {
      setIsCameraOpen(false);
      setMessage(null);
    }, 4000); // Fecha o modal depois de 4 segundos mostrando o resultado
  };

  // ==========================================
  // INTERFACE VISUAL (FRONTEND)
  // ==========================================
  // Usando cores do PontoTheme (ou definindo aqui direto)
  const colors = {
    background: "#0a0a0a",
    surface: "#111111",
    primary: "#c80a0a", // Vermelho Mendonça Galvão
    primaryHover: "#a00808",
    text: "#ffffff",
    textDim: "#666666"
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans" style={{ backgroundColor: colors.background, color: colors.text }}>
      
      {/* Header Centralizado */}
      <header className="w-full flex flex-col items-center py-10 border-b border-white/5">
        <h1 className="text-3xl font-black tracking-[0.2em] uppercase text-gray-200">
          Mendonça Galvão
        </h1>
        <p className="tracking-[0.4em] text-sm font-bold mt-2 uppercase" style={{ color: colors.primary }}>
          Terminal de Ponto Facial
        </p>
      </header>

      {/* Container Principal: Relógio Gigante e Botão */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-16">
        
        {/* Relógio e Data Gigantes */}
        <div className="space-y-4">
          <h2 className="text-[120px] md:text-[180px] font-black tracking-tighter text-white font-mono leading-none">
            {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </h2>
          <p className="text-2xl uppercase tracking-[0.3em] text-gray-500 font-bold">
            {currentTime.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}
          </p>
        </div>

        {/* Botão de Ação: O centro das atenções */}
        <div className="w-full max-w-md">
          <button 
            onClick={() => setIsCameraOpen(true)}
            disabled={isCameraOpen}
            className="w-full py-8 rounded-full font-black text-xl uppercase tracking-[0.2em] active:scale-95 transition-all shadow-[0_20px_60px_rgba(200,10,10,0.15)] disabled:opacity-50 hover:shadow-[0_20px_60px_rgba(200,10,10,0.25)]"
            style={{ backgroundColor: colors.primary }}
          >
            Registrar Ponto
          </button>
          <p className="text-gray-700 text-xs mt-6 tracking-wider">
            TECNOLOGIA DA INFORMAÇÃO © 2026
          </p>
        </div>

      </main>

      {/* ========================================== */}
      {/* MODAL DA CÂMERA (SOBREPOSIÇÃO) */}
      {/* ========================================== */}
      {isCameraOpen && (
        <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 p-6 backdrop-blur-sm">
          
          {/* O visor da câmera */}
          <div className="relative w-full max-w-xl aspect-[4/3] bg-black rounded-3xl border-4 overflow-hidden border-gray-900 shadow-2xl">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              className="w-full h-full object-cover"
            />
            {/* O Canvas fica escondido, ele só serve para "tirar o print" */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Marcador de Rosto (Visual para o funcionário) */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-[80%] h-[75%] border-4 border-dashed rounded-full border-white/40 shadow-[0_0_0_2000px_rgba(0,0,0,0.5)]"></div>
            </div>
            
            {/* Mensagem de Instrução */}
            {!message && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center bg-black/60 px-6 py-2 rounded-full border border-white/10">
                <p className="text-sm font-bold tracking-widest text-white uppercase">
                  Centralize seu rosto e aguarde
                </p>
              </div>
            )}
          </div>

          {/* Área de Mensagens e Botão */}
          <div className="mt-8 text-center w-full max-w-md flex flex-col items-center gap-6">
            
            {/* Visor de Mensagens (Sucesso/Erro) */}
            {message && (
              <div className="h-20 bg-black p-4 rounded-xl border border-gray-900 flex items-center justify-center text-center">
                <p className={`text-xl font-bold ${message.type === "success" ? "text-green-500" : message.type === "error" ? "text-red-500" : "text-gray-400"}`}>
                  {message.text}
                </p>
              </div>
            )}

            {/* O Botão de "Tirar a Foto" (Só aparece se a câmera estiver ligada e sem erros) */}
            {!message && (
              <button
                onClick={handleCapturePoint}
                disabled={isRegistering}
                className="w-full max-w-xs py-6 rounded-2xl font-black text-white uppercase tracking-[0.2em] active:scale-95 transition-all shadow-lg disabled:opacity-50"
                style={{ backgroundColor: colors.primary }}
              >
                {isRegistering ? "..." : "Confirmar Facial"}
              </button>
            )}

            {/* Botão para Cancelar e Sair */}
            <button 
              onClick={() => setIsCameraOpen(false)}
              className="mt-4 text-gray-600 hover:text-gray-400 text-xs font-bold tracking-widest border-b border-transparent hover:border-gray-500 transition-all"
            >
              CANCELAR E SAIR
            </button>
          </div>

        </div>
      )}
    </div>
  );
}