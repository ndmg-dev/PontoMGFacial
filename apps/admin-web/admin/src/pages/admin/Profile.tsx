import { useState } from "react";
import { UserCircle, Mail, Phone, Lock, Save, Camera, ShieldCheck } from "lucide-react";

export default function ProfileAdmin() {
  // Simulando os dados do usuário logado
  const [userData, setUserData] = useState({
    name: "Eduardo Silva",
    email: "eduardo@lookin.com.br",
    phone: "(87) 99999-9999",
    role: "MASTER ADMIN"
  });

  return (
    <div className="flex flex-col gap-8 w-full text-slate-200 relative">
      
      {/* Efeito Glow de Fundo */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#03DAC6]/5 rounded-full blur-[150px] pointer-events-none -z-10" />

      {/* Header Focado */}
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2.5 bg-[#03DAC6]/10 rounded-xl border border-[#03DAC6]/20 shadow-[0_0_15px_rgba(3,218,198,0.1)]">
          <UserCircle className="w-6 h-6 text-[#03DAC6]" />
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight">Meu Perfil</h1>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* =========================================
            COLUNA ESQUERDA: CARD DO USUÁRIO
        ========================================= */}
        <div className="xl:col-span-1">
          <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-xl flex flex-col items-center text-center relative overflow-hidden">
            
            {/* Decoração superior do card */}
            <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-br from-[#03DAC6]/20 to-blue-500/10" />

            {/* Avatar / Foto */}
            <div className="relative mt-8 mb-6 group cursor-pointer">
              <div className="w-32 h-32 rounded-full bg-slate-900 border-4 border-slate-800 flex items-center justify-center text-4xl font-black text-white shadow-2xl z-10 relative overflow-hidden transition-all group-hover:border-[#03DAC6]/50">
                {userData.name.charAt(0)}
                
                {/* Overlay de Câmera no Hover */}
                <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-8 h-8 text-[#03DAC6]" />
                </div>
              </div>
              {/* Badge de Status online */}
              <div className="absolute bottom-2 right-2 w-5 h-5 bg-[#03DAC6] border-4 border-slate-800 rounded-full z-20 shadow-[0_0_10px_rgba(3,218,198,0.5)]" />
            </div>

            {/* Info Resumo */}
            <h2 className="text-2xl font-bold text-white mb-1">{userData.name}</h2>
            <p className="text-slate-400 font-medium mb-6">{userData.email}</p>

            {/* Badge de Cargo (Premium) */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-400 font-black tracking-widest text-xs shadow-inner w-full justify-center">
              <ShieldCheck className="w-4 h-4" />
              {userData.role}
            </div>
          </div>
        </div>

        {/* =========================================
            COLUNA DIREITA: FORMULÁRIO DE EDIÇÃO
        ========================================= */}
        <div className="xl:col-span-2 bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-xl">
          <h3 className="text-xl font-bold text-white mb-8 border-b border-slate-700/50 pb-4">
            Informações Pessoais
          </h3>

          <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Input: Nome */}
              <div>
                <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">NOME COMPLETO</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <UserCircle className="w-5 h-5 text-slate-500" />
                  </div>
                  <input 
                    type="text" 
                    value={userData.name}
                    onChange={(e) => setUserData({...userData, name: e.target.value})}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-12 pr-4 py-3.5 text-slate-200 font-medium focus:outline-none focus:border-[#03DAC6] transition-all" 
                  />
                </div>
              </div>

              {/* Input: Telefone */}
              <div>
                <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">TELEFONE</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Phone className="w-5 h-5 text-slate-500" />
                  </div>
                  <input 
                    type="text" 
                    value={userData.phone}
                    onChange={(e) => setUserData({...userData, phone: e.target.value})}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-12 pr-4 py-3.5 text-slate-200 font-medium focus:outline-none focus:border-[#03DAC6] transition-all" 
                  />
                </div>
              </div>
            </div>

            {/* Input: E-mail (Ocupa linha toda) */}
            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">E-MAIL</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="w-5 h-5 text-slate-500" />
                </div>
                <input 
                  type="email" 
                  value={userData.email}
                  onChange={(e) => setUserData({...userData, email: e.target.value})}
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-12 pr-4 py-3.5 text-slate-200 font-medium focus:outline-none focus:border-[#03DAC6] transition-all" 
                />
              </div>
            </div>

            <h3 className="text-xl font-bold text-white mb-6 pt-6 border-t border-slate-700/50">
              Segurança
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Input: Nova Senha */}
              <div>
                <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">NOVA SENHA</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="w-5 h-5 text-slate-500" />
                  </div>
                  <input 
                    type="password" 
                    placeholder="••••••••"
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-12 pr-4 py-3.5 text-slate-200 font-medium focus:outline-none focus:border-[#03DAC6] transition-all" 
                  />
                </div>
              </div>

              {/* Input: Confirmar Senha */}
              <div>
                <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">CONFIRMAR SENHA</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="w-5 h-5 text-slate-500" />
                  </div>
                  <input 
                    type="password" 
                    placeholder="••••••••"
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-12 pr-4 py-3.5 text-slate-200 font-medium focus:outline-none focus:border-[#03DAC6] transition-all" 
                  />
                </div>
              </div>
            </div>

            {/* Botões de Ação */}
            <div className="flex items-center justify-end gap-4 pt-8">
              <button type="button" className="px-6 py-3.5 text-slate-400 hover:text-white font-bold transition-colors">
                CANCELAR
              </button>
              <button type="submit" className="flex items-center gap-2 px-8 py-3.5 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-xl tracking-wide shadow-[0_0_20px_rgba(3,218,198,0.2)] hover:shadow-[0_0_30px_rgba(3,218,198,0.4)] transition-all">
                <Save className="w-5 h-5" />
                SALVAR ALTERAÇÕES
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}