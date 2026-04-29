import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileText, CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import { fetchApi, getActorName } from '../config';

interface MassRegisterProps {
  onSuccess: () => void;
  onClose: () => void;
}

export default function AdminMassRegister({ onSuccess, onClose }: MassRegisterProps) {
  const [data, setData] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = event.target?.result;
        if (!data) throw new Error("Falha ao ler o conteúdo do arquivo.");
        
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Lemos como matriz de matrizes (array of arrays) para flexibilidade total
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
        
        console.log("📊 Linhas brutas detectadas:", rows);

        if (rows.length === 0) {
          setError("A planilha parece estar vazia.");
          return;
        }

        // 1. Encontrar a linha que contém o cabeçalho
        let headerIndex = -1;
        const keywords = ['nome', 'email', 'nome completo', 'e-mail', 'cargo'];
        
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (row.some(cell => typeof cell === 'string' && keywords.includes(cell.toLowerCase().trim()))) {
            headerIndex = i;
            break;
          }
        }

        if (headerIndex === -1) {
          setError("Não conseguimos identificar os cabeçalhos (Nome, Email...). Verifique a primeira linha da sua planilha.");
          return;
        }

        const headers = rows[headerIndex].map(h => String(h || "").toLowerCase().trim());
        const dataRows = rows.slice(headerIndex + 1);

        const getColIndex = (possibleNames: string[]) => {
          return headers.findIndex(h => possibleNames.some(pn => pn.toLowerCase() === h));
        };

        const idxName = getColIndex(['nome', 'name', 'nome completo']);
        const idxEmail = getColIndex(['email', 'e-mail', 'mail']);
        const idxPosition = getColIndex(['cargo', 'position', 'função', 'funcao']);
        const idxPhone = getColIndex(['telefone', 'phone', 'celular', 'whatsapp']);
        const idxExternal = getColIndex(['externo', 'external', 'trabalho externo']);

        const mappedData = dataRows.map((row) => {
          const name = idxName !== -1 ? String(row[idxName] || "").trim() : "";
          const email = idxEmail !== -1 ? String(row[idxEmail] || "").trim() : "";
          const position = idxPosition !== -1 ? String(row[idxPosition] || "").trim() : "";
          const phone = idxPhone !== -1 ? String(row[idxPhone] || "").trim() : "";
          
          const extVal = idxExternal !== -1 ? String(row[idxExternal] || "").toLowerCase() : "";
          const isExternal = extVal === "sim" || extVal === "yes" || extVal === "true" || extVal === "1";

          return { 
            name, 
            email, 
            position, 
            phone, 
            isExternal,
            role: "COLABORADOR",
            workload: 8,
            startTime: "08:00",
            lunchDuration: 60
          };
        }).filter(item => item.name && item.email && item.email.includes("@"));

        console.log("✅ Dados mapeados com sucesso:", mappedData);

        if (mappedData.length === 0) {
          setError("Nenhum colaborador válido encontrado. Verifique se as colunas 'Nome' e 'Email' estão preenchidas corretamente.");
        } else {
          setData(mappedData);
          setError(null);
        }
      } catch (err: any) {
        console.error("❌ Erro na importação:", err);
        setError("Erro ao ler planilha: " + (err.message || "Formato inválido."));
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleSubmit = async () => {
    if (data.length === 0) return;
    setIsProcessing(true);
    setResults(null);

    try {
      const res = await fetchApi("/employees/bulk", {
        method: "POST",
        body: JSON.stringify({
          employees: data,
          actorName: getActorName()
        })
      });

      if (res.ok) {
        const resultData = await res.json();
        setResults(resultData.results);
        onSuccess();
      } else {
        setError("Erro ao enviar dados para o servidor.");
      }
    } catch (err) {
      setError("Erro de conexão.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* HEADER */}
        <div className="p-8 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#03DAC6]/10 rounded-2xl flex items-center justify-center border border-[#03DAC6]/20">
              <Upload className="w-6 h-6 text-[#03DAC6]" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Registro em Massa</h2>
              <p className="text-xs text-slate-500">Importe colaboradores via Excel (.xlsx, .csv)</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-3 text-slate-500 hover:text-white hover:bg-slate-800 rounded-2xl transition-all"
          >
            <XCircle size={24} />
          </button>
        </div>

        {/* CONTENT */}
        <div className="p-8 overflow-y-auto flex-1 custom-scrollbar">
          {!results ? (
            <div className="space-y-8">
              {/* DROPZONE */}
              <div className="relative">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div className="border-2 border-dashed border-slate-700 hover:border-[#03DAC6]/50 rounded-[2rem] p-12 flex flex-col items-center justify-center gap-4 bg-slate-800/20 transition-all">
                  <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center text-slate-500 group-hover:text-[#03DAC6]">
                    <FileText size={32} />
                  </div>
                  <div className="text-center">
                    <p className="text-slate-200 font-bold">Arraste sua planilha aqui</p>
                    <p className="text-xs text-slate-500 mt-1">ou clique para selecionar arquivo</p>
                  </div>
                </div>
              </div>

              {/* DOWNLOAD TEMPLATE */}
              <div className="bg-slate-950/50 rounded-2xl p-4 border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertCircle size={18} className="text-amber-500" />
                  <span className="text-xs text-slate-400">Certifique-se que a planilha tenha as colunas: <strong>Nome, Email, Cargo, Telefone, Externo</strong></span>
                </div>
              </div>

              {/* PREVIEW TABLE */}
              {data.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest flex items-center gap-2">
                    Prévia dos Dados <span className="text-[#03DAC6] bg-[#03DAC6]/10 px-2 py-0.5 rounded-full text-[10px]">{data.length} encontrados</span>
                  </h3>
                  <div className="border border-slate-800 rounded-2xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-800/50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                        <tr>
                          <th className="px-4 py-3">Nome</th>
                          <th className="px-4 py-3">E-mail</th>
                          <th className="px-4 py-3">Cargo</th>
                          <th className="px-4 py-3">Externo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-xs">
                        {data.slice(0, 5).map((row, i) => (
                          <tr key={i} className="text-slate-300">
                            <td className="px-4 py-3 font-bold">{row.name}</td>
                            <td className="px-4 py-3 text-slate-400">{row.email}</td>
                            <td className="px-4 py-3 font-medium">{row.position}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${row.isExternal ? 'bg-amber-500/10 text-amber-500' : 'bg-slate-800 text-slate-500'}`}>
                                {row.isExternal ? "SIM" : "NÃO"}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {data.length > 5 && (
                          <tr>
                            <td colSpan={4} className="px-4 py-3 text-center text-slate-500 italic">... e mais {data.length - 5} colaboradores</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <XCircle size={16} />
                  {error}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center py-4">
                <h3 className="text-lg font-bold text-white">Processamento Concluído</h3>
                <p className="text-xs text-slate-500">Resultados da importação em massa</p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {results.map((res, i) => (
                  <div key={i} className={`p-4 rounded-xl border flex items-center justify-between ${res.status === 'success' ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-red-500/5 border-red-500/20'}`}>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-white">{res.email}</span>
                      {res.status === 'error' && <span className="text-[10px] text-red-400">{res.message}</span>}
                    </div>
                    {res.status === 'success' ? (
                      <CheckCircle className="text-emerald-400 w-5 h-5" />
                    ) : (
                      <XCircle className="text-red-400 w-5 h-5" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="p-8 border-t border-slate-800 flex gap-4">
          {!results ? (
            <>
              <button 
                onClick={onClose}
                className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-2xl transition-all"
              >
                CANCELAR
              </button>
              <button 
                disabled={data.length === 0 || isProcessing}
                onClick={handleSubmit}
                className="flex-[2] py-4 bg-[#03DAC6] hover:bg-[#02b3a3] text-slate-900 font-bold rounded-2xl transition-all shadow-lg shadow-[#03DAC6]/10 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isProcessing ? <Loader2 className="animate-spin" /> : <Upload size={20} />}
                {isProcessing ? "PROCESSANDO..." : `IMPORTAR ${data.length} COLABORADORES`}
              </button>
            </>
          ) : (
            <button 
              onClick={onClose}
              className="w-full py-4 bg-[#03DAC6] text-slate-900 font-bold rounded-2xl transition-all"
            >
              CONCLUIR
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
