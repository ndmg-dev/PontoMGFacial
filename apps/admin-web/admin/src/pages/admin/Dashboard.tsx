import { useState, useEffect, useCallback } from "react";
import { API_URL, fetchApi } from "../../config";

import { Users, Clock, LogIn, LogOut, Coffee, Activity } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface StatData {
  presentes: number;
  batidas: number;
  equipe: number;
}

interface LogData {
  id: number;
  employeeName: string;
  recordType: string;
  timestamp: string;
}

export default function DashboardAdmin() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<StatData>({
    presentes: 0,
    batidas: 0,
    equipe: 0,
  });
  const [logs, setLogs] = useState<LogData[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any>({ incompleteBatidas: 0, absencesToday: 0 });
  const [loading, setLoading] = useState(true);


  const loadData = useCallback(async () => {
    try {
      const resStats = await fetchApi("/api/stats");
      if (resStats.ok) setStats(await resStats.json());

      const resLogs = await fetchApi("/api/logs");
      if (resLogs.ok) setLogs(await resLogs.json());

      const resAnalytics = await fetchApi("/api/analytics/dashboard");
      if (resAnalytics.ok) {
        const analyticsData = await resAnalytics.json();
        setChartData(analyticsData.chartData || []);
        setAlerts(analyticsData.alerts || { incompleteBatidas: 0, absencesToday: 0 });
      }
    } catch (e) {

      console.error("Erro ao carregar dados do dashboard:", e);
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    const triggerLoad = () => {
      (async () => {
        await loadData();
      })();
    };

    triggerLoad();
    const interval = setInterval(triggerLoad, 10000);

    return () => clearInterval(interval);
  }, [loadData]);

  const getRecordIcon = (type: string) => {
    switch (type) {
      case "ENTRADA":
        return <LogIn size={16} className="text-cyan-400" />;
      case "SAÍDA":
        return <LogOut size={16} className="text-red-400" />;
      case "SAÍDA INTERVALO":
        return <Coffee size={16} className="text-amber-400" />;
      case "RETORNO INTERVALO":
        return <LogIn size={16} className="text-blue-400" />;
      default:
        return <Clock size={16} className="text-slate-400" />;
    }
  };

  const getRecordStyles = (type: string) => {
    switch (type) {
      case "ENTRADA":
        return "bg-cyan-400/10 text-cyan-400 border-cyan-400/20";
      case "SAÍDA":
        return "bg-red-400/10 text-red-400 border-red-400/20";
      case "SAÍDA INTERVALO":
        return "bg-amber-400/10 text-amber-400 border-amber-400/20";
      case "RETORNO INTERVALO":
        return "bg-blue-400/10 text-blue-400 border-blue-400/20";
      default:
        return "bg-slate-400/10 text-slate-400 border-slate-400/20";
    }
  };

  // Cálculo para o Gráfico de Anel
  const percentage =
    stats.equipe > 0 ? Math.round((stats.presentes / stats.equipe) * 100) : 0;
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col gap-8 w-full text-slate-200 relative">
      {/* Efeito de Luz no Fundo (Glow) */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none -z-10" />

      {/* Header Sleek */}
      <header className="flex justify-between items-start border-b border-slate-800/60 pb-6">
        <div className="flex flex-col">
          <h1 className="text-4xl font-black italic tracking-tighter">
            <span style={{ color: "#d8d9db" }}>Ponto</span>
            <span style={{ color: "#03DAC6" }}>MG</span>
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/40 backdrop-blur-md border border-slate-700/50 rounded-xl">
            {/* Aqui está a bolinha pulsante com a cor oficial do Ponto MG */}
            <div className="w-2 h-2 rounded-full bg-[#03DAC6] animate-pulse" />
            <span className="text-sm font-bold text-slate-300">AO VIVO</span>
          </div>
          <div className="px-5 py-2 bg-gradient-to-r from-slate-800 to-slate-900 border border-slate-700/50 rounded-xl font-mono text-lg font-bold text-white shadow-lg">
            {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      </header>

      {/* Grid de Cards Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* GRÁFICO DE TENDÊNCIA (Spans 2 columns) */}
        <div className="lg:col-span-2 relative bg-slate-800/40 backdrop-blur-sm border border-slate-700/50 rounded-3xl p-6 overflow-hidden">
           <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Registro Semanal</h3>
                <p className="text-[10px] text-slate-500">Volume de batidas nos últimos 7 dias</p>
              </div>
              <Activity className="text-[#03DAC6] w-5 h-5 opacity-20" />
           </div>

           <div className="h-40 w-full flex items-end gap-2 px-2">
              {chartData.map((d, i) => {
                const max = Math.max(...chartData.map(cd => cd.count), 1);
                const height = (d.count / max) * 100;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                    <div className="relative w-full flex flex-col items-center justify-end h-32">
                       <div 
                         style={{ height: `${height}%` }}
                         className="w-full max-w-[12px] bg-gradient-to-t from-cyan-600/20 to-[#03DAC6] rounded-t-full transition-all duration-1000 group-hover:from-cyan-500 group-hover:to-cyan-300 shadow-[0_0_15px_rgba(3,218,198,0.2)]"
                       />
                       <div className="absolute -top-6 bg-slate-900 border border-slate-700 px-2 py-1 rounded text-[10px] opacity-0 group-hover:opacity-100 transition-opacity z-10">
                         {d.count} batidas
                       </div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{d.date}</span>
                  </div>
                )
              })}
           </div>
        </div>

        {/* PAINEL DE ALERTAS */}
        <div className="bg-slate-800/40 backdrop-blur-sm border border-slate-700/50 rounded-3xl p-6">
           <div className="flex justify-between items-center mb-6">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Alertas de Gestão</h3>
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
           </div>
           
           <div className="space-y-4">
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center gap-3">
                 <div className="text-rose-400 font-black text-xl">{alerts.incompleteBatidas}</div>
                 <div className="text-[10px] text-slate-400 font-medium leading-tight">Batidas Incompletas na última semana</div>
              </div>
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center gap-3">
                 <div className="text-amber-400 font-black text-xl">{alerts.absencesToday}</div>
                 <div className="text-[10px] text-slate-400 font-medium leading-tight">Colaboradores ausentes hoje</div>
              </div>
              <button 
                onClick={() => navigate('/admin/relatorios')}
                className="w-full py-2 text-[10px] font-black text-[#03DAC6] uppercase tracking-widest bg-cyan-500/5 border border-cyan-500/10 rounded-xl hover:bg-cyan-500/10 transition-all"
              >
                Auditar Todos
              </button>
           </div>
        </div>

        {/* STAT BOXES (EQUIPE + PRESENTES) */}
        <div className="flex flex-col gap-6">
           <div className="flex-1 bg-slate-800/40 border border-slate-700/50 rounded-3xl p-5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-slate-500 tracking-widest">EQUIPE</span>
              <div className="flex items-baseline gap-2">
                 <span className="text-4xl font-black text-white">{stats.equipe}</span>
                 <Users size={14} className="text-slate-600" />
              </div>
           </div>
           <div className="flex-1 bg-[#03DAC6]/10 border border-[#03DAC6]/20 rounded-3xl p-5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-[#03DAC6] tracking-widest">HOJE</span>
              <div className="flex items-baseline gap-2">
                 <span className="text-4xl font-black text-[#03DAC6]">{stats.presentes}</span>
                 <div className="text-[10px] font-bold text-[#03DAC6] opacity-60">ATIVOS</div>
              </div>
           </div>
        </div>

      </div>

      {/* Feed de Atividades (Antiga Tabela) */}
      <div className="bg-slate-800/30 backdrop-blur-md border border-slate-700/50 rounded-3xl p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 bg-cyan-400/10 rounded-lg">
            <Activity className="text-cyan-400 w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-white">Últimos Registros</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/50 text-xs font-bold text-slate-500 tracking-wider">
                <th className="pb-4 pl-4 font-medium uppercase">Colaborador</th>
                <th className="pb-4 font-medium uppercase">Ação Realizada</th>
                <th className="pb-4 pr-4 font-medium uppercase text-right">
                  Horário
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {logs.map((log) => {
                const dateObj = new Date(log.timestamp.replace(" ", "T"));
                const timeStr = dateObj.toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });

                return (
                  <tr
                    key={log.id}
                    className="group hover:bg-slate-700/20 transition-colors duration-200"
                  >
                    {/* Nome */}
                    <td className="py-4 pl-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300 border border-slate-600 group-hover:border-slate-500 transition-colors">
                          {log.employeeName.charAt(0)}
                        </div>
                        <span className="font-semibold text-slate-200">
                          {log.employeeName}
                        </span>
                      </div>
                    </td>

                    {/* Badge de Status */}
                    <td className="py-4">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold tracking-wide ${getRecordStyles(log.recordType)}`}
                      >
                        {getRecordIcon(log.recordType)}
                        {log.recordType}
                      </div>
                    </td>

                    {/* Horário */}
                    <td className="py-4 pr-4 text-right">
                      <span className="font-mono text-sm text-slate-400 group-hover:text-slate-300 transition-colors">
                        {timeStr}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {logs.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <Clock className="w-8 h-8 opacity-20" />
                      <span className="font-medium">
                        Nenhum registro encontrado hoje.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
