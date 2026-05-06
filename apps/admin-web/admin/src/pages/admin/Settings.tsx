import { useState, useEffect } from "react";
import { 
  Settings, 
  Calendar, 
  Trash2, 
  Plus, 
  ShieldCheck, 
  Clock,
  Activity,
  MapPin,
  Globe,
  Mail,
  MessageSquare
} from 'lucide-react';


import { API_URL, getActorName, fetchApi } from "../../config";


interface Holiday {
  id: string;
  name: string;
  date: string;
}

export default function SettingsPage() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Form para novo feriado
  const [newHolidayName, setNewHolidayName] = useState("");
  const [newHolidayDate, setNewHolidayDate] = useState("");

  // Configuração de Prazo e Empresa
  const [deadlineTolerance, setDeadlineTolerance] = useState(0);
  const [companyName, setCompanyName] = useState("");
  const [companyCnpj, setCompanyCnpj] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [allowedIp, setAllowedIp] = useState("");
  const [companyLat, setCompanyLat] = useState("");
  const [companyLong, setCompanyLong] = useState("");
  const [allowedRadius, setAllowedRadius] = useState(50);
  const [disableGeo, setDisableGeo] = useState(false);
  const [disableIp, setDisableIp] = useState(false);
  
  // SMTP
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("");

  // WhatsApp (Evolution API)
  const [wsUrl, setWsUrl] = useState("");
  const [wsToken, setWsToken] = useState("");
  const [wsInstance, setWsInstance] = useState("");

  // EmailJS
  const [ejsServiceId, setEjsServiceId] = useState("");
  const [ejsTemplateId, setEjsTemplateId] = useState("");
  const [ejsPublicKey, setEjsPublicKey] = useState("");
  const [ejsPrivateKey, setEjsPrivateKey] = useState("");

  const [savingSettings, setSavingSettings] = useState(false);




  // Auditoria
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'settings' | 'audit'>('settings');

  const maskCNPJ = (value: string) => {
    return value
      .replace(/\D/g, "")
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2")
      .slice(0, 18);
  };

  const fetchHolidays = async () => {
    try {
      const res = await fetchApi("/api/holidays");
      const data = await res.json();
      setHolidays(data);
    } catch (error) {
      console.error("Erro ao buscar feriados:", error);
    } finally {
      setLoading(false);
    }
  };


  const fetchSettings = async () => {
    try {
      const res = await fetchApi("/api/settings");
      const data = await res.json();
      
      const tolerance = data.find((s: any) => s.key === 'DEADLINE_TOLERANCE');
      if (tolerance) setDeadlineTolerance(parseInt(tolerance.value));

      const name = data.find((s: any) => s.key === 'COMPANY_NAME');
      if (name) setCompanyName(name.value);

      const cnpj = data.find((s: any) => s.key === 'COMPANY_CNPJ');
      if (cnpj) setCompanyCnpj(cnpj.value);

      const address = data.find((s: any) => s.key === 'COMPANY_ADDRESS');
      if (address) setCompanyAddress(address.value);

      const ip = data.find((s: any) => s.key === 'ALLOWED_IP');
      if (ip) setAllowedIp(ip.value);

      const lat = data.find((s: any) => s.key === 'COMPANY_LAT');
      if (lat) setCompanyLat(lat.value);

      const long = data.find((s: any) => s.key === 'COMPANY_LONG');
      if (long) setCompanyLong(long.value);

      const radius = data.find((s: any) => s.key === 'ALLOWED_RADIUS_METERS');
      if (radius) setAllowedRadius(parseInt(radius.value));

      setDisableGeo(data.find((s: any) => s.key === 'DISABLE_GEO_CHECK')?.value === 'true');
      setDisableIp(data.find((s: any) => s.key === 'DISABLE_IP_CHECK')?.value === 'true');

      setSmtpHost(data.find((s: any) => s.key === 'SMTP_HOST')?.value || "");
      setSmtpPort(data.find((s: any) => s.key === 'SMTP_PORT')?.value || "587");
      setSmtpUser(data.find((s: any) => s.key === 'SMTP_USER')?.value || "");
      setSmtpPass(data.find((s: any) => s.key === 'SMTP_PASS')?.value || "");
      setSmtpFrom(data.find((s: any) => s.key === 'SMTP_FROM')?.value || "");

      setWsUrl(data.find((s: any) => s.key === 'WHATSAPP_URL')?.value || "");
      setWsToken(data.find((s: any) => s.key === 'WHATSAPP_TOKEN')?.value || "");
      setWsInstance(data.find((s: any) => s.key === 'WHATSAPP_INSTANCE')?.value || "");

      setEjsServiceId(data.find((s: any) => s.key === 'EMAILJS_SERVICE_ID')?.value || "");
      setEjsTemplateId(data.find((s: any) => s.key === 'EMAILJS_TEMPLATE_ID')?.value || "");
      setEjsPublicKey(data.find((s: any) => s.key === 'EMAILJS_PUBLIC_KEY')?.value || "");
      setEjsPrivateKey(data.find((s: any) => s.key === 'EMAILJS_PRIVATE_KEY')?.value || "");


    } catch (error) {
      console.error("Erro ao buscar configurações:", error);
    }
  };


  const fetchAuditLogs = async () => {
    try {
      const res = await fetchApi("/api/audit");
      const data = await res.json();
      setAuditLogs(data);
    } catch (error) {
      console.error("Erro ao buscar auditoria:", error);
    }
  };


  useEffect(() => {
    fetchHolidays();
    fetchSettings();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  const handleSaveAllSettings = async () => {
    const actorName = getActorName();

    setSavingSettings(true);
    try {
      const res = await fetchApi("/api/settings", {
        method: 'POST',
        body: JSON.stringify({ 
          entries: { 
            DEADLINE_TOLERANCE: deadlineTolerance,
            COMPANY_NAME: companyName,
            COMPANY_CNPJ: companyCnpj,
            COMPANY_ADDRESS: companyAddress,
            ALLOWED_IP: allowedIp,
             COMPANY_LAT: companyLat,
            COMPANY_LONG: companyLong,
            ALLOWED_RADIUS_METERS: allowedRadius,
            DISABLE_GEO_CHECK: String(disableGeo),
            DISABLE_IP_CHECK: String(disableIp),
            SMTP_HOST: smtpHost,
            SMTP_PORT: smtpPort,
            SMTP_USER: smtpUser,
            SMTP_PASS: smtpPass,
            SMTP_FROM: smtpFrom,
            WHATSAPP_URL: wsUrl,
            WHATSAPP_TOKEN: wsToken,
            WHATSAPP_INSTANCE: wsInstance,
            EMAILJS_SERVICE_ID: ejsServiceId,
            EMAILJS_TEMPLATE_ID: ejsTemplateId,
            EMAILJS_PUBLIC_KEY: ejsPublicKey,
            EMAILJS_PRIVATE_KEY: ejsPrivateKey
          },
          actorName

        })
      });


      if (res.ok) {
        alert("Configurações atualizadas com sucesso!");
        fetchSettings(); // Sincroniza estado local
      } else {
        const errData = await res.json();
        alert(`Erro ao salvar: ${errData.error || 'Erro interno'}`);
      }
    } catch (error: any) { 
      console.error(error); 
      alert(`Erro de conexão: ${error.message}`);
    } finally { setSavingSettings(false); }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayName || !newHolidayDate) return;

    setSaving(true);
    try {
      const actorName = getActorName();

      const res = await fetchApi("/api/holidays", {
        method: 'POST',
        body: JSON.stringify({ name: newHolidayName, date: newHolidayDate, actorName })
      });


      if (res.ok) {
        setNewHolidayName("");
        setNewHolidayDate("");
        fetchHolidays();
      }
    } catch (error) {
      console.error("Erro ao adicionar feriado:", error);
    } finally {
      setSaving(false);
    }
  };

  // Removido handleSaveSettings redundante - unificado no botão principal

  const handleDeleteHoliday = async (id: string) => {
    if (!window.confirm("Deseja realmente excluir este feriado?")) return;

    try {
      await fetchApi(`/api/holidays/${id}`, { method: 'DELETE' });
      fetchHolidays();

    } catch (error) {
      console.error("Erro ao excluir feriado:", error);
    }
  };

  const detectCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("Seu navegador não suporta geolocalização.");
      return;
    }
    
    navigator.geolocation.getCurrentPosition((pos) => {
      setCompanyLat(pos.coords.latitude.toString());
      setCompanyLong(pos.coords.longitude.toString());
    }, (err) => {
      alert("Erro ao obter localização: " + err.message);
    });
  };

  const detectCurrentIP = async () => {
    try {
      // Usamos nossa API interna para capturar o IP que o SERVIDOR enxerga
      const res = await fetchApi("/api/settings/capture-ip", { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setAllowedIp(data.capturedIp);
        alert(`Sucesso! IP identificado pelo servidor: ${data.capturedIp}`);
      }
    } catch (error) {
      alert("Erro ao detectar IP. Verifique se o servidor está online.");
    }
  };
  const handleTestEmail = async () => {
    const to = prompt("Digite o e-mail de destino para o teste:");
    if (!to) return;
    try {
      const res = await fetchApi("/api/settings/test-email", {
        method: 'POST',
        body: JSON.stringify({ to })
      });
      const data = await res.json();
      if (res.ok) alert(data.message);
      else alert(`Erro: ${data.error}`);
    } catch (error) {
      alert("Erro ao enviar e-mail de teste. Verifique a conexão com o servidor.");
    }
  };


  return (
    <div className="flex flex-col gap-8 w-full text-slate-200 relative pb-20">
      <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-[#03DAC6]/5 rounded-full blur-[150px] pointer-events-none -z-10" />

      {/* HEADER */}
      <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 p-12 opacity-5">
           <Settings size={140} />
        </div>
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 bg-cyan-500/10 rounded-2xl border border-cyan-500/20">
                <Settings className="w-8 h-8 text-[#03DAC6]" />
              </div>
              <h1 className="text-4xl font-black text-white tracking-tight">Gerenciamento</h1>
            </div>
            <p className="text-sm font-medium text-slate-400 ml-16">
              Módulo de ajustes globais do Ponto MG.
            </p>
          </div>

          <div className="flex p-1.5 bg-slate-900/60 rounded-2xl border border-slate-700/50">
            <button 
              onClick={() => setActiveTab('settings')}
              className={`px-6 py-2 rounded-xl text-xs font-black tracking-widest transition-all ${activeTab === 'settings' ? 'bg-[#03DAC6] text-slate-900' : 'text-slate-400 hover:text-white'}`}
            >
              CONFIGURAÇÕES
            </button>
            <button 
              onClick={() => setActiveTab('audit')}
              className={`px-6 py-2 rounded-xl text-xs font-black tracking-widest transition-all ${activeTab === 'audit' ? 'bg-amber-500 text-slate-900' : 'text-slate-400 hover:text-white'}`}
            >
              AUDITORIA
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          <div className="flex flex-col gap-8">
            {/* GERENCIAMENTO DE FERIADOS */}
            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl flex flex-col gap-6">
              <div className="flex items-center gap-3 mb-2">
                 <Calendar className="w-6 h-6 text-[#03DAC6]" />
                 <h2 className="text-xl font-bold text-white tracking-tight">Feriados Customizados</h2>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Cadastre feriados municipais ou estaduais aqui. Feriados nacionais já são automáticos.
              </p>

              <form onSubmit={handleAddHoliday} className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/40 p-6 rounded-2xl border border-slate-700/50">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Nome</label>
                  <input 
                    type="text" 
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    placeholder="Ex: Aniversário da Cidade"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:border-[#03DAC6] outline-none transition-all"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Data</label>
                  <div className="flex gap-2">
                    <input 
                      type="date" 
                      value={newHolidayDate}
                      onChange={(e) => setNewHolidayDate(e.target.value)}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:border-[#03DAC6] outline-none transition-all text-slate-200 cursor-pointer"
                    />
                    <button 
                      type="submit"
                      disabled={saving || !newHolidayName || !newHolidayDate}
                      className="p-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl transition-all disabled:opacity-50 shadow-lg"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-3 mt-4 overflow-y-auto max-h-[300px] pr-2 no-scrollbar">
                {loading ? (
                  <p className="text-center py-10 text-slate-600 italic text-sm">Carregando...</p>
                ) : holidays.length === 0 ? (
                  <p className="text-center py-10 text-slate-600 italic text-sm">Nenhum feriado cadastrado.</p>
                ) : (
                  holidays.map(holiday => (
                    <div key={holiday.id} className="flex items-center justify-between p-4 bg-slate-900/60 border border-slate-700/40 rounded-xl group hover:border-[#03DAC6]/40 transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-slate-800 flex flex-col items-center justify-center border border-slate-700">
                           <span className="text-[10px] font-black text-[#03DAC6]">{new Date(holiday.date + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()}</span>
                           <span className="text-sm font-black text-white">{new Date(holiday.date + 'T12:00:00').getDate()}</span>
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-200">{holiday.name}</p>
                          <p className="text-[10px] text-slate-500 font-medium">Cadastrado manualmente</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => handleDeleteHoliday(holiday.id)}
                        className="p-2 text-slate-600 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-8">
            {/* DADOS DA EMPRESA */}
            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
                <div className="flex items-center gap-3 mb-6">
                  <ShieldCheck className="w-6 h-6 text-amber-500" />
                  <h2 className="text-xl font-bold text-white tracking-tight">Identidade Corporativa</h2>
                </div>
                
                <div className="space-y-4">
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Razão Social</label>
                        <input 
                          type="text" 
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">CNPJ</label>
                        <input 
                          type="text" 
                          value={companyCnpj}
                          onChange={(e) => setCompanyCnpj(maskCNPJ(e.target.value))}
                          placeholder="00.000.000/0000-00"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                        />
                      </div>
                   </div>
                   <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Endereço Completo</label>
                      <input 
                        type="text" 
                        value={companyAddress}
                        onChange={(e) => setCompanyAddress(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                      />
                   </div>
                </div>
            </div>
            
            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                 <Clock className="w-6 h-6 text-[#03DAC6]" />
                 <h2 className="text-xl font-bold text-white tracking-tight">Prazo de Fechamento</h2>
              </div>
              
              <div className="space-y-6">
                <div className="flex flex-col gap-4 p-6 bg-slate-900/50 rounded-2xl border border-slate-700/50">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Defina a tolerância (D+X) de dias úteis após o fim do mês.
                  </p>

                  <div className="flex items-center gap-6 bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
                    <div className="flex-1">
                      <div className="flex justify-between mb-2">
                         <span className="text-sm font-black text-[#03DAC6]">D + {deadlineTolerance}</span>
                      </div>
                      <input 
                        type="range" min="0" max="15" step="1"
                        value={deadlineTolerance}
                        onChange={(e) => setDeadlineTolerance(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#03DAC6]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                 <ShieldCheck className="w-6 h-6 text-rose-500" />
                 <h2 className="text-xl font-bold text-white tracking-tight">Segurança e Redes</h2>
              </div>
              
              <div className="space-y-6">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">IP Público do Wi-Fi (Opcional)</label>
                    <button 
                      onClick={detectCurrentIP}
                      className="text-[9px] font-black text-[#03DAC6] hover:underline flex items-center gap-1"
                    >
                      <Globe size={10} /> DETECTAR MEU IP
                    </button>
                  </div>
                  <input 
                    type="text" 
                    value={allowedIp}
                    onChange={(e) => setAllowedIp(e.target.value)}
                    placeholder="Ex: 187.54.21.10"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                  />
                  <p className="text-[9px] text-slate-600 pl-1 italic">Deixe vazio para permitir qualquer rede.</p>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Coordenadas da Empresa</label>
                    <button 
                      onClick={detectCurrentLocation}
                      className="text-[9px] font-black text-[#03DAC6] hover:underline flex items-center gap-1"
                    >
                      <MapPin size={10} /> CAPTURAR MINHA POSIÇÃO
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Latitude</label>
                      <input 
                        type="text" 
                        value={companyLat}
                        onChange={(e) => setCompanyLat(e.target.value)}
                        placeholder="-23.5505"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Longitude</label>
                      <input 
                        type="text" 
                        value={companyLong}
                        onChange={(e) => setCompanyLong(e.target.value)}
                        placeholder="-46.6333"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Raio de Tolerância (Metros)</label>
                  <div className="flex items-center gap-4">
                    <input 
                      type="range" min="10" max="500" step="10"
                      value={allowedRadius}
                      onChange={(e) => setAllowedRadius(parseInt(e.target.value))}
                      className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-500"
                    />
                    <span className="text-sm font-black text-rose-500 whitespace-nowrap w-16">{allowedRadius}m</span>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-700/50 space-y-4">
                  <div 
                    className="flex items-center justify-between p-4 bg-slate-900/30 rounded-2xl border border-slate-700 cursor-pointer select-none"
                    onClick={() => setDisableGeo(!disableGeo)}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-white uppercase">Inibir Erros de GPS</span>
                      <span className="text-[10px] text-slate-500">Desativa a trava de localização para todos</span>
                    </div>
                    <div className={`w-12 h-6 rounded-full p-1 transition-all ${disableGeo ? 'bg-rose-500' : 'bg-slate-700'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full transition-all ${disableGeo ? 'translate-x-6' : 'translate-x-0'}`} />
                    </div>
                  </div>

                  <div 
                    className="flex items-center justify-between p-4 bg-slate-900/30 rounded-2xl border border-slate-700 cursor-pointer select-none"
                    onClick={() => setDisableIp(!disableIp)}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-white uppercase">Inibir Erros de IP</span>
                      <span className="text-[10px] text-slate-500">Permite bater ponto em qualquer rede Wi-Fi</span>
                    </div>
                    <div className={`w-12 h-6 rounded-full p-1 transition-all ${disableIp ? 'bg-rose-500' : 'bg-slate-700'}`}>
                      <div className={`w-4 h-4 bg-white rounded-full transition-all ${disableIp ? 'translate-x-6' : 'translate-x-0'}`} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                 <Mail className="w-6 h-6 text-indigo-400" />
                 <h2 className="text-xl font-bold text-white tracking-tight">E-mail via EmailJS (API)</h2>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Service ID</label>
                    <input 
                      type="text" value={ejsServiceId} onChange={(e) => setEjsServiceId(e.target.value)}
                      placeholder="service_xxxxx"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Template ID</label>
                    <input 
                      type="text" value={ejsTemplateId} onChange={(e) => setEjsTemplateId(e.target.value)}
                      placeholder="template_xxxxx"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Public Key</label>
                    <input 
                      type="text" value={ejsPublicKey} onChange={(e) => setEjsPublicKey(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Private Key</label>
                    <input 
                      type="password" value={ejsPrivateKey} onChange={(e) => setEjsPrivateKey(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 italic">Dica: O template no EmailJS deve usar as variáveis {"{{subject}}"}, {"{{to_email}}"} e {"{{message_html}}"}.</p>
              </div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                   <Mail className="w-6 h-6 text-cyan-400" />
                   <h2 className="text-xl font-bold text-white tracking-tight">Servidor de E-mail (SMTP Legado)</h2>
                </div>
                <button 
                  onClick={handleTestEmail}
                  className="px-4 py-2 bg-slate-700/50 hover:bg-[#03DAC6]/20 border border-slate-600 hover:border-[#03DAC6]/50 rounded-xl text-xs font-black text-slate-300 hover:text-[#03DAC6] transition-all flex items-center gap-2 uppercase tracking-widest"
                >
                  <Mail size={14} /> Testar Envio
                </button>
              </div>

              
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Host SMTP</label>
                    <input 
                      type="text" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Porta</label>
                    <input 
                      type="text" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)}
                      placeholder="587"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Usuário / E-mail</label>
                    <input 
                      type="text" value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Senha</label>
                    <input 
                      type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">E-mail de Origem (From)</label>
                  <input 
                    type="text" value={smtpFrom} onChange={(e) => setSmtpFrom(e.target.value)}
                    placeholder="ponto@empresa.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                 <MessageSquare className="w-6 h-6 text-green-400" />
                 <h2 className="text-xl font-bold text-white tracking-tight">WhatsApp (Evolution API)</h2>
              </div>
              
              <div className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">URL da API</label>
                  <input 
                    type="text" value={wsUrl} onChange={(e) => setWsUrl(e.target.value)}
                    placeholder="https://api.suaempresa.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">API Key (Token)</label>
                    <input 
                      type="password" value={wsToken} onChange={(e) => setWsToken(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nome da Instância</label>
                    <input 
                      type="text" value={wsInstance} onChange={(e) => setWsInstance(e.target.value)}
                      placeholder="EmpresaPonto"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:border-[#03DAC6] outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#03DAC6]/5 p-2 rounded-[2.5rem] border border-[#03DAC6]/10">
                <button 
                  onClick={handleSaveAllSettings}
                  disabled={savingSettings}
                  className="w-full py-5 bg-[#03DAC6] text-slate-900 text-sm font-black uppercase tracking-widest rounded-[2.1rem] shadow-[0_10px_30px_rgba(3,218,198,0.2)] transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3 group"
                >
                   {savingSettings ? (
                      <span className="flex items-center gap-2 animate-pulse">
                         <Activity size={18} /> SALVANDO...
                      </span>
                   ) : (
                      <>
                        <ShieldCheck size={20} className="group-hover:rotate-12 transition-transform" />
                        SALVAR TODAS AS ALTERAÇÕES
                      </>
                   )}
                </button>
            </div>
          </div>
        </div>
      ) : (
        /* ABA DE AUDITORIA */
        <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-[2.5rem] p-8 shadow-2xl">
           <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                 <ShieldCheck className="w-6 h-6 text-amber-500" />
                 <h2 className="text-xl font-bold text-white tracking-tight">Trilha de Auditoria</h2>
              </div>
              <button 
                onClick={fetchAuditLogs}
                className="p-2 bg-slate-700/50 rounded-lg text-slate-400 hover:text-white"
              >
                <Activity size={18} />
              </button>
           </div>

           <div className="overflow-x-auto">
              <table className="w-full text-left">
                 <thead>
                    <tr className="text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-700/50 pb-4">
                       <th className="pb-4">Data/Hora</th>
                       <th className="pb-4">Ator</th>
                       <th className="pb-4">Ação</th>
                       <th className="pb-4">Detalhes</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-700/20">
                    {auditLogs.map(log => (
                       <tr key={log.id} className="group hover:bg-slate-900/20">
                          <td className="py-4 text-xs text-slate-400 font-mono italic">
                             {new Date(log.createdAt).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-4 text-xs font-bold text-slate-200">{log.actor}</td>
                          <td className="py-4">
                             <span className="px-2 py-1 bg-amber-500/10 text-amber-500 text-[10px] font-black rounded-md border border-amber-500/20">
                                {log.action}
                             </span>
                          </td>
                          <td className="py-4 text-xs text-slate-500 max-w-xs truncate" title={typeof log.details === 'object' ? JSON.stringify(log.details) : log.details}>
                             {typeof log.details === 'object' ? JSON.stringify(log.details) : String(log.details)}
                          </td>
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>
      )}
    </div>
  );
}
