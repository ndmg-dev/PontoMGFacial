import { Link, Outlet, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  UserCircle, 
  LogOut, 
  ScanFace,
  Settings
} from "lucide-react"; 
import { getActorName, getActorPicture } from "../../config";

export default function Layout() {
  const location = useLocation();

  const navItems = [
    { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Cadastrar Biometria", path: "/admin/biometria", icon: ScanFace },
    { name: "Equipe", path: "/admin/equipe", icon: Users },
    { name: "Relatórios", path: "/admin/relatorios", icon: FileText },
    { name: "Configurações", path: "/admin/config", icon: Settings },
    { name: "Meu Perfil", path: "/admin/perfil", icon: UserCircle },
  ];

  return (
    <div className="flex h-screen bg-[#0B1120] text-slate-300 font-sans">
      
      <aside className="w-64 bg-[#111827] border-r border-slate-800 flex flex-col transition-all duration-300">
        
        <div className="p-6 border-b border-slate-800 flex justify-center">
          <div className="flex flex-col items-center">
            <h1 className="text-4xl font-black italic tracking-tighter">
              <span style={{ color: "#d8d9db" }}>Ponto</span>
              <span style={{ color: "#03DAC6" }}>MG</span>
            </h1>
            <p style={{ color: "#03DAC6" }} className="text-[9px] font-bold text-slate-500 tracking-[0.2em] mt-1 uppercase">
              Painel Gerencial
            </p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center w-full px-4 py-3 rounded-xl transition-all duration-200 group ${
                  isActive
                    ? "bg-slate-800/80 text-white shadow-[inset_4px_0_0_0_#03DAC6]" // <-- Barrinha lateral com a cor exata
                    : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
                }`}
              >
                <Icon
                  className={`w-5 h-5 mr-3 transition-colors ${
                    isActive ? "text-[#03DAC6]" : "text-slate-500 group-hover:text-slate-300" // <-- Ícone com a cor exata
                  }`}
                />
                <span className="font-medium">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center border-2 border-[#03DAC6]/50 shadow-[0_0_10px_rgba(3,218,198,0.2)] overflow-hidden">
              {getActorPicture() ? (
                <img src={getActorPicture()!} alt={getActorName()} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="text-sm font-bold text-[#03DAC6]">{getActorName().charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-white truncate">{getActorName()}</p>
              <p className="text-[10px] font-black text-slate-500 tracking-widest truncate uppercase">GESTOR</p>
            </div>
          </div>
          
          <button 
            onClick={() => {
              localStorage.removeItem("lookin_token");
              localStorage.removeItem("lookin_admin");
              window.location.href = "/login";
            }}
            className="flex items-center w-full px-4 py-2 text-sm font-medium text-slate-400 rounded-lg hover:text-red-400 hover:bg-red-400/10 transition-colors group"
          >
            <LogOut className="w-4 h-4 mr-3 transition-colors group-hover:text-red-400" />
            Encerrar Sessão
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          <Outlet /> 
        </div>
      </main>
      
    </div>
  );
}