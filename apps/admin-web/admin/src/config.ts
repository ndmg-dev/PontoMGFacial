// Configuração central da API
// Em produção, o Coolify injeta a VITE_API_URL. Localmente usa localhost.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333";


// Chave usada para persistir os dados do admin no localStorage
const ADMIN_KEY = "lookin_admin";

/** Retorna o nome do usuário logado para uso nos logs de auditoria */
export function getActorName(): string {
  try {
    const data = JSON.parse(localStorage.getItem(ADMIN_KEY) || "{}");
    return data.name || "Admin";
  } catch {
    return "Admin";
  }
}

/** Retorna a foto do usuário logado vinda do Google */
export function getActorPicture(): string | null {
  try {
    const data = JSON.parse(localStorage.getItem(ADMIN_KEY) || "{}");
    return data.picture || null;
  } catch {
    return null;
  }
}

/** Retorna o ID da empresa do usuário logado */
export function getTenantId(): string | null {
  // Prioridade 1: Variável de ambiente fixa (Deploy Individual)
  if (import.meta.env.VITE_COMPANY_ID) {
    return import.meta.env.VITE_COMPANY_ID;
  }

  try {
    const data = JSON.parse(localStorage.getItem(ADMIN_KEY) || "{}");
    return data.companyId || null;
  } catch {
    return null;
  }
}

/** Persiste os dados do usuário logado no localStorage */
export function setActorData(data: { name: string; email?: string; role?: string; picture?: string; phone?: string; companyId?: string }) {
  localStorage.setItem(ADMIN_KEY, JSON.stringify(data));
}
/** Helper centralizado para chamadas de API com Tenant ID e Auth */
export async function fetchApi(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("lookin_token");
  const tenantId = getTenantId();

  const headers: any = {
    "Content-Type": "application/json",
    ...(token ? { "Authorization": `Bearer ${token}` } : {}),
    ...(tenantId ? { "x-tenant-id": tenantId } : {}),
  };

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  // Ajusta o path para evitar duplicidade caso a API_URL já termine com /api
  const cleanPath = (API_URL.endsWith('/api') && path.startsWith('/api')) 
    ? path.replace('/api', '') 
    : path;

  const response = await fetch(`${API_URL}${cleanPath}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem("lookin_token");
    window.location.href = "/login";
  }

  return response;
}

