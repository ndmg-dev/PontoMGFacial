import React, { useState, useEffect } from "react";
import { 
  FileText, 
  Download, 
  Calendar, 
  ChevronLeft, 
  ChevronRight,
  FileSpreadsheet
} from "lucide-react";

interface ReportData {
  id: string;
  name: string;
  email: string;
  totalHours: string;
  daysPresent: number;
  status: "OK" | "PENDENTE";
}

export default function Reports() {
  // 1. Declaramos o estado com a tipagem correta
  const [reports, setReports] = useState<ReportData[]>([]);
  
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  
  useEffect(() => {
    const fetchRealData = async () => {
      try {
        const res = await fetch(`http://localhost:3333/api/reports?month=${selectedMonth}`);
        
        if (!res.ok) throw new Error("Erro ao buscar dados do servidor");
        
        const data = await res.json();
        setReports(data);
      } catch (err) {
        console.error("Erro na requisição:", err);
      }
    };

    fetchRealData();
  }, [selectedMonth]);

  const handleExport = () => {
    if (reports.length === 0) return;
    let csv = "Nome;Horas\n";
    reports.forEach(r => csv += `${r.name};${r.totalHours}\n`);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ponto.csv";
    a.click();
  };

  return (
    <div className="space-y-8 p-4 animate-in fade-in duration-700">
      {/* Filtro */}
      <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-200 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Calendar className="text-red-600" />
          <input 
            type="month" 
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="font-bold outline-none"
          />
        </div>
        <button onClick={handleExport} className="bg-green-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2">
          <Download size={18} /> Exportar
        </button>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b flex justify-between items-center">
          <h3 className="font-black text-slate-800 flex items-center gap-2">
            <FileText size={20} /> Relatórios Mensais
          </h3>
          <div className="flex gap-2">
            <ChevronLeft size={20} className="text-slate-300" />
            <ChevronRight size={20} className="text-slate-300" />
          </div>
        </div>
        
        <table className="w-full text-left">
          <tbody className="divide-y">
            {reports.map(r => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="p-6 font-bold">{r.name}</td>
                <td className="p-6 text-slate-500">{r.totalHours} hrs</td>
                <td className="p-6 text-right">
                   <FileSpreadsheet size={18} className="inline text-slate-300" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}