import { describe, it, expect, beforeEach } from 'vitest';
import {
  carregarFiltroSessao,
  salvarFiltroSessao,
  limparFiltroSessao,
  limparTodosFiltrosSessao
} from '../../src/utils/uiFilterSession';

describe('uiFilterSession', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).sessionStorage = {
      get length() { return store.size; },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); }
    };
  });

  it('deve salvar, carregar mesclando com padrão e limpar filtros da sessão', () => {
    // Setup
    const padrao = { consultorId: 'todos', status: 'todos', busca: '' };

    // Action 1: sem dados salvos retorna padrão
    expect(carregarFiltroSessao('viagens', padrao)).toEqual(padrao);

    // Action 2: salva estado parcial e recupera mesclado com padrão
    salvarFiltroSessao('viagens', { consultorId: 'c-1', busca: 'Paris' });
    const recuperado = carregarFiltroSessao('viagens', padrao);

    // Assert
    expect(recuperado).toEqual({ consultorId: 'c-1', status: 'todos', busca: 'Paris' });

    // Action 3: limpa sessão específica
    limparFiltroSessao('viagens');
    expect(carregarFiltroSessao('viagens', padrao)).toEqual(padrao);
  });

  it('deve limpar todas as chaves paxflow_ui_filter_ no logout sem afetar outras chaves', () => {
    // Setup
    salvarFiltroSessao('viagens-filtros:u1', { buscaTermo: 'Roma' });
    salvarFiltroSessao('orcamentos-filtros:u1', { buscaTermo: 'Paris' });
    (globalThis as any).sessionStorage.setItem('outra_chave', 'manter');

    // Action
    limparTodosFiltrosSessao();

    // Assert
    expect((globalThis as any).sessionStorage.getItem('paxflow_ui_filter_viagens-filtros:u1')).toBeNull();
    expect((globalThis as any).sessionStorage.getItem('paxflow_ui_filter_orcamentos-filtros:u1')).toBeNull();
    expect((globalThis as any).sessionStorage.getItem('outra_chave')).toBe('manter');
  });

  it('deve ignorar arrays ou valores não-objeto salvos no sessionStorage e retornar padrão', () => {
    // Setup
    const padrao = { consultorId: 'todos', status: 'todos' };
    (globalThis as any).sessionStorage.setItem('paxflow_ui_filter_viagens', '[1,2,3]');

    // Action
    const recuperado = carregarFiltroSessao('viagens', padrao);

    // Assert
    expect(recuperado).toEqual(padrao);
    expect(Array.isArray(recuperado)).toBe(false);
  });
});
