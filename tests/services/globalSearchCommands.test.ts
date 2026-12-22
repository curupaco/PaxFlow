import { describe, it, expect } from 'vitest';
import { buscarComandosNavegacao } from '../../src/components/GlobalHeaderSearch';

describe('GlobalHeaderSearch - Comandos Rápidos de Navegação', () => {
  it('deve retornar comandos financeiros apenas quando usuário tiver acesso ao Financeiro', () => {
    // Setup & Action
    const comFin = buscarComandosNavegacao('conciliacao', { podeFinanceiro: true, isAdmin: false });
    const semFin = buscarComandosNavegacao('conciliacao', { podeFinanceiro: false, isAdmin: false });

    // Assert
    expect(comFin.some(c => c.extraId === 'conciliacao')).toBe(true);
    expect(semFin).toHaveLength(0);
  });

  it('deve ocultar Cadastros e Configurações para não-administradores e respeitar feature flags', () => {
    // Setup & Action
    const adminCmds = buscarComandosNavegacao('config', { isAdmin: true, podeFinanceiro: true });
    const consultorCmds = buscarComandosNavegacao('config', { isAdmin: false, podeFinanceiro: false });
    const studioDesligado = buscarComandosNavegacao('studio', { studioEnabled: false });

    // Assert
    expect(adminCmds.some(c => c.page === 'configuracoes')).toBe(true);
    expect(consultorCmds).toHaveLength(0);
    expect(studioDesligado).toHaveLength(0);
  });
});
