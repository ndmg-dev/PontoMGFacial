import React, { useState } from "react";
import { 
  User, 
  Mail, 
  Shield, 
  Key, 
  Save, 
  UserCheck, 
  LogOut 
} from "lucide-react";

export default function Profile() {
  const [adminData] = useState({
    name: localStorage.getItem("pontomg_admin_name") ?? "Administrador",
    email: "admin@pontomg.com.br", // Aqui você pode buscar do localStorage também
    role: "MASTER ADMIN"
  });

  const [newPassword, setNewPassword] = useState("");

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    alert("Senha atualizada com sucesso!");
    setNewPassword("");
  };

  return (
    <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Card de Perfil Principal */}
      <div className="bg-white rounded-[40px] shadow-sm border border-slate-200 overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-slate-900 to-red-600"></div>
        <div className="px-10 pb-10">
          <div className="relative flex justify-between items-end -mt-12 mb-6">
            <div className="w-24 h-24 bg-white rounded-3xl shadow-xl flex items-center justify-center border-4 border-white">
              <div className="w-full h-full bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400">
                <User size={40} />
              </div>
            </div>
            <span className="bg-red-50 text-red-600 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-red-100">
              Conta Verificada
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-black text-slate-800 tracking-tight">{adminData.name}</h2>
            <p className="text-slate-500 font-medium flex items-center gap-2">
              <Mail size={16} /> {adminData.email}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
              <div className="bg-white p-3 rounded-xl shadow-sm text-slate-600">
                <Shield size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nível de Acesso</p>
                <p className="font-bold text-slate-700">{adminData.role}</p>
              </div>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
              <div className="bg-white p-3 rounded-xl shadow-sm text-slate-600">
                <UserCheck size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status da Conta</p>
                <p className="font-bold text-green-600 uppercase text-xs">Ativo no Sistema</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Alterar Senha */}
      <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-200">
        <h3 className="text-xl font-black text-slate-800 mb-8 flex items-center gap-3">
          <Key className="text-red-600" size={24} /> Segurança da Conta
        </h3>

        <form onSubmit={handleUpdatePassword} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nova Senha</label>
              <input 
                type="password" 
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 font-bold transition-all"
              />
            </div>
            <div className="space-y-2 text-slate-400">
              <p className="text-xs font-medium mt-8 italic">
                A senha deve conter no mínimo 6 caracteres para garantir a segurança dos dados da empresa.
              </p>
            </div>
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-slate-100">
            <button className="flex items-center gap-2 text-slate-400 hover:text-red-600 font-bold text-sm transition-colors">
              <LogOut size={18} /> Encerrar sessão em outros dispositivos
            </button>
            <button className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-red-600 transition-all flex items-center gap-2">
              <Save size={18} /> Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}