import { useState, useEffect } from "react";
import {
  UserPlus,
  Users,
  Trash2,
  ScanFace,
  Mail,
  Briefcase,
  User,
  Shield,
  ChevronDown,
  Edit2,
  X,
  Phone,
  Calendar,
  FileSpreadsheet
} from "lucide-react";

import { API_URL, getActorName, fetchApi } from "../../config";
import AdminMassRegister from "../../components/AdminMassRegister";


interface WeeklySchedule {
  dayOfWeek: number;
  workload: number;
  startTime: string;
  lunchDuration: number;
}

interface Employee {
  id: string;
  name: string;
  email: string;
  position: string | null;
  role: string;
  workload: number;
  startTime: string;
  lunchDuration: number;
  phone: string | null;
  faceDescriptor: string | null;
  isExternal: boolean;
  schedules?: WeeklySchedule[];
}

export default function TeamAdmin() {
  const [team, setTeam] = useState<Employee[]>([]);
  
  // Estados do formulário
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [position, setPosition] = useState("");
  const [role, setRole] = useState("COLABORADOR");
  const [workload, setWorkload] = useState("8");
  const [startTime, setStartTime] = useState("08:00");
  const [lunchDuration, setLunchDuration] = useState("60");
  const [phone, setPhone] = useState("");
  const [isExternal, setIsExternal] = useState(false);
  const [schedules, setSchedules] = useState<WeeklySchedule[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isScheduleExpanded, setIsScheduleExpanded] = useState(false);
  const [showMassRegister, setShowMassRegister] = useState(false);

  const daysOfWeek = [
    { id: 1, name: "Segunda-feira" },
    { id: 2, name: "Terça-feira" },
    { id: 3, name: "Quarta-feira" },
    { id: 4, name: "Quinta-feira" },
    { id: 5, name: "Sexta-feira" },
    { id: 6, name: "Sábado" },
    { id: 0, name: "Domingo" },
  ];

  const updateDaySchedule = (dayId: number, field: keyof WeeklySchedule, value: any) => {
    const existing = schedules.find(s => s.dayOfWeek === dayId);
    if (existing) {
      setSchedules(schedules.map(s => s.dayOfWeek === dayId ? { ...s, [field]: value } : s));
    } else {
      // Se não existe e estamos mudando algo, cria com valores padrão
      setSchedules([...schedules, { 
        dayOfWeek: dayId, 
        workload: parseFloat(workload), 
        startTime, 
        lunchDuration: parseInt(lunchDuration),
        [field]: value 
      }]);
    }
  };

  const toggleDay = (dayId: number) => {
    const isEnabled = schedules.some(s => s.dayOfWeek === dayId);
    if (isEnabled) {
      setSchedules(schedules.filter(s => s.dayOfWeek !== dayId));
    } else {
      setSchedules([...schedules, { 
        dayOfWeek: dayId, 
        workload: parseFloat(workload), 
        startTime, 
        lunchDuration: parseInt(lunchDuration) 
      }]);
    }
  };

  const fetchTeam = async () => {
    try {
      const res = await fetchApi("/employees");
      const data = await res.json();
      setTeam(data);
    } catch (error) {
      console.error("Erro ao carregar equipe:", error);
    }
  };


  useEffect(() => {
    fetchTeam();
  }, []);

  const resetForm = () => {
    setName("");
    setEmail("");
    setPosition("");
    setRole("COLABORADOR");
    setWorkload("8.0");
    setStartTime("08:00");
    setLunchDuration("60");
    setPhone("");
    setIsExternal(false);
    setSchedules([]);
    setEditingId(null);
    setIsScheduleExpanded(false);
  };

  const handleEditClick = (member: Employee) => {
    setEditingId(member.id);
    setName(member.name);
    setEmail(member.email);
    setPosition(member.position || "");
    setRole(member.role);
    setWorkload(member.workload.toString());
    setStartTime(member.startTime);
    setLunchDuration(member.lunchDuration.toString());
    setPhone(member.phone || "");
    setIsExternal(member.isExternal);
    setSchedules(member.schedules || []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) {
      alert("Preencha pelo menos Nome e E-mail.");
      return;
    }

    const payload = { 
      name, 
      email, 
      position, 
      role, 
      workload: parseFloat(workload),
      startTime,
      lunchDuration: parseInt(lunchDuration),
      phone,
      isExternal,
      schedules,
      actorName: getActorName()
    };
    const method = editingId ? "PATCH" : "POST";
    const url = editingId ? `/employees/${editingId}` : '/employees';

    try {
      const res = await fetchApi(url, {
        method,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        resetForm();
        fetchTeam();
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Erro ao processar solicitação.");
      }
    } catch (error) {
      console.error("Erro na requisição:", error);
      alert("Erro ao conectar com o servidor.");
    }
  };


  const handleDelete = async (id: string) => {
    if (!window.confirm("Tem certeza que deseja remover este membro?")) return;
    try {
      const res = await fetchApi(`/employees/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ actorName: getActorName() })
      });
      if (res.ok) fetchTeam();
      else alert("Erro ao deletar.");
    } catch (error) {
      console.error("Erro na requisição:", error);
    }
  };


  return (
    <div className="flex flex-col gap-8 w-full text-slate-200 relative">
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[#03DAC6]/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* FORMULÁRIO (CADASTRO/EDIÇÃO) */}
        <div className="xl:col-span-1 bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-xl h-fit sticky top-8 max-h-[calc(100vh-100px)] overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl border shadow-[0_0_15px_rgba(3,218,198,0.1)] ${editingId ? 'bg-amber-500/10 border-amber-500/20' : 'bg-[#03DAC6]/10 border-[#03DAC6]/20'}`}>
                {editingId ? <Edit2 className="w-6 h-6 text-amber-400" /> : <UserPlus className="w-6 h-6 text-[#03DAC6]" />}
              </div>
              <h2 className="text-xl font-bold text-white">
                {editingId ? "Editar Membro" : "Novo Cadastro"}
              </h2>
            </div>
            {editingId && (
              <button onClick={resetForm} className="text-slate-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            )}
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">NOME COMPLETO</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3.5 text-slate-200 focus:border-[#03DAC6] focus:ring-1 focus:ring-[#03DAC6] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">E-MAIL</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="joao@empresa.com"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3.5 text-slate-200 focus:border-[#03DAC6] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">TELEFONE (WhatsApp)</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex: 87981233683"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3.5 text-slate-200 focus:border-[#03DAC6] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">CARGO</label>
              <div className="relative">
                <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Ex: Vendedor"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3.5 text-slate-200 focus:border-[#03DAC6] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2 ml-1">NÍVEL DE ACESSO</label>
              <div className="relative">
                <Shield className={`absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${role === "GESTOR" ? "text-indigo-400" : "text-[#03DAC6]"}`} />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl pl-11 pr-10 py-3.5 text-slate-200 appearance-none focus:border-[#03DAC6] outline-none cursor-pointer"
                >
                  <option value="COLABORADOR" className="bg-slate-800">Colaborador</option>
                  <option value="GESTOR" className="bg-slate-800">Gestor</option>
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-slate-900/30 rounded-xl border border-slate-700 hover:border-[#03DAC6]/20 transition-all cursor-pointer select-none" onClick={() => setIsExternal(!isExternal)}>
              <div className={`w-10 h-6 rounded-full p-1 transition-all ${isExternal ? 'bg-[#03DAC6]' : 'bg-slate-700'}`}>
                <div className={`w-4 h-4 bg-white rounded-full transition-all ${isExternal ? 'translate-x-4' : 'translate-x-0'}`} />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white uppercase tracking-wider">Trabalho Externo</span>
                <span className="text-[10px] text-slate-500">Libera bater ponto fora da empresa</span>
              </div>
            </div>

            {/* ESCALA SEMANAL (RECOLHÍVEL) */}
            <div className="pt-4 border-t border-slate-700/50">
              <button
                type="button"
                onClick={() => setIsScheduleExpanded(!isScheduleExpanded)}
                className="flex items-center justify-between w-full p-4 bg-slate-900/30 rounded-2xl border border-slate-700 hover:border-[#03DAC6]/30 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl border transition-colors ${isScheduleExpanded ? 'bg-[#03DAC6]/10 border-[#03DAC6]/30 text-[#03DAC6]' : 'bg-slate-800 border-slate-700 text-slate-500'}`}>
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <h3 className="text-sm font-bold text-slate-200">Escala Semanal</h3>
                    <p className="text-[10px] text-slate-500">Configurar horários por dia</p>
                  </div>
                </div>
                <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform duration-300 ${isScheduleExpanded ? 'rotate-180' : ''}`} />
              </button>

              {isScheduleExpanded && (
                <div className="mt-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                  <p className="text-[10px] text-slate-500 px-2 leading-relaxed">
                    Ative os dias da semana para configurar a jornada de trabalho. Dias desativados serão considerados como folga.
                  </p>
                  
                  {daysOfWeek.map((day) => {
                    const daySchedule = schedules.find(s => s.dayOfWeek === day.id);
                    const isEnabled = !!daySchedule;

                    return (
                      <div key={day.id} className={`p-4 rounded-xl border transition-all ${isEnabled ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-slate-900/20 border-slate-800'}`}>
                        <div className="flex items-center justify-between mb-3">
                          <span className={`text-xs font-bold ${isEnabled ? 'text-indigo-300' : 'text-slate-500'}`}>{day.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleDay(day.id)}
                            className={`text-[10px] font-black px-2 py-1 rounded-lg border transition-all ${isEnabled ? 'bg-indigo-500 text-white border-indigo-400' : 'text-slate-500 border-slate-700 hover:border-slate-600'}`}
                          >
                            {isEnabled ? "ATIVADO" : "ATIVAR"}
                          </button>
                        </div>

                        {isEnabled && (
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[8px] font-black text-slate-500 mb-1">INÍCIO</label>
                              <input
                                type="time"
                                value={daySchedule.startTime}
                                onChange={(e) => updateDaySchedule(day.id, 'startTime', e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[8px] font-black text-slate-500 mb-1">CARGA</label>
                              <input
                                type="number"
                                step="0.5"
                                value={daySchedule.workload}
                                onChange={(e) => updateDaySchedule(day.id, 'workload', parseFloat(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[8px] font-black text-slate-500 mb-1">ALMOÇO</label>
                              <input
                                type="number"
                                value={daySchedule.lunchDuration}
                                onChange={(e) => updateDaySchedule(day.id, 'lunchDuration', parseInt(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

              <button
              type="submit"
              className={`w-full mt-4 py-4 font-bold rounded-xl tracking-wide transition-all flex items-center justify-center gap-2 shadow-lg ${
                editingId 
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-900 shadow-amber-500/10' 
                  : 'bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 shadow-[#03DAC6]/10'
              }`}
            >
              {editingId ? <Edit2 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
              {editingId ? "ATUALIZAR MEMBRO" : "SALVAR MEMBRO"}
            </button>
          </form>
        </div>

        {/* LISTA DE EQUIPE */}
        <div className="xl:col-span-2 bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2rem] p-8 shadow-xl">
          <div className="flex items-center justify-between mb-8 pb-6 border-b border-slate-700/50">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowMassRegister(true)}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold transition-all"
              >
                <FileSpreadsheet className="w-4 h-4" />
                IMPORTAR EXCEL
              </button>
              <span className="px-4 py-1.5 bg-slate-900 border border-slate-700 rounded-full text-sm font-bold text-slate-300">
                {team.length} membros
              </span>
            </div>
          </div>

          {showMassRegister && (
            <AdminMassRegister 
              onClose={() => setShowMassRegister(false)}
              onSuccess={() => fetchTeam()}
            />
          )}

          <div className="grid grid-cols-1 gap-4">
            {team.map((member) => (
              <div key={member.id} className="group bg-slate-900/40 backdrop-blur-md border border-slate-700/50 hover:border-[#03DAC6]/30 rounded-[2rem] p-6 transition-all duration-300 hover:shadow-2xl hover:shadow-[#03DAC6]/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                
                {/* LADO ESQUERDO: INFO PRINCIPAL */}
                <div className="flex items-center gap-6 flex-1 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600/50 flex items-center justify-center text-xl font-black text-white shadow-lg group-hover:border-[#03DAC6]/50 transition-colors shrink-0">
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                  
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-lg font-bold text-white truncate tracking-tight">{member.name}</h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <p className="text-xs text-slate-400 font-medium truncate">{member.email}</p>
                      {member.phone && (
                        <span className="text-xs text-slate-500 flex items-center gap-1.5 before:content-['•'] before:mr-0.5 before:text-slate-700">
                          {member.phone}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                       {member.position && (
                         <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-950/50 px-2.5 py-1 rounded-md border border-slate-800">
                           {member.position}
                         </span>
                       )}
                       <span className={`text-[9px] font-black px-2.5 py-1 rounded-md uppercase tracking-widest border ${
                         member.role === 'GESTOR' 
                         ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' 
                         : 'bg-[#03DAC6]/10 text-[#03DAC6] border-[#03DAC6]/20'
                       }`}>
                         {member.role}
                       </span>
                       {member.isExternal && (
                         <span className="text-[9px] font-black px-2.5 py-1 rounded-md uppercase tracking-widest bg-amber-500/10 text-amber-400 border-amber-500/20 border">
                           Externo
                         </span>
                       )}
                    </div>
                  </div>
                </div>

                {/* LADO DIREITO: AÇÕES GRUPADAS */}
                <div className="flex items-center gap-2 bg-slate-950/40 p-2 rounded-2xl border border-slate-800 self-end md:self-center shrink-0">
                  <button 
                    onClick={() => handleEditClick(member)} 
                    className="p-3 text-slate-500 hover:text-amber-400 hover:bg-amber-400/10 rounded-xl transition-all" 
                    title="Editar"
                  >
                    <Edit2 className="w-5 h-5" />
                  </button>
                  
                  <button 
                    className={`p-3 rounded-xl transition-all ${
                      member.faceDescriptor 
                      ? "text-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/20" 
                      : "text-slate-600 hover:text-slate-400"
                    }`} 
                    title="Biometria"
                  >
                    <ScanFace className="w-5 h-5" />
                  </button>

                  <div className="w-px h-6 bg-slate-800 mx-1" />

                  <button 
                    onClick={() => handleDelete(member.id)} 
                    className="p-3 text-slate-600 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all" 
                    title="Remover"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
