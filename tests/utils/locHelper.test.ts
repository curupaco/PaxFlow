import { describe, it, expect } from 'vitest';
import {
  limparPlaceholderLoc,
  extrairLocProduto,
  resolverLocsViagem,
  resolverLocReembolso
} from '../../src/utils/locHelper';

describe('locHelper - Resolução Unificada de Localizadores (LOC)', () => {
  it('deve descartar placeholders e normalizar códigos válidos em maiúsculas', () => {
    // Setup & Action & Assert
    expect(limparPlaceholderLoc('')).toBe('');
    expect(limparPlaceholderLoc('S/ LOC')).toBe('');
    expect(limparPlaceholderLoc('Sem LOC')).toBe('');
    expect(limparPlaceholderLoc('SEM LOCALIZADOR')).toBe('');
    expect(limparPlaceholderLoc('  abc123  ')).toBe('ABC123');
  });

  it('deve extrair localizador de codigo_reserva, dados_adicionais e trechos sem duplicatas', () => {
    // Setup
    const produto = {
      codigo_reserva: 'loc123',
      dados_adicionais: {
        localizador: 'LOC123',
        trechos: [{ loc: 'xy9988' }, { loc: 'LOC123' }]
      }
    };

    // Action
    const locs = extrairLocProduto(produto);

    // Assert
    expect(locs).toBe('LOC123, XY9988');
  });

  it('deve priorizar codigo_reserva do produto sobre codigo_localizador vazio em Reembolsos', () => {
    // Setup
    const reembolsoComLocNoProduto = {
      id: 'rbs-1',
      produto: { tipo: 'HOTEL', codigo_reserva: 'htl-9988' },
      viagem: { codigo_localizador: null, produtos: [] }
    };
    const reembolsoComLocEmOutroProdutoDaViagem = {
      id: 'rbs-2',
      produto: { tipo: 'SEGURO', codigo_reserva: '' },
      viagem: {
        codigo_localizador: '',
        produtos: [{ codigo_reserva: 'aer-5544' }, { codigo_reserva: 'htl-7711' }]
      }
    };
    const reembolsoSemLoc = {
      id: 'rbs-3',
      produto: { tipo: 'OUTRO', codigo_reserva: 'S/ LOC' },
      viagem: { codigo_localizador: '', produtos: [] }
    };

    // Action
    const loc1 = resolverLocReembolso(reembolsoComLocNoProduto);
    const loc2 = resolverLocReembolso(reembolsoComLocEmOutroProdutoDaViagem);
    const loc3 = resolverLocReembolso(reembolsoSemLoc);

    // Assert
    expect(loc1).toBe('HTL-9988');
    expect(loc2).toBe('AER-5544, HTL-7711');
    expect(loc3).toBe('');
  });

  it('deve consolidar localizadores do cabeçalho e produtos da viagem sem duplicar', () => {
    // Setup
    const viagem = {
      codigo_localizador: '26587549',
      produtos: [
        { codigo_reserva: '26587549' },
        { codigo_reserva: 'AZL9900' }
      ]
    };

    // Action
    const resultado = resolverLocsViagem(viagem);

    // Assert
    expect(resultado).toBe('26587549, AZL9900');
  });
});
