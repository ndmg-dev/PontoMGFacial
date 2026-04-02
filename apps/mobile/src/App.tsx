import { useState, useEffect } from "react";
import {
  GoogleOAuthProvider,
  GoogleLogin,
  googleLogout,
} from "@react-oauth/google";
import { jwtDecode } from "jwt-decode";
import { PontoTheme } from "../../../packages/ui-shared"; // Ajuste aqui se necessário (../../ ou ../../../)
import { useSecurity } from "./hooks/useSecurity";

// Buscando variáveis do seu arquivo apps/mobile/.env
const GOOGLE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const ALLOWED_DOMAIN =
  import.meta.env.VITE_ALLOWED_DOMAIN || "mendoncagalvao.com.br";

// 1. O SEGREDO PARA TIRAR O ERRO DO "ANY": Criamos um tipo exato!
interface GoogleUser {
  email: string;
  name: string;
  given_name: string;
  picture: string;
  hd?: string; // hd = Hosted Domain (domínio corporativo)
}

interface CredentialResponse {
  credential?: string;
  clientId?: string;
  select_by?: string;
}

function App() {
  const { getSecurityData, loading } = useSecurity();

  // 2. Agora o TypeScript sabe que o 'user' ou é nulo, ou é um GoogleUser
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isRegistering, setIsRegistering] = useState(false); // Estado para o botão não ser clicado 2x

  // Atualiza o relógio a cada segundo
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 3. Usamos os tipos oficiais do Google e do JWT para calar os erros
  const handleGoogleSuccess = (credentialResponse: CredentialResponse) => {
    if (!credentialResponse.credential) {
      alert("Falha ao receber as credenciais do Google.");
      return;
    }

    const decoded = jwtDecode<GoogleUser>(credentialResponse.credential);

    // Validação de Domínio Corporativo
    if (decoded.hd !== ALLOWED_DOMAIN) {
      alert(`Acesso negado! Use seu e-mail corporativo @${ALLOWED_DOMAIN}`);
      googleLogout();
      return;
    }

    setUser(decoded);
  };

  // Função exclusiva para capturar o GPS com precisão
  const capturarLocalizacao = (): Promise<{ latitude: number; longitude: number } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
      }
      navigator.geolocation.getCurrentPosition(
        (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  // Lógica do botão principal "REGISTRAR PONTO"
  const handleRegisterPonto = async () => {
    setIsRegistering(true); // Trava o botão
    const security = await getSecurityData(); // Pega IP do seu hook
    const coords = await capturarLocalizacao(); // Pega GPS

    if (security && user) {
      try {
        // Faz a chamada para a nossa API na porta 3333
        const response = await fetch("http://localhost:3333/api/ponto", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: user.email,
            name: user.name,
            picture: user.picture,
            ip: security.ip,
            latitude: coords?.latitude || null,
            longitude: coords?.longitude || null,
          }),
        });

        if (response.ok) {
          // OLHA O EMOJI AQUI! Se aparecer isso, é porque foi pro banco!
          alert(
            `✅ Ponto registrado com sucesso no Banco de Dados!\n\nColaborador: ${user.name}`
          );
        } else {
          const errorData = await response.json();
          alert(`❌ Erro do servidor: ${errorData.error}`);
        }
      } catch (error) {
        console.error(error);
        alert("❌ Erro de conexão. O backend na porta 3333 está rodando?");
      }
    }
    setIsRegistering(false); // Destrava o botão
  };

  return (
    <GoogleOAuthProvider clientId={GOOGLE_ID}>
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6 font-sans"
        style={{ backgroundColor: PontoTheme.colors.background }}
      >
        <div className="w-full max-w-sm space-y-8 text-center">
          {/* Header Mendonça Galvão */}
          <div className="space-y-1">
            <h1 className="text-2xl font-black tracking-[0.2em] text-white uppercase">
              Mendonça Galvão
            </h1>
            <p
              className="text-[10px] font-bold tracking-[0.4em] uppercase"
              style={{ color: PontoTheme.colors.primary }}
            >
              Gestão de Ponto
            </p>
          </div>

          {/* Card Principal */}
          <div
            className="p-8 rounded-2xl border border-white/5 shadow-2xl space-y-8"
            style={{ backgroundColor: PontoTheme.colors.surface }}
          >
            {!user ? (
              /* ESTADO: DESLOGADO */
              <div className="flex flex-col items-center gap-6 py-4">
                <div className="space-y-2">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-white">
                    Login Interno
                  </h2>
                  <p className="text-[10px] opacity-40 text-white leading-relaxed">
                    Utilize sua conta Google Workspace <br /> para acessar o
                    sistema.
                  </p>
                </div>

                <div className="w-full flex justify-center">
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => alert("Falha na autenticação com o Google.")}
                    theme="filled_black"
                    shape="pill"
                    text="signin_with"
                  />
                </div>
              </div>
            ) : (
              /* ESTADO: LOGADO / PRONTO PARA O PONTO */
              <div className="space-y-8 py-2">
                {/* Perfil do Usuário */}
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={user.picture}
                    alt="User"
                    className="w-16 h-16 rounded-full border-2 p-1"
                    style={{ borderColor: PontoTheme.colors.primary }}
                  />
                  <div className="text-center">
                    <p
                      className="text-xs uppercase opacity-40 font-bold tracking-tighter"
                      style={{ color: PontoTheme.colors.text }}
                    >
                      Bem-vindo,
                    </p>
                    <p className="text-lg font-black text-white">
                      {user.given_name}
                    </p>
                  </div>
                </div>

                {/* Relógio em tempo real */}
                <div className="py-6 border-y border-white/5">
                  <p className="text-5xl font-black tracking-tighter text-white">
                    {currentTime.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </p>
                  <p className="text-[9px] uppercase tracking-[0.3em] opacity-30 mt-2 text-white">
                    {currentTime.toLocaleDateString("pt-BR", {
                      weekday: "long",
                      day: "2-digit",
                      month: "long",
                    })}
                  </p>
                </div>

                {/* Botão de Registro */}
                <button
                  onClick={handleRegisterPonto}
                  disabled={loading || isRegistering}
                  className="w-full py-6 rounded-2xl font-black text-white uppercase tracking-[0.2em] active:scale-95 transition-all shadow-[0_10px_30px_rgba(255,69,0,0.2)] disabled:opacity-50"
                  style={{ backgroundColor: PontoTheme.colors.primary }}
                >
                  {loading || isRegistering ? "VALIDANDO..." : "REGISTRAR PONTO"}
                </button>

                {/* Logout */}
                <button
                  onClick={() => {
                    googleLogout();
                    setUser(null);
                  }}
                  className="text-[9px] uppercase tracking-widest opacity-20 hover:opacity-100 transition-all text-white underline underline-offset-4"
                >
                  Sair da conta
                </button>
              </div>
            )}
          </div>

          {/* Footer TI */}
          <footer className="pt-4">
            <p className="text-[9px] uppercase tracking-[0.2em] opacity-20 text-white">
              Núcleo Digital &copy; 2026
            </p>
          </footer>
        </div>
      </div>
    </GoogleOAuthProvider>
  );
}

export default App;