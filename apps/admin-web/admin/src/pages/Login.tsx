import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useNavigate } from "react-router-dom";
import { API_URL, setActorData } from "../config";
import { ShieldCheck, LogIn, AlertCircle } from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoogleSuccess = async (credentialResponse: any) => {
    setLoading(true);
    setError("");
    
    try {
      localStorage.clear();
      const loginPath = API_URL.endsWith('/api') ? '/auth/google' : '/api/auth/google';
      const res = await fetch(`${API_URL}${loginPath}`, {

        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });

      const data = await res.json();

      if (res.ok) {
        localStorage.setItem("lookin_token", data.token);
        setActorData({
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          companyId: data.user.companyId,
          picture: data.user.picture
        });

        
        // Force reload to update auth state in App.tsx
        window.location.href = "/admin/dashboard";
      } else {
        setError(data.error || "Falha na autenticação. Verifique suas permissões.");
      }
    } catch (err) {
      console.error(err);
      setError("Erro de conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError("Ocorreu um erro ao tentar conectar com o Google.");
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[#03DAC6]/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[150px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-slate-900/60 backdrop-blur-2xl border border-slate-800 p-10 rounded-[3rem] shadow-2xl flex flex-col items-center">
          
          <div className="w-20 h-20 bg-gradient-to-br from-[#03DAC6] to-cyan-700 rounded-3xl flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(3,218,198,0.3)] border border-[#03DAC6]/50">
            <ShieldCheck className="w-10 h-10 text-slate-900" />
          </div>

          <h1 className="text-3xl font-black text-white tracking-tighter mb-2">Ponto MG Admin</h1>
          <p className="text-slate-400 font-medium text-sm mb-10 text-center">
            Faça login com seu e-mail corporativo para acessar o painel.
          </p>

          {error && (
            <div className="w-full bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-2xl mb-8 flex items-center gap-3 text-sm font-bold">
              <AlertCircle size={20} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="w-full flex justify-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="filled_black"

              shape="pill"
              text="continue_with"
            />
          </div>

          <div className="mt-10 flex items-center gap-2 text-slate-600 text-xs font-black uppercase tracking-widest">
            <LogIn size={14} />
            <span>Acesso Restrito</span>
          </div>

        </div>
      </div>
    </div>
  );
}
