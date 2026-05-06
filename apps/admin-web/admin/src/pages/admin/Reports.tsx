import { useState, useEffect, Fragment } from "react";
import { 
  FileText, 
  Calendar, 
  Search, 
  ChevronRight, 
  Download,
  Printer,
  XCircle,
  FileBarChart,
  Clock,
  User,
  AlertCircle,
  Pencil,
  CheckCircle2,
  TrendingUp,
  Mail,
  Send
} from 'lucide-react';
import { API_URL, getActorName, fetchApi } from "../../config";

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface Employee {
  id: string;
  name: string;
  position?: string;
  workload?: number;
}

interface AnalyticsData {
  employeeId: string;
  employeeName: string;
  date: string;
  totalMinutes: number;
  workedHours: string;
  balanceMinutes: number;
  isComplete: boolean;
  status: string;
  arrivalStatus: string;
  arrivalTime: string;
  items: any[];
  justification?: string;
}

export default function ReportsAdmin() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [analytics, setAnalytics] = useState<AnalyticsData[]>([]);
  const [loading, setLoading] = useState(true);
  const [justifyingDay, setJustifyingDay] = useState<any>(null);
  const [justificationReason, setJustificationReason] = useState('');
  const [savingJustification, setSavingJustification] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [justificationHistory, setJustificationHistory] = useState<any[]>([]);
  const [justificationType, setJustificationType] = useState('ABONO');
  const [isGestorOverride, setIsGestorOverride] = useState(true);
  const [companyInfo, setCompanyInfo] = useState({ name: '', cnpj: '', address: '' });
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [isFrozen, setIsFrozen] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  
  // Estados para Ajuste Manual de Ponto
  const [editingDay, setEditingDay] = useState<any>(null);
  const [manualTime, setManualTime] = useState("");
  const [manualType, setManualType] = useState("Entrada");
  const [manualReason, setManualReason] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [sendingReports, setSendingReports] = useState(false);

  const handleSendReports = async () => {
    const isSingle = !!selectedEmpId;
    const msg = isSingle 
      ? "Isso enviará o resumo mensal por e-mail apenas para o colaborador selecionado. Deseja continuar?"
      : "Isso enviará o resumo mensal por e-mail para TODOS os colaboradores (que possuam e-mail cadastrado). Deseja continuar?";
      
    if (!confirm(msg)) return;
    
    setSendingReports(true);
    try {
      const res = await fetchApi("/api/reports/send-monthly", { 
        method: "POST",
        body: JSON.stringify({ 
          employeeId: isSingle ? selectedEmpId : undefined,
          reportMonth
        })
      });
      const data = await res.json();
      if (res.ok) alert(data.message);
      else alert(`Erro ao disparar: ${data.error}`);
    } catch (e) {
      alert("Erro de conexão ao tentar enviar os relatórios.");
    } finally {
      setSendingReports(false);
    }
  };

  const toggleDate = (dateKey: string) => {
    setExpandedDates(prev => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const toggleAllDates = () => {
    const allDates = Array.from(new Set(analytics.map(a => a.date)));
    const allExpanded = allDates.every(d => expandedDates[d]);
    
    const newState: Record<string, boolean> = {};
    allDates.forEach(d => {
      newState[d] = !allExpanded;
    });
    setExpandedDates(newState);
  };
  // 1. Carregar lista de funcionários para o filtro
  const fetchEmployees = async () => {
    try {
      const res = await fetchApi("/employees");
      const data = await res.json();
      setEmployees(data);
    } catch (error) {
      console.error("Erro ao buscar funcionários:", error);
    }
  };


  // 2. Carregar Analytics (Banco de Horas)
  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const year = reportMonth.split('-')[0];
      const month = reportMonth.split('-')[1];
      const startDate = `${reportMonth}-01`;
      const endDate = new Date(Number(year), Number(month), 0).toISOString().split('T')[0];

      const url = `/api/reports/analytics?employeeId=${selectedEmpId}&startDate=${startDate}&endDate=${endDate}`;
      const res = await fetchApi(url);
      const data = await res.json();
      
      setAnalytics(data.days || []);
      setIsFrozen(data.isFrozen || false);
    } catch (error) {
      console.error("Erro ao carregar analytics:", error);
      setAnalytics([]);
    } finally {
      setLoading(false);
    }
  };


  const fetchCompanyInfo = async () => {
    try {
      const res = await fetchApi("/api/settings");
      const data = await res.json();
      setCompanyInfo({
        name: data.find((s: any) => s.key === 'COMPANY_NAME')?.value || 'Ponto MG',
        cnpj: data.find((s: any) => s.key === 'COMPANY_CNPJ')?.value || '00.000.000/0001-00',
        address: data.find((s: any) => s.key === 'COMPANY_ADDRESS')?.value || 'Rua Corporativa, 123'
      });
    } catch (e) {
      console.error(e);
    }
  };


  useEffect(() => {
    fetchEmployees();
    fetchCompanyInfo();
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [selectedEmpId, reportMonth]);

  // Cálculos de Resumo
  const totalWorkedMinutes = analytics.reduce((acc, curr) => acc + curr.totalMinutes, 0);
  const totalBalanceMinutes = analytics.reduce((acc, curr) => acc + curr.balanceMinutes, 0);
  
  const formatMinutes = (minutes: number) => {
    const isNeg = minutes < 0;
    const absMins = Math.abs(Math.round(minutes));
    const h = Math.floor(absMins / 60);
    const m = absMins % 60;
    return `${isNeg ? '-' : '+'}${h}h ${m}m`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Extra': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Débito': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'Justificado': return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  const handleOpenJustify = async (day: any) => {
    setJustifyingDay(day);
    setJustificationReason(''); 
    setJustificationType('ABONO');
    setIsGestorOverride(false);
    
    // Busca histórico
    try {
      const res = await fetchApi(`/api/justifications/${day.employeeId}/${day.date}`);
      const data = await res.json();
      setJustificationHistory(data);
    } catch (error) {
      console.error("Erro ao buscar histórico:", error);
    }
  };


  const handleSaveJustification = async () => {
    if (!justifyingDay || !justificationReason.trim()) return;
    
    setSavingJustification(true);
    try {
      const response = await fetchApi("/api/justifications", {
        method: 'POST',
        body: JSON.stringify({
          employeeId: justifyingDay.employeeId,
          date: justifyingDay.date,
          reason: justificationReason,
          type: justificationType,
          isGestorOverride,
          approvedBy: getActorName()
        })
      });


      if (response.ok) {
        setJustifyingDay(null);
        setJustificationReason('');
        fetchAnalytics(); // Recarrega os dados para mostrar o abono aplicado
      }
    } catch (err) {
      console.error("Erro ao salvar justificativa:", err);
    } finally {
      setSavingJustification(false);
    }
  };

  const handleDeleteJustification = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta justificativa?")) return;
    
    try {
      const res = await fetchApi(`/api/justifications/${id}?actorName=${getActorName()}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setJustificationHistory(prev => prev.filter(j => j.id !== id));
        fetchAnalytics();
      }
    } catch (error) {
      console.error("Erro ao excluir justificativa:", error);
    }
  };


  const handleOpenManual = (day: any) => {
    setEditingDay(day);
    setManualTime("");
    setManualType("Entrada");
    setManualReason("");
  };

  const handleSaveManual = async (logId?: string) => {
    if (!editingDay) return;
    setSavingManual(true);
    
    try {
      const url = logId ? `/api/timeLogs/${logId}` : '/api/timeLogs';
      const method = logId ? 'PATCH' : 'POST';
      
      const [h, m] = manualTime.split(':');
      const timestamp = new Date(editingDay.date + 'T12:00:00');
      timestamp.setHours(parseInt(h), parseInt(m), 0, 0);

      const res = await fetchApi(url, {
        method,
        body: JSON.stringify({
          employeeId: editingDay.employeeId,
          timestamp: timestamp.toISOString(),
          recordType: manualType,
          reason: manualReason,
          actorName: getActorName()
        })
      });


      if (res.ok) {
        setManualTime("");
        setManualReason("");
        // Atualiza os dados do dia no estado local para feedback imediato ou recarrega tudo
        fetchAnalytics();
      }
    } catch (error) {
      console.error("Erro ao salvar ajuste manual:", error);
    } finally {
      setSavingManual(false);
    }
  };

  const handleDeleteManual = async (logId: string) => {
    if (!confirm("Tem certeza que deseja excluir este registro de ponto?")) return;
    
    try {
      const res = await fetchApi(`/api/timeLogs/${logId}?actorName=${getActorName()}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchAnalytics();
      }
    } catch (error) {
      console.error("Erro ao excluir ponto:", error);
    }
  };




  // 4. Geração de Relatórios PDF
  // 4. Geração de Relatórios PDF (V7.0 - Premium)
  const exportToPDF = (individual = false) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    let empsToProcess = [];
    if (individual && selectedEmpId) {
      empsToProcess = employees.filter(e => e.id === selectedEmpId);
    } else {
      // Pega todos que têm registros em 'analytics' para evitar páginas em branco
      const uniqueEmpIds = Array.from(new Set(analytics.map(a => a.employeeId)));
      empsToProcess = employees.filter(e => uniqueEmpIds.includes(e.id));
    }

    if (empsToProcess.length === 0) {
       alert("Sem dados para exportar.");
       return;
    }

    empsToProcess.forEach((emp, index) => {
      if (index > 0) doc.addPage();
      
      // 1. Dados da Empresa
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(0, 0, 0); // Preto Puro
      doc.text("ESPELHO DE REGISTRO DE PONTO", 14, 20);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(60, 60, 60);
      doc.text(`Identificador do Sistema: POTNO MG-PRO`, 14, 26);
      doc.text(`Data de Emissão: ${new Date().toLocaleString('pt-BR')}`, pageWidth - 14, 26, { align: 'right' });
      
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.5);
      doc.line(14, 32, pageWidth - 14, 32);

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(companyInfo.name || 'EMPRESA NÃO CONFIGURADA', 14, 42);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`CNPJ: ${companyInfo.cnpj}`, 14, 48);
      doc.text(`Endereço: ${companyInfo.address}`, 14, 53);

      // 2. Dados do Colaborador
      doc.setFont("helvetica", "bold");
      doc.text(`COLABORADOR: ${emp?.name.toUpperCase()}`, 14, 65);
      doc.setFont("helvetica", "normal");
      doc.text(`Cargo: ${emp?.position || '-'}  |  Carga Horária: ${emp?.workload || 8}h  |  Mês/Ano: ${reportMonth}`, 14, 70);

      // 3. Folha de Ponto
      const empAnalytics = analytics.filter(a => a.employeeId === emp.id).sort((a,b) => a.date.localeCompare(b.date));
      let totalBalance = 0;

      const tableData = empAnalytics.map(item => {
        totalBalance += item.balanceMinutes;
        return [
          new Date(item.date + 'T12:00:00').toLocaleDateString('pt-BR'),
          item.items[0]?.timestamp ? new Date(item.items[0].timestamp).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'}) : '-',
          item.items[1]?.timestamp ? new Date(item.items[1].timestamp).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'}) : '-',
          item.items[2]?.timestamp ? new Date(item.items[2].timestamp).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'}) : '-',
          item.items[3]?.timestamp ? new Date(item.items[3].timestamp).toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'}) : '-',
          `${item.balanceMinutes >= 0 ? '+' : ''}${item.balanceMinutes}m`,
          item.justification ? 'ABONADO' : item.items.length === 0 ? 'FALTA' : 'NORMAL'
        ];
      });

      autoTable(doc, {
        head: [['DATA', 'ENT 1', 'SAÍ ALM', 'RET ALM', 'SAÍ 1', 'SALDO', 'STATUS']],
        body: tableData,
        startY: 75,
        theme: 'grid',
        styles: { fontSize: 7, font: 'helvetica', cellPadding: 2 },
        headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255], fontStyle: 'bold' },
        columnStyles: { 5: { fontStyle: 'bold' }, 6: { fontSize: 6 } }
      });

      // 4. Resumo e Horas Extras
      let finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("RESUMO DO PERÍODO DO COLABORADOR", 14, finalY);
      doc.setFont("helvetica", "normal");
      
      const balanceSign = totalBalance >= 0 ? '+' : '-';
      const balanceH = Math.floor(Math.abs(totalBalance) / 60);
      const balanceM = Math.abs(totalBalance) % 60;
      doc.text(`Saldo Final de Horas: ${balanceSign}${balanceH}h ${balanceM}m`, 14, finalY + 6);
      
      finalY += 25;
      const pageHeight = doc.internal.pageSize.getHeight();
      
      if (finalY < pageHeight - 40) {
         doc.setFontSize(8);
         doc.setDrawColor(180, 180, 180);
         // Linha colaborador
         doc.line(14, finalY + 10, 90, finalY + 10);
         doc.text("ASSINATURA DO COLABORADOR", 14, finalY + 15);
         
         // Linha gestor
         doc.line(120, finalY + 10, pageWidth - 14, finalY + 10);
         doc.text("CARIMBO E ASSINATURA DA EMPRESA", 120, finalY + 15);
      }
    });

    const fileName = `LookIn_EspelhoPonto_${individual ? 'Individual' : 'Geral'}_${new Date().getTime()}.pdf`;
    
    try {
      const pdfBlob = new Blob([doc.output('arraybuffer')], { type: 'application/pdf' });
      const pdfUrl = URL.createObjectURL(pdfBlob);
      const newWin = window.open(pdfUrl, '_blank');
      
      // Se tiver bloqueador de popup, jspdf fallback
      if (!newWin) {
         doc.save(fileName);
      }
      
      // Lembre de limpar URL após tempo seguro se abrir aba
      setTimeout(() => window.URL.revokeObjectURL(pdfUrl), 60000); // aguarda 60s
    } catch (e) {
      console.error("Erro no PDF:", e);
      doc.save(fileName); // Fallback absoluto
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full text-slate-200 pb-20">
      
      {/* HEADER SECTION */}
      <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-5">
           <FileText size={180} />
        </div>
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
          <div className="flex items-center gap-4">
             <div className="p-4 bg-[#03DAC6]/10 rounded-3xl border border-[#03DAC6]/20 shadow-[0_0_20px_rgba(3,218,198,0.1)]">
                <FileText className="w-8 h-8 text-[#03DAC6]" />
             </div>
             <div>
                <h1 className="text-3xl font-black text-white tracking-tight italic">Espelho de Ponto</h1>
                <p className="text-sm font-medium text-slate-400">Auditoria e conferência de jornada legal.</p>
             </div>
          </div>

          {isFrozen && (
             <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-full animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Mês Encerrado</span>
             </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
             <div className="flex bg-[#03DAC6]/10 p-1 rounded-2xl border border-[#03DAC6]/20">
               <button 
                 onClick={() => exportToPDF(!!selectedEmpId)} 
                 className="flex items-center gap-2 px-6 py-2.5 rounded-xl transition-all text-xs font-black bg-[#03DAC6] text-slate-900 shadow-[0_0_15px_rgba(3,218,198,0.3)] hover:shadow-[0_0_25px_rgba(3,218,198,0.5)] hover:bg-[#02b3a3] hover:scale-105 active:scale-95"
               >
                  <Printer size={16} /> EXPORTAR PDF
               </button>
             </div>
             
             <div className="flex bg-slate-800 p-1 rounded-2xl border border-slate-700/50">
               <button 
                 onClick={handleSendReports} 
                 disabled={sendingReports}
                 className="flex items-center gap-2 px-6 py-2.5 rounded-xl transition-all text-xs font-black bg-slate-700 text-slate-200 hover:bg-slate-600 active:scale-95 disabled:opacity-50"
               >
                  {sendingReports ? <Clock size={16} className="animate-spin" /> : <Send size={16} />} 
                  {sendingReports ? "ENVIANDO..." : "ENVIAR E-MAILS"}
               </button>
             </div>
             
             <select 
              className="bg-slate-900 border border-slate-700 rounded-2xl px-6 py-3.5 text-sm font-bold text-white outline-none focus:border-[#03DAC6] shadow-xl"
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
            >
              <option value="">TODOS OS COLABORADORES</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* PREMIUM LOOKIN DATA VIEW */}
      <div className="bg-slate-800/20 backdrop-blur-3xl border border-slate-700/30 rounded-[3rem] p-1 shadow-[0_0_50px_rgba(0,0,0,0.3)] relative overflow-hidden">
         <div className="bg-slate-900/40 rounded-[2.8rem] overflow-hidden p-10 min-h-[800px] relative">
            
            {/* AMBIENT GLOWS */}
            <div className="absolute -top-20 -left-20 w-80 h-80 bg-[#03DAC6]/5 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

            {/* HEADER OVERLAY */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800 pb-10 mb-10 gap-6">
               <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-8 bg-gradient-to-b from-[#03DAC6] to-cyan-800 rounded-full" />
                    <h2 className="text-3xl font-black text-white tracking-tighter uppercase">{companyInfo.name}</h2>
                  </div>
                  <div className="flex items-center gap-4 ml-5">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-800/80 px-2 py-1 rounded">CNPJ: {companyInfo.cnpj}</span>
                    <span className="text-[10px] font-bold text-slate-400 italic">{companyInfo.address}</span>
                  </div>
               </div>
               
               <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-2 p-1 bg-slate-900 border border-slate-700/50 rounded-xl">
                    <label className="flex items-center gap-2 px-3 py-1.5 text-slate-400 font-bold text-xs uppercase cursor-pointer hover:text-slate-300 transition-colors">
                      <Calendar size={14} className="text-[#03DAC6]" />
                      <span className="tracking-widest">REF:</span>
                      <input 
                        type="month"
                        value={reportMonth}
                        onChange={(e) => setReportMonth(e.target.value)}
                        className="bg-transparent border-none outline-none text-white font-mono text-sm focus:ring-0 w-[160px] cursor-pointer"
                      />
                    </label>
                  </div>
               </div>
            </div>

            {selectedEmpId && (
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                  <div className="bg-slate-800/50 border border-slate-700/50 p-6 rounded-3xl hover:border-[#03DAC6]/30 transition-all group">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-gradient-to-br from-[#03DAC6] to-cyan-900 rounded-2xl flex items-center justify-center font-black text-slate-900 text-xl shadow-lg shadow-cyan-500/10">
                          {employees.find(e => e.id === selectedEmpId)?.name?.charAt(0) || '?'}
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-[#03DAC6] uppercase tracking-widest mb-1">Colaborador</p>
                          <p className="text-lg font-bold text-white leading-tight">{employees.find(e => e.id === selectedEmpId)?.name || 'Todos'}</p>
                        </div>
                    </div>
                  </div>

                  <div className="bg-slate-800/50 border border-slate-700/50 p-6 rounded-3xl group">
                     <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Cargo / Função</p>
                     <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-700/50 rounded-lg text-slate-400 group-hover:text-white transition-colors">
                           <User size={18} />
                        </div>
                        <p className="text-md font-bold text-slate-200">{employees.find(e => e.id === selectedEmpId)?.position || '-'}</p>
                     </div>
                  </div>

                  <div className="bg-slate-800/50 border border-slate-700/50 p-6 rounded-3xl group">
                     <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Jornada Semanal</p>
                     <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-700/50 rounded-lg text-slate-400 group-hover:text-[#03DAC6] transition-colors">
                           <Clock size={18} />
                        </div>
                        <p className="text-md font-bold text-slate-200">{employees.find(e => e.id === selectedEmpId)?.workload || 8} horas</p>
                     </div>
                  </div>
               </div>
            )}

             <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-black text-white uppercase tracking-tighter">Auditoria de Presença</h2>
                {selectedEmpId === "" && analytics.length > 0 && (
                  <button 
                    onClick={toggleAllDates}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[10px] font-black text-[#03DAC6] uppercase tracking-widest transition-all"
                  >
                    {Array.from(new Set(analytics.map(a => a.date))).every(d => expandedDates[d]) 
                      ? "Fechar Todos" 
                      : "Abrir Todos"
                    }
                  </button>
                )}
             </div>

            <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/40 backdrop-blur-md">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 text-slate-400 uppercase text-[9px] font-black tracking-[0.2em]">
                      {selectedEmpId === "" ? (
                        <th className="px-6 py-5 border-b border-slate-700/50 w-1/4">Colaborador</th>
                      ) : (
                        <th className="px-6 py-5 border-b border-slate-700/50 text-center w-24">Data</th>
                      )}
                      <th className="px-6 py-5 border-b border-slate-700/50">Entradas / Saídas</th>
                      <th className="px-6 py-5 border-b border-slate-700/50 text-right">Saldo</th>
                      <th className="px-4 py-5 border-b border-slate-700/50">Status / Justificativa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {analytics.map((item, idx) => {
                      const showDateHeader = selectedEmpId === "" && (idx === 0 || item.date !== analytics[idx - 1].date);
                      return (
                        <Fragment key={idx}>
                          {showDateHeader && (
                            <tr 
                              className="bg-slate-800/90 border-t-[6px] border-slate-900 cursor-pointer hover:bg-slate-800 transition-colors group/header"
                              onClick={() => toggleDate(item.date)}
                            >
                              <td colSpan={4} className="px-6 py-4">
                                <div className="flex items-center gap-4">
                                  <div className="bg-slate-900 px-4 py-2 rounded-xl border border-slate-700/50 shadow-inner flex flex-col items-center justify-center">
                                    <span className="text-sm font-black text-[#03DAC6]">
                                      {new Date(item.date + 'T12:00:00').toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'})}
                                    </span>
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                      {new Date(item.date + 'T12:00:00').toLocaleDateString('pt-BR', {weekday: 'long'})}
                                    </span>
                                  </div>
                                  <div className="ml-auto p-1.5 rounded-lg bg-slate-900/50 text-slate-500 group-hover/header:bg-[#03DAC6]/10 group-hover/header:text-[#03DAC6] transition-all">
                                    <ChevronRight className={`w-4 h-4 transition-transform duration-300 ${expandedDates[item.date] ? 'rotate-90' : ''}`} />
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                          {(expandedDates[item.date] || selectedEmpId !== "") && (
                           <tr className="group hover:bg-[#03DAC6]/5 transition-all">
                            {selectedEmpId === "" ? (
                              <td className="px-6 py-5 text-sm text-slate-200 font-bold whitespace-nowrap lg:pl-10 border-l-2 border-transparent group-hover:border-[#03DAC6]">
                                {item.employeeName}
                              </td>
                            ) : (
                              <td className="px-6 py-5 text-xs text-slate-300 font-mono font-bold text-center">
                                {new Date(item.date + 'T12:00:00').toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'})}
                                <div className="text-[8px] text-slate-500 uppercase mt-1">
                                  {new Date(item.date + 'T12:00:00').toLocaleDateString('pt-BR', {weekday: 'short'})}
                                </div>
                              </td>
                            )}
                        
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                             {[0,1,2,3].map(i => {
                               const log = item.items[i];
                               const hasWarning = log && log.status && log.status !== "VERIFICADO";
                               
                               return (
                                 <div key={i} className={`relative group/log px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-bold border flex items-center gap-1.5 ${
                                   log 
                                     ? 'bg-slate-800 text-slate-200 border-slate-700 group-hover:border-[#03DAC6]/20' 
                                     : 'bg-slate-900/50 text-slate-700 border-dashed border-slate-800'
                                 }`}>
                                   {log ? new Date(log.timestamp).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}) : '--:--'}
                                   
                                   {hasWarning && (
                                     <AlertCircle 
                                       size={10} 
                                       className={`${log.status === 'FORA_DO_LOCAL' ? 'text-rose-500' : 'text-amber-500'} animate-pulse`} 
                                     />
                                   )}

                                   {/* TOOLTIP DE SEGURANÇA */}
                                   {hasWarning && (
                                     <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 p-2 bg-slate-950 border border-slate-800 rounded-lg shadow-2xl opacity-0 group-hover/log:opacity-100 transition-opacity pointer-events-none z-50 text-[8px] font-black uppercase text-center">
                                       <p className={log.status === 'FORA_DO_LOCAL' ? 'text-rose-400' : 'text-amber-400'}>
                                         {log.status === 'FORA_DO_LOCAL' ? 'Fora do Local' : 
                                          log.status === 'REDE_DESCONHECIDA' ? 'Wi-Fi Desconhecido' : 'Sem GPS'}
                                       </p>
                                     </div>
                                   )}
                                 </div>
                               );
                             })}
                          </div>
                        </td>

                        <td className="px-6 py-5 text-right font-black">
                           <span className={`px-3 py-1.5 rounded-xl text-xs ${item.balanceMinutes >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                              {formatMinutes(item.balanceMinutes)}
                           </span>
                        </td>

                        <td className="px-4 py-5">
                          <div className="flex items-center justify-between gap-4">
                             <div className="flex flex-col">
                                {item.justification ? (
                                   <div className="flex items-center gap-1.5 text-cyan-400">
                                      <CheckCircle2 size={12} />
                                      <span className="text-[9px] font-black uppercase tracking-wider">{item.status}</span>
                                   </div>
                                ) : (
                                   <span className="text-[9px] font-black uppercase tracking-wider text-slate-600">
                                      {item.items.length === 0 ? 'Sem Registro' : 'Normal'}
                                   </span>
                                )}
                                <span className="text-[10px] text-slate-400 truncate max-w-[120px] font-medium mt-0.5">
                                   {item.justification || '-'}
                                </span>
                             </div>
                             <div className="flex items-center gap-2">
                                <button 
                                  onClick={() => handleOpenManual(item)}
                                  className="p-2 hover:bg-slate-800 rounded-xl text-slate-600 hover:text-[#03DAC6] transition-all"
                                  title="Ajuste Manual de Ponto"
                                >
                                   <Clock size={14} />
                                </button>
                                <button 
                                  onClick={() => handleOpenJustify(item)}
                                  className="p-2 hover:bg-slate-800 rounded-xl text-slate-600 hover:text-[#03DAC6] transition-all"
                                  title="Justificar Dia"
                                >
                                   <Pencil size={14} />
                                </button>
                             </div>
                          </div>
                        </td>
                     </tr>
                      )}
                    </Fragment>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* DASHBOARD-STYLE SUMMARY FOOTER */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-slate-800/20 p-8 rounded-[2rem] border border-slate-700/20">
               <div className="flex items-center gap-6">
                  <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400">
                     <TrendingUp className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Status do Ciclo</h4>
                    <p className="text-xl font-bold text-white">Totalmente Auditado</p>
                  </div>
               </div>

               <div className="md:text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">SALDO MENSAL ACUMULADO</p>
                  <p className={`text-5xl font-black italic ${totalBalanceMinutes >= 0 ? 'text-[#03DAC6] drop-shadow-[0_0_15px_rgba(3,218,198,0.2)]' : 'text-rose-500'}`}>
                     {formatMinutes(totalBalanceMinutes)}
                  </p>
               </div>
            </div>

         </div>
      </div>
      
      {/* Modal de Justificativa */}
      {justifyingDay && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-md shadow-2xl">
                <div className="flex items-center gap-3 mb-6 text-slate-200">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-400">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Adicionar Justificativa</h3>
                    <p className="text-xs text-slate-400">{justifyingDay.employeeName} - {new Date(justifyingDay.date + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
                  </div>
                </div>

                {/* TIPO DE JUSTIFICATIVA */}
                <div className="mb-6">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Categoria</label>
                  <div className="flex gap-2">
                     {['ABONO', 'FERIAS', 'FOLGA'].map(t => (
                        <button
                          key={t}
                          onClick={() => setJustificationType(t)}
                          className={`flex-1 py-2 px-3 rounded-xl border text-[10px] font-bold transition-all ${
                            justificationType === t 
                              ? 'bg-[#03DAC6]/10 border-[#03DAC6]/40 text-[#03DAC6]' 
                              : 'bg-slate-800 border-slate-700 text-slate-500 hover:border-slate-600'
                          }`}
                        >
                          {t === 'ABONO' ? 'Abonar' : t === 'FERIAS' ? 'Férias' : 'Folga'}
                        </button>
                     ))}
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-[10px] font-black text-[#03DAC6] uppercase tracking-widest mb-2">Motivo</label>
                  <textarea 
                    value={justificationReason}
                    onChange={(e) => setJustificationReason(e.target.value)}
                    placeholder="Descreva o motivo..."
                    className="w-full h-32 bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-sm focus:border-[#03DAC6] outline-none transition-all resize-none"
                  />
                  

                </div>

                {/* HISTÓRICO DE JUSTIFICATIVAS */}
                {justificationHistory.length > 0 && (
                  <div className="mb-6">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Histórico</label>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                      {justificationHistory.map((j: any) => (
                        <div key={j.id} className="p-3 bg-slate-800/50 border border-slate-700/50 rounded-xl flex items-start justify-between gap-3 group/hist">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded ${
                                j.type === 'FERIAS' ? 'bg-purple-500/20 text-purple-400' : 
                                j.type === 'FOLGA' ? 'bg-amber-500/20 text-amber-400' : 'bg-cyan-500/20 text-cyan-400'
                              }`}>
                                {j.type}
                              </span>
                              <span className="text-[9px] text-slate-500 font-bold">{new Date(j.createdAt).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">{j.reason}</p>
                            <p className="text-[8px] text-slate-500 mt-1 uppercase font-bold tracking-tighter">Aprovado por: {j.approvedBy || 'Admin'}</p>
                          </div>
                          {j.active && (
                            <button 
                              onClick={() => handleDeleteJustification(j.id)}
                              className="p-1.5 text-slate-600 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                            >
                              <XCircle size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <button 
                    onClick={() => setJustifyingDay(null)}
                    disabled={savingJustification}
                    className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs hover:bg-slate-700 transition-all uppercase tracking-widest"
                  >
                    Voltar
                  </button>
                  <button 
                    onClick={handleSaveJustification}
                    disabled={savingJustification || !justificationReason.trim()}
                    className="flex-1 py-3 rounded-xl bg-[#03DAC6] text-slate-900 font-bold text-xs hover:bg-[#02bfaa] transition-all uppercase tracking-widest disabled:opacity-50"
                  >
                    {savingJustification ? 'Salvando...' : 'Justificar'}
                  </button>
                </div>
              </div>
        </div>
      )}
      {/* Modal de Ajuste Manual de Ponto */}
      {editingDay && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#03DAC6]/20 flex items-center justify-center text-[#03DAC6]">
                <Clock size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Ajuste Manual de Ponto</h3>
                <p className="text-xs text-slate-400">{editingDay.employeeName} - {new Date(editingDay.date + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* LISTA DE BATIDAS EXISTENTES */}
            <div className="mb-6">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Batidas do Dia</label>
              <div className="space-y-2">
                {editingDay.items.length === 0 ? (
                  <p className="text-xs text-slate-600 italic py-2">Nenhum registro para este dia.</p>
                ) : (
                  editingDay.items.map((log: any) => (
                    <div key={log.id} className="p-3 bg-slate-800/50 border border-slate-700/50 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-mono font-black text-white">
                          {new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="text-[10px] font-black text-[#03DAC6] uppercase">{log.recordType}</span>
                      </div>
                      <button 
                        onClick={() => handleDeleteManual(log.id)}
                        className="p-1.5 text-slate-600 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                      >
                        <XCircle size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* FORMULÁRIO DE ADIÇÃO */}
            <div className="p-4 bg-slate-800/30 border border-slate-700/50 rounded-2xl mb-6">
              <h4 className="text-[10px] font-black text-[#03DAC6] uppercase tracking-widest mb-4">Nova Batida</h4>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-2">Horário</label>
                  <input 
                    type="time" 
                    value={manualTime}
                    onChange={(e) => setManualTime(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-white text-sm outline-none focus:border-[#03DAC6]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-2">Tipo</label>
                  <select 
                    value={manualType}
                    onChange={(e) => setManualType(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-white text-sm outline-none focus:border-[#03DAC6]"
                  >
                    <option>Entrada</option>
                    <option>Saída Almoço</option>
                    <option>Retorno</option>
                    <option>Saída</option>
                  </select>
                </div>
              </div>
              <label className="block text-[10px] font-black text-slate-500 uppercase mb-2">Observação / Motivo</label>
              <input 
                type="text" 
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Ex: Esqueceu de bater..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-white text-sm outline-none focus:border-[#03DAC6]"
              />
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setEditingDay(null)}
                className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs hover:bg-slate-700 transition-all uppercase"
              >
                Fechar
              </button>
              <button 
                onClick={() => handleSaveManual()}
                disabled={savingManual || !manualTime}
                className="flex-1 py-3 rounded-xl bg-[#03DAC6] text-slate-900 font-bold text-xs hover:bg-[#02bfaa] transition-all uppercase disabled:opacity-50"
              >
                {savingManual ? 'Salvando...' : 'Adicionar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
