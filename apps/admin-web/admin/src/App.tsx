import { useState, useEffect } from "react";
import {
  UserPlus,
  LayoutDashboard,
  ShieldCheck,
  User,
  Mail,
  ArrowRight,
  Clock,
  Users,
  Trash2,
  FileText,
  Download,
} from "lucide-react";
import AdminFaceRegister from "./components/AdminFaceRegister";

interface TimeLog {
  id: string;
  timestamp: string;
  status: string;
  employee: { name: string; email: string };
}

interface Employee {
  id: string;
  name: string;
  email: string;
  faceDescriptor: string | null;
}

interface ReportData {
  name: string;
  email: string;
  totalHours: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "register" | "team" | "reports"
  >("dashboard");
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [team, setTeam] = useState<Employee[]>([]);
  const [reports, setReports] = useState<ReportData[]>([]);

  // Mês atual em formato YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  useEffect(() => {
    if (activeTab === "dashboard") {
      fetch("http://localhost:3333/api/logs")
        .then((res) => res.json())
        .then(setLogs);
    } else if (activeTab === "team") {
      fetchTeam();
    } else if (activeTab === "reports") {
      fetchReports();
    }
  }, [activeTab, selectedMonth]);

  const fetchTeam = () => {
    fetch("http://localhost:3333/employees")
      .then((res) => res.json())
      .then(setTeam);
  };

  const fetchReports = () => {
    fetch(`http://localhost:3333/api/reports?month=${selectedMonth}`)
      .then((res) => res.json())
      .then(setReports)
      .catch((err) => console.error("Erro ao buscar relatórios", err));
  };

  // Lógica de exportação para CSV
  const exportToCSV = () => {
    if (reports.length === 0)
      return alert("Não há dados para exportar neste mês.");

    // Cabeçalho
    let csvContent = "Nome;Email;Total de Horas\n";

    // Linhas
    reports.forEach((row) => {
      csvContent += `${row.name};${row.email};${row.totalHours}\n`;
    });

    // Cria o arquivo e força o download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `fechamento_ponto_${selectedMonth}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setMessage({ text: "Criando colaborador...", type: "info" });

    try {
      const response = await fetch("http://localhost:3333/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, email: newEmail }),
      });

      if (response.ok) {
        setMessage({
          text: "✅ Colaborador criado! Agora capture o rosto ao lado.",
          type: "success",
        });
        setNewName("");
        setNewEmail("");
      } else {
        const error = await response.json();
        setMessage({
          text: `❌ ${error.error || "Erro ao criar"}`,
          type: "error",
        });
      }
    } catch {
      setMessage({ text: "❌ Servidor offline.", type: "error" });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteEmployee = async (id: string, name: string) => {
    if (
      !window.confirm(
        `Tem certeza que deseja excluir ${name}? Isso apagará a biometria dele.`,
      )
    )
      return;

    try {
      const response = await fetch(`http://localhost:3333/employees/${id}`, {
        method: "DELETE",
      });
      if (response.ok) fetchTeam();
      else alert("Erro ao excluir colaborador.");
    } catch {
      alert("Erro de conexão com o servidor.");
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans overflow-hidden">
      {/* Sidebar Lateral */}
      <aside className="w-72 bg-slate-900 text-white p-8 flex flex-col gap-10 shadow-2xl z-10">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-lg shadow-lg shadow-red-900/40">
            <ShieldCheck size={24} />
          </div>
          <h1 className="text-2xl font-black tracking-tighter uppercase italic">
            Ponto<span className="text-red-500">MG</span>
          </h1>
        </div>

        <nav className="flex flex-col gap-3">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex items-center gap-4 p-4 rounded-xl font-bold transition-all ${activeTab === "dashboard" ? "bg-red-600 shadow-lg" : "hover:bg-white/5 text-slate-400 hover:text-white"}`}
          >
            <LayoutDashboard size={20} /> Dashboard
          </button>
          <button
            onClick={() => setActiveTab("register")}
            className={`flex items-center gap-4 p-4 rounded-xl font-bold transition-all ${activeTab === "register" ? "bg-red-600 shadow-lg" : "hover:bg-white/5 text-slate-400 hover:text-white"}`}
          >
            <UserPlus size={20} /> Nova Biometria
          </button>
          <button
            onClick={() => setActiveTab("team")}
            className={`flex items-center gap-4 p-4 rounded-xl font-bold transition-all ${activeTab === "team" ? "bg-red-600 shadow-lg" : "hover:bg-white/5 text-slate-400 hover:text-white"}`}
          >
            <Users size={20} /> Equipe
          </button>
          <button
            onClick={() => setActiveTab("reports")}
            className={`flex items-center gap-4 p-4 rounded-xl font-bold transition-all ${activeTab === "reports" ? "bg-red-600 shadow-lg" : "hover:bg-white/5 text-slate-400 hover:text-white"}`}
          >
            <FileText size={20} /> Relatórios
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-white/10 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
          v1.0.0 - Sistema Facial
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 p-12 overflow-y-auto">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-1">
              Gerenciamento
            </p>
            <h2 className="text-4xl font-black text-slate-800 tracking-tight">
              {activeTab === "dashboard" && "Fluxo de Presença"}
              {activeTab === "register" && "Registro de Biometria"}
              {activeTab === "team" && "Gestão de Equipe"}
              {activeTab === "reports" && "Fechamento Mensal"}
            </h2>
          </div>
          <div className="text-right flex items-center gap-4 bg-white p-3 px-5 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <span className="block text-sm font-black text-slate-800">
                Administrador
              </span>
              <span className="text-[10px] text-red-500 font-bold uppercase tracking-tighter">
                PontoMG
              </span>
            </div>
            <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center font-black text-slate-400 border border-slate-200">
              A
            </div>
          </div>
        </header>

        <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          {/* TAB 1: DASHBOARD (Omitido aqui por espaço, use o mesmo de antes) */}
          {activeTab === "dashboard" && (
            <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 border-b border-slate-100">
                  <tr>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                      Colaborador
                    </th>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                      Horário da Batida
                    </th>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {logs.length > 0 ? (
                    logs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/80 transition-colors group"
                      >
                        <td className="p-6 flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center font-bold text-slate-400 group-hover:bg-red-100 group-hover:text-red-600 transition-colors">
                            {log.employee.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-700">
                              {log.employee.name}
                            </p>
                            <p className="text-xs text-slate-400 font-medium">
                              {log.employee.email}
                            </p>
                          </div>
                        </td>
                        <td className="p-6 text-slate-500 font-bold tabular-nums">
                          {new Date(log.timestamp).toLocaleString("pt-BR")}
                        </td>
                        <td className="p-6">
                          <span className="bg-green-100 text-green-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-green-200">
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={3}
                        className="p-20 text-center text-slate-400 font-medium"
                      >
                        Nenhum registro encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: GESTÃO DE EQUIPE (Omitido por espaço, use o mesmo de antes) */}
          {activeTab === "team" && (
            <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 border-b border-slate-100">
                  <tr>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                      Colaborador
                    </th>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                      Status da Biometria
                    </th>
                    <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em] text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {team.length > 0 ? (
                    team.map((emp) => (
                      <tr
                        key={emp.id}
                        className="hover:bg-slate-50/80 transition-colors group"
                      >
                        <td className="p-6 flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center font-bold text-slate-400">
                            {emp.name.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-700">
                              {emp.name}
                            </p>
                            <p className="text-xs text-slate-400 font-medium">
                              {emp.email}
                            </p>
                          </div>
                        </td>
                        <td className="p-6">
                          {emp.faceDescriptor ? (
                            <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                              Biometria Ativa
                            </span>
                          ) : (
                            <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                              Pendente
                            </span>
                          )}
                        </td>
                        <td className="p-6 text-right">
                          <button
                            onClick={() =>
                              handleDeleteEmployee(emp.id, emp.name)
                            }
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={3}
                        className="p-20 text-center text-slate-400 font-medium"
                      >
                        Nenhum colaborador cadastrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: REGISTRO (Omitido por espaço, use o mesmo de antes) */}
          {activeTab === "register" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <div className="bg-white p-10 rounded-[32px] shadow-sm border border-slate-200 space-y-8 h-fit">
                <div className="flex items-center gap-4">
                  <div className="bg-slate-100 p-3 rounded-2xl text-slate-900">
                    <User size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800">
                      1. Cadastro Nominal
                    </h3>
                    <p className="text-slate-400 text-sm font-medium">
                      Inicie inserindo os dados no sistema.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleCreateEmployee} className="space-y-4">
                  <div className="relative group">
                    <User
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-red-500 transition-colors"
                      size={18}
                    />
                    <input
                      type="text"
                      placeholder="Nome Completo"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/5 transition-all font-medium"
                      required
                    />
                  </div>
                  <div className="relative group">
                    <Mail
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-red-500 transition-colors"
                      size={18}
                    />
                    <input
                      type="email"
                      placeholder="E-mail Corporativo"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/5 transition-all font-medium"
                      required
                    />
                  </div>
                  <button
                    disabled={isCreating}
                    className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-slate-800 transition-all disabled:opacity-50"
                  >
                    Salvar Colaborador <ArrowRight size={18} />
                  </button>
                </form>

                {message.text && (
                  <div
                    className={`p-4 rounded-2xl text-sm font-bold text-center ${message.type === "success" ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}
                  >
                    {message.text}
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="flex items-center gap-4 px-2">
                  <div className="bg-red-50 p-3 rounded-2xl text-red-600">
                    <Clock size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800">
                      2. Captura Biométrica
                    </h3>
                    <p className="text-slate-400 text-sm font-medium">
                      Selecione o nome acima e capture o rosto.
                    </p>
                  </div>
                </div>
                <AdminFaceRegister />
              </div>
            </div>
          )}

          {/* TAB 4: RELATÓRIOS (NOVO) */}
          {activeTab === "reports" && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-white p-6 rounded-[32px] shadow-sm border border-slate-200">
                <div className="flex items-center gap-4">
                  <label className="font-bold text-slate-700">
                    Selecione o Mês:
                  </label>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-slate-50 border border-slate-200 p-3 rounded-xl outline-none font-medium"
                  />
                </div>
                <button
                  onClick={exportToCSV}
                  disabled={reports.length === 0}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-black uppercase tracking-widest text-xs py-4 px-6 rounded-2xl transition-colors disabled:opacity-50"
                >
                  <Download size={18} /> Exportar Excel (.CSV)
                </button>
              </div>

              <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50/50 border-b border-slate-100">
                    <tr>
                      <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                        Colaborador
                      </th>
                      <th className="p-6 font-bold text-[11px] text-slate-400 uppercase tracking-[0.2em]">
                        Horas Trabalhadas no Mês
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {reports.length > 0 ? (
                      reports.map((row) => (
                        <tr
                          key={row.email}
                          className="hover:bg-slate-50/80 transition-colors group"
                        >
                          <td className="p-6 flex items-center gap-4">
                            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center font-bold text-slate-400">
                              {row.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold text-slate-700">
                                {row.name}
                              </p>
                              <p className="text-xs text-slate-400 font-medium">
                                {row.email}
                              </p>
                            </div>
                          </td>
                          <td className="p-6">
                            <span className="font-black tabular-nums text-slate-700 text-lg">
                              {row.totalHours}
                            </span>
                            <span className="text-xs text-slate-400 ml-1 font-bold">
                              hrs
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={2}
                          className="p-20 text-center text-slate-400 font-medium"
                        >
                          Nenhum dado encontrado para este mês.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
