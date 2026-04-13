import React, { useState, useEffect } from "react";
import { Users, Clock, LogIn, LogOut, Coffee } from "lucide-react";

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
  const [stats, setStats] = useState<StatData>({ presentes: 0, batidas: 0, equipe: 0 });
  const [logs, setLogs] = useState<LogData[]>([]);

  const API_URL = "http://10.0.0.232:3333";

  const loadData = async () => {
    try {
      const resStats = await fetch(`${API_URL}/api/stats`);
      setStats(await resStats.json());

      const resLogs = await fetch(`${API_URL}/api/logs`);
      setLogs(await resLogs.json());
    } catch (e) {
      console.error("Erro ao carregar dados do dashboard:", e);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // Atualiza a cada 10 segundos
    return () => clearInterval(interval);
  }, []);

  // Helpers visuais
  const getRecordIcon = (type: string) => {
    switch (type) {
      case 'ENTRADA': return <LogIn size={18} color="#03DAC6" />;
      case 'SAÍDA': return <LogOut size={18} color="#F87171" />;
      case 'SAÍDA INTERVALO': return <Coffee size={18} color="#FBBF24" />;
      case 'RETORNO INTERVALO': return <LogIn size={18} color="#3B82F6" />;
      default: return <Clock size={18} color="#94A3B8" />;
    }
  };

  const getRecordColor = (type: string) => {
    switch (type) {
      case 'ENTRADA': return '#03DAC6';
      case 'SAÍDA': return '#F87171';
      case 'SAÍDA INTERVALO': return '#FBBF24';
      case 'RETORNO INTERVALO': return '#3B82F6';
      default: return '#94A3B8';
    }
  };

  return (
    <div style={{ backgroundColor: '#0F172A', minHeight: '100vh', padding: '40px', color: 'white', fontFamily: 'sans-serif' }}>
      
      {/* Header Padronizado */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '40px', borderBottom: '1px solid #1E293B', paddingBottom: '20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h1 style={{ fontSize: '32px', fontWeight: 900, fontStyle: 'italic', margin: 0, letterSpacing: '-1px' }}>
            <span style={{ color: '#6B7280' }}>Look</span><span style={{ color: '#03DAC6' }}>In</span>
          </h1>
          <p style={{ fontSize: '10px', fontWeight: 'bold', color: '#94A3B8', letterSpacing: '2px', marginTop: '4px' }}>
            PAINEL GERENCIAL
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <span style={{ color: '#94A3B8', fontSize: '14px', fontWeight: 'bold' }}>VISÃO GERAL</span>
            <div style={{ backgroundColor: '#1E293B', padding: '10px 20px', borderRadius: '15px', fontSize: '16px', fontWeight: 900 }}>
              {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </div>
        </div>
      </header>

      {/* Cards de Estatísticas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '25px', marginBottom: '40px' }}>
        
        {/* Card: Total da Equipe */}
        <div style={{ backgroundColor: '#1E293B', padding: '30px', borderRadius: '25px', display: 'flex', flexDirection: 'column', borderLeft: '4px solid #6B7280', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
             <span style={{ color: '#94A3B8', fontSize: '14px', fontWeight: 800, letterSpacing: '1px' }}>EQUIPE TOTAL</span>
             <Users color="#6B7280" size={24} />
          </div>
          <span style={{ fontSize: '48px', fontWeight: 900, color: 'white', lineHeight: 1 }}>{stats.equipe}</span>
        </div>

        {/* Card: Presentes Hoje */}
        <div style={{ backgroundColor: '#1E293B', padding: '30px', borderRadius: '25px', display: 'flex', flexDirection: 'column', borderLeft: '4px solid #03DAC6', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
             <span style={{ color: '#94A3B8', fontSize: '14px', fontWeight: 800, letterSpacing: '1px' }}>PRESENTES HOJE</span>
             <div style={{ padding: '6px', backgroundColor: 'rgba(3, 218, 198, 0.1)', borderRadius: '8px' }}>
                <CheckCircle2 color="#03DAC6" size={20} />
             </div>
          </div>
          <span style={{ fontSize: '48px', fontWeight: 900, color: 'white', lineHeight: 1 }}>{stats.presentes}</span>
        </div>

        {/* Card: Total de Batidas */}
        <div style={{ backgroundColor: '#1E293B', padding: '30px', borderRadius: '25px', display: 'flex', flexDirection: 'column', borderLeft: '4px solid #6200EE', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
             <span style={{ color: '#94A3B8', fontSize: '14px', fontWeight: 800, letterSpacing: '1px' }}>FLUXO DE BATIDAS</span>
             <Clock color="#6200EE" size={24} />
          </div>
          <span style={{ fontSize: '48px', fontWeight: 900, color: 'white', lineHeight: 1 }}>{stats.batidas}</span>
        </div>

      </div>

      {/* Tabela de Logs */}
      <div style={{ backgroundColor: '#1E293B', padding: '35px', borderRadius: '30px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
        <h2 style={{ fontSize: '20px', fontWeight: 900, marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '10px' }}>
           Últimos Registros
        </h2>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #334155', color: '#94A3B8', fontSize: '12px', letterSpacing: '1px' }}>
                <th style={{ padding: '15px 10px' }}>COLABORADOR</th>
                <th style={{ padding: '15px 10px' }}>TIPO DE REGISTRO</th>
                <th style={{ padding: '15px 10px' }}>HORÁRIO</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                // Formata a data (YYYY-MM-DD HH:MM:SS)
                const dateObj = new Date(log.timestamp.replace(' ', 'T'));
                const timeStr = dateObj.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

                return (
                  <tr key={log.id} style={{ borderBottom: '1px solid #334155', transition: 'background-color 0.2s', cursor: 'default' }} onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#0F172A'} onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <td style={{ padding: '20px 10px', fontWeight: 'bold' }}>{log.employeeName}</td>
                    
                    <td style={{ padding: '20px 10px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.03)', border: `1px solid ${getRecordColor(log.recordType)}`, fontSize: '12px', fontWeight: 900, color: getRecordColor(log.recordType) }}>
                        {getRecordIcon(log.recordType)}
                        {log.recordType}
                      </div>
                    </td>
                    
                    <td style={{ padding: '20px 10px', color: '#94A3B8', fontFamily: 'monospace', fontSize: '14px' }}>
                      {timeStr}
                    </td>
                  </tr>
                );
              })}
              
              {logs.length === 0 && (
                <tr>
                   <td colSpan={3} style={{ textAlign: 'center', padding: '40px', color: '#64748B', fontWeight: 'bold' }}>Nenhum registro encontrado hoje.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Necessário importar o ícone CheckCircle2 que usei ali em cima no card "Presentes Hoje"
import { CheckCircle2 } from "lucide-react";