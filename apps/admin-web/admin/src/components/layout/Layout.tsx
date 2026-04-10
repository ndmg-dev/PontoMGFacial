import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  User, 
  LogOut, 
  ShieldCheck 
} from "lucide-react";

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  
  // Pegando o nome do admin - Definindo como string para o TS parar de chorar
  const adminName: string = localStorage.getItem("pontomg_admin_name") ?? "Admin";

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const navItems = [
    { path: "/admin/dashboard", icon: <LayoutDashboard size={20} />, label: "Dashboard" },
    { path: "/admin/equipe", icon: <Users size={20} />, label: "Equipe" },
    { path: "/admin/relatorios", icon: <FileText size={20} />, label: "Relatórios" },
    { path: "/admin/perfil", icon: <User size={20} />, label: "Meu Perfil" },
  ];

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 text-white p-8 flex flex-col gap-10 shadow-2xl z-10">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-lg shadow-lg shadow-red-900/40">
            <ShieldCheck size={24} />
          </div>
          <h1 className="text-2xl font-black uppercase italic tracking-tighter">
            Ponto<span className="text-red-500">MG</span>
          </h1>
        </div>

        <nav className="flex flex-col gap-3">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-4 p-4 rounded-xl font-bold transition-all ${
                location.pathname === item.path 
                  ? "bg-red-600 shadow-lg text-white" 
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {item.icon} {item.label}
            </Link>
          ))}
        </nav>

        {/* INFO DO ADMIN (ONDE A VARIÁVEL É USADA PARA SUMIR A ONDINHA) */}
        <div className="mt-auto border-t border-white/10 pt-6">
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="w-10 h-10 bg-red-600 rounded-full flex items-center justify-center font-black border-2 border-white/20">
              {adminName.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-bold leading-none">{adminName}</p>
              <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">Master Admin</p>
            </div>
          </div>
          
          <button 
            onClick={handleLogout} 
            className="flex items-center gap-3 text-sm text-slate-400 hover:text-red-400 font-bold transition-colors w-full"
          >
            <LogOut size={16} /> Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Conteúdo da Página */}
      <main className="flex-1 p-12 overflow-y-auto">
        <header className="mb-10">
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-1">Painel Administrativo</p>
          <h2 className="text-4xl font-black text-slate-800 tracking-tight capitalize">
            {location.pathname.split('/').pop()}
          </h2>
        </header>
        
        <Outlet />
      </main>
    </div>
  );
}