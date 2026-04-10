import React, { useState, useEffect, useCallback } from "react";
import { UserPlus, Users, Trash2, Camera, ShieldCheck } from "lucide-react";

interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  position: string;
  faceDescriptor: string | null;
}

export default function Team() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("COLABORADOR");
  const [newPosition, setNewPosition] = useState("");

  // 1. Função de busca ÚNICA e REUTILIZÁVEL
  const fetchTeam = useCallback(async () => {
    try {
      const res = await fetch("http://localhost:3333/employees");
      if (!res.ok) throw new Error("Falha ao buscar");
      const data = await res.json();
      setEmployees(data); // Aqui os dados REAIS entram no estado
    } catch (err) {
      console.error("Erro ao buscar equipe:", err);
    }
  }, []);

  // 2. Chama a busca assim que a página abre
  useEffect(() => {
    fetchTeam();
  }, [fetchTeam]);

  // 3. Função de Cadastro corrigida
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:3333/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          role: newRole,
          position: newPosition || "Colaborador", // Garante que não vá vazio
        }),
      });

      if (res.ok) {
        await fetchTeam(); // ATUALIZA A LISTA NA HORA
        setNewName("");
        setNewEmail("");
        setNewPosition("");
        alert("Membro cadastrado com sucesso!");
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Erro ao cadastrar");
      }
    } catch {
      alert("Erro de conexão com o servidor");
    }
  };

  // 4. Função para deletar (Opcional, mas bom ter)
  const handleDelete = async (id: string) => {
    if (!confirm("Deseja realmente excluir este membro?")) return;
    try {
      const res = await fetch(`http://localhost:3333/employees/${id}`, { method: 'DELETE' });
      if (res.ok) fetchTeam();
    } catch {
      alert("Erro ao deletar");
    }
  };

  return (
    <div className="p-4 space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Formulário de Cadastro */}
        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-200 h-fit">
          <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
            <UserPlus className="text-red-600" size={24} /> Novo Cadastro
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <input
              type="text"
              placeholder="Nome Completo"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 font-medium"
              required
            />
            <input
              type="email"
              placeholder="E-mail"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 font-medium"
              required
            />
            <input
              type="text"
              placeholder="Cargo (Ex: Vendedor)"
              value={newPosition}
              onChange={(e) => setNewPosition(e.target.value)}
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:border-red-500 font-medium"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-slate-700"
            >
              <option value="COLABORADOR">Colaborador</option>
              <option value="GESTOR">Gestor</option>
              <option value="ADMIN">Administrador</option>
            </select>
            <button type="submit" className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl hover:bg-red-600 transition-all shadow-lg shadow-slate-200">
              Salvar Membro
            </button>
          </form>
        </div>

        {/* Lista de Equipe Ativa */}
        <div className="lg:col-span-2 bg-white rounded-[32px] shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center gap-2 font-bold text-slate-400">
            <Users size={20} /> Equipe Ativa ({employees.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <tbody className="divide-y divide-slate-50">
                {employees.length === 0 ? (
                  <tr>
                    <td className="p-10 text-center text-slate-400 font-medium">Nenhum membro cadastrado no banco de dados.</td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-6">
                        <div className="font-bold text-slate-700">{emp.name}</div>
                        <div className="text-xs text-slate-400">{emp.email} • <span className="italic">{emp.position}</span></div>
                      </td>
                      <td className="p-6">
                        <div className={`flex items-center gap-1 text-[10px] font-black px-3 py-1 rounded-full w-fit uppercase border ${
                          emp.role === 'ADMIN' ? 'text-red-600 bg-red-50 border-red-100' :
                          emp.role === 'GESTOR' ? 'text-purple-600 bg-purple-50 border-purple-100' :
                          'text-green-600 bg-green-50 border-green-100'
                        }`}>
                          <ShieldCheck size={12} /> {emp.role}
                        </div>
                      </td>
                      <td className="p-6 text-right space-x-2">
                        <button 
                          title="Cadastrar Biometria"
                          onClick={() => window.location.href = `/admin/biometria?id=${emp.id}`}
                          className="p-2 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        >
                          <Camera size={20} />
                        </button>
                        <button 
                          title="Excluir"
                          onClick={() => handleDelete(emp.id)}
                          className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                        >
                          <Trash2 size={20} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}