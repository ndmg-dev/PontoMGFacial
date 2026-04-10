import { useState, useEffect } from "react";
import { Clock, UserCheck, Users, Loader2 } from "lucide-react";

interface TimeLog {
  id: number;
  employeeName: string;
  recordType: string;
  timestamp: string;
}

interface Stats {
  presentes: number;
  batidas: number;
  equipe: number;
}

export default function Dashboard() {
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [stats, setStats] = useState<Stats>({ presentes: 0, batidas: 0, equipe: 0 });
  const [loading, setLoading] = useState(true);

  const API_URL = "http://10.0.0.232:3333";

  const fetchData = async () => {
    try {
      // Adicionamos ?t=Date.now() para evitar que o navegador use dados antigos (cache)
      const t = Date.now();
      const [logsRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/logs?t=${t}`),
        fetch(`${API_URL}/api/stats?t=${t}`)
      ]);

      if (!logsRes.ok || !statsRes.ok) throw new Error("Erro na API");

      const logsData = await logsRes.json();
      const statsData = await statsRes.json();

      setLogs(logsData);
      setStats(statsData);
    } catch {
      console.warn("API Offline...");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Atualiza a cada 3 segundos para você ver o resultado quase instantâneo
    const interval = setInterval(fetchData, 3000); 
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="p-8 space-y-8 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6">
          <div className="bg-green-100 p-4 rounded-2xl text-green-600"><UserCheck size={32} /></div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Presentes</p>
            <h3 className="text-3xl font-black text-slate-800">{stats.presentes}</h3>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6">
          <div className="bg-blue-100 p-4 rounded-2xl text-blue-600"><Clock size={32} /></div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Batidas</p>
            <h3 className="text-3xl font-black text-slate-800">{stats.batidas}</h3>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-6">
          <div className="bg-purple-100 p-4 rounded-2xl text-purple-600"><Users size={32} /></div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Equipe Total</p>
            <h3 className="text-3xl font-black text-slate-800">{stats.equipe}</h3>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[40px] border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex justify-between items-center font-black text-slate-800">
          FLUXO DE HOJE {loading && <Loader2 className="animate-spin ml-4 text-slate-300" />}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[11px] font-black text-slate-400 uppercase tracking-widest">
              <tr>
                <th className="p-8">Colaborador</th>
                <th className="p-8">Evento</th>
                <th className="p-8 text-right">Horário</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={3} className="p-20 text-center text-slate-400 font-bold uppercase text-xs">
                    Nenhum registro hoje.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-all">
                    <td className="p-8 font-bold text-slate-700">{log.employeeName}</td>
                    <td className="p-8 font-bold text-slate-400 uppercase text-[10px]">{log.recordType}</td>
                    <td className="p-8 font-bold text-slate-800 text-right tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}