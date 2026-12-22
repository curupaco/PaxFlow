/**
 * Utilitário leve sobre sessionStorage exclusivo para estado de filtros de interface
 * durante a sessão aberta do navegador (nunca persiste dados de negócio).
 */

const PREFIXO = 'paxflow_ui_filter_';

export function carregarFiltroSessao<T>(chave: string, padrao: T): T {
  try {
    if (typeof sessionStorage === 'undefined') return padrao;
    const raw = sessionStorage.getItem(`${PREFIXO}${chave}`);
    if (!raw) return padrao;
    const parsed = JSON.parse(raw);
    if (padrao !== null && !Array.isArray(padrao) && typeof padrao === 'object') {
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...padrao, ...parsed };
      }
      return padrao;
    }
    if (Array.isArray(padrao)) {
      return Array.isArray(parsed) ? (parsed as T) : padrao;
    }
    if (typeof parsed !== typeof padrao) {
      return padrao;
    }
    return parsed as T;
  } catch {
    return padrao;
  }
}

export function salvarFiltroSessao<T>(chave: string, valor: T): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(`${PREFIXO}${chave}`, JSON.stringify(valor));
  } catch {
    // Ignora silenciosamente se sessionStorage estiver restrito
  }
}

export function limparFiltroSessao(chave: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(`${PREFIXO}${chave}`);
  } catch {
    // Ignora silenciosamente
  }
}

export function limparTodosFiltrosSessao(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(PREFIXO)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach(k => sessionStorage.removeItem(k));
  } catch {
    // Ignora silenciosamente
  }
}
