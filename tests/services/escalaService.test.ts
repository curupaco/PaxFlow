import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EscalaService, isSameConsultantName } from '../../src/services/escalaService';
import { supabase } from '../../src/services/supabase';
import { PushSenderService } from '../../src/services/pushSenderService';
import { createSupabaseQueryMock as createQueryMock } from '../mocks/supabaseMock';

vi.mock('../../src/services/supabase', () => {
  const mockFrom = vi.fn();
  return {
    supabase: {
      from: mockFrom
    }
  };
});

vi.mock('../../src/services/pushSenderService', () => {
  return {
    PushSenderService: {
      sendToUser: vi.fn().mockResolvedValue({ success: true, status: 200 })
    }
  };
});

describe('EscalaService Subcutaneous Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================
  // FLUXO 1: UTILITÁRIOS E REGRAS DE NEGÓCIO
  // ==========================================

  it('deve identificar correspondencia de nomes de consultores com variacoes', () => {
    // Setup
    const nome1 = 'Thiago Costa';
    const nome2 = 'Thiago C.';
    const nome3 = 'Carlos Silva';

    // Action
    const matchSame = isSameConsultantName(nome1, 'thiago costa');
    const matchFirst = isSameConsultantName(nome1, nome2);
    const matchDiff = isSameConsultantName(nome1, nome3);

    // Assert
    expect(matchSame).toBe(true);
    expect(matchFirst).toBe(true);
    expect(matchDiff).toBe(false);
  });

  it('deve mapear feriados nacionais e estaduais do mes corretamente', () => {
    // Setup
    const ano = 2026;
    const mesSetembro = 9;

    // Action
    const feriados = EscalaService.getFeriadosDoMes(ano, mesSetembro);

    // Assert
    expect(feriados[7]).toBeDefined();
    expect(feriados[7].nome).toBe('Independência do Brasil');
    expect(feriados[7].tipo).toBe('nacional');
  });

  // ==========================================
  // FLUXO 2: ORDENAÇÃO E CÉLULAS DA ESCALA
  // ==========================================

  it('deve carregar ordem customizada de consultores a partir de escala_eventos', async () => {
    // Setup
    const mockOrdem = ['Thiago Costa', 'Carlos Consultor', 'Marina Gestora'];
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_eventos') {
        return createQueryMock({ consultor_nome: JSON.stringify(mockOrdem) });
      }
      return createQueryMock(null);
    });

    // Action
    const ordem = await EscalaService.loadOrdemConsultores();

    // Assert
    expect(ordem).toEqual(mockOrdem);
  });

  it('deve persistir celula da escala_diaria com observacao customizada', async () => {
    // Setup
    const ano = 2026;
    const mes = 9;
    const diaIndex = 14; // Dia 15
    const consultor = 'Thiago Costa';
    const turno = '12-19';
    const observacao = 'Plantão excepcional';

    const mockUpsert = vi.fn().mockResolvedValue({ error: null });
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return { upsert: mockUpsert };
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.salvarCelulaEscala(ano, mes, consultor, diaIndex, turno, observacao);

    // Assert
    expect(sucesso).toBe(true);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        consultor_nome: consultor,
        data: '2026-09-15',
        turno_codigo: turno,
        observacao_custom: observacao
      }),
      expect.anything()
    );
  });

  it('deve preencher mes em lote atribuindo folgas semanais e turno padrao', async () => {
    // Setup
    const ano = 2026;
    const mes = 9; // Setembro tem 30 dias
    const consultor = 'Carlos Consultor';
    const turnoPadrao = '10-17';
    const diasFolga = [0, 6]; // Domingo e Sábado

    let rowsEnviadas: any[] = [];
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return {
          upsert: vi.fn((rows) => {
            rowsEnviadas = rows;
            return Promise.resolve({ error: null });
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.preencherMesEmLote(ano, mes, consultor, turnoPadrao, diasFolga);

    // Assert
    expect(sucesso).toBe(true);
    expect(rowsEnviadas.length).toBe(30);
    // 06/09/2026 é Domingo (dow 0) -> deve ser Folga
    const domingoItem = rowsEnviadas.find(r => r.data === '2026-09-06');
    expect(domingoItem?.turno_codigo).toBe('Folga');
    // 08/09/2026 é Terça-feira (dow 2) -> deve ser 10-17
    const tercaItem = rowsEnviadas.find(r => r.data === '2026-09-08');
    expect(tercaItem?.turno_codigo).toBe('10-17');
  });

  // ==========================================
  // FLUXO 3: CRIAÇÃO E CANCELAMENTO DE SOLICITAÇÕES
  // ==========================================

  it('deve criar solicitacao de folga com status pendente_admin e notificar admins via push', async () => {
    // Setup
    const solicitacaoData = {
      tipo: 'folga' as const,
      solicitante_id: 'a1111111-b222-c333-d444-e55555555555',
      solicitante_nome: 'Thiago Costa',
      data_origem: '2026-09-20',
      data_destino: '2026-09-20',
      motivo: 'Casamento familiar',
      status: 'pendente_admin' as const
    };

    const mockInsert = vi.fn().mockResolvedValue({ error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return { insert: mockInsert };
      }
      if (table === 'profiles') {
        return createQueryMock([{ id: 'admin-uuid-1', role: 'admin' }]);
      }
      return createQueryMock([]);
    });

    // Action
    const result = await EscalaService.criarSolicitacao(solicitacaoData);

    // Assert
    expect(result.id).toBeDefined();
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'folga',
        solicitante_nome: 'Thiago Costa',
        status: 'pendente_admin'
      })
    );
    expect(PushSenderService.sendToUser).toHaveBeenCalledWith(
      'admin-uuid-1',
      expect.objectContaining({
        title: expect.stringContaining('Solicitação de Escala: Folga Semanal')
      })
    );
  });

  it('deve cancelar solicitacao pendente se executado pelo solicitante', async () => {
    // Setup
    const solId = 'sol-pendente-123';
    const userId = 'user-solicitante-uuid';

    const mockUpdate = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        const q = createQueryMock({
          id: solId,
          solicitante_id: userId,
          status: 'pendente_admin'
        });
        q.update = mockUpdate;
        return q;
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.cancelarSolicitacao(solId, userId);

    // Assert
    expect(sucesso).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'recusado',
        resposta_admin: 'Cancelada pelo próprio solicitante'
      })
    );
  });

  it('nao deve permitir cancelar solicitacao que ja foi aprovada', async () => {
    // Setup
    const solId = 'sol-aprovada-999';
    const userId = 'user-solicitante-uuid';

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock({
          id: solId,
          solicitante_id: userId,
          status: 'aprovado'
        });
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.cancelarSolicitacao(solId, userId);

    // Assert
    expect(sucesso).toBe(false);
  });

  // ==========================================
  // FLUXO 4: APROVAÇÃO E INVERSÃO DE TURNOS
  // ==========================================

  it('deve bloquear atualizacao se solicitacao ja foi processada (alreadyProcessed)', async () => {
    // Setup
    const solId = 'sol-finalizada-1';

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock({
          id: solId,
          status: 'aprovado',
          respondido_por: 'Marina Admin'
        });
      }
      return createQueryMock([]);
    });

    // Action
    const result = await EscalaService.atualizarStatusSolicitacao(solId, 'recusado');

    // Assert
    expect(result.success).toBe(false);
    expect(result.alreadyProcessed).toBe(true);
    expect(result.currentStatus).toBe('aprovado');
  });

  it('deve aprovar troca bilateral invertendo turnos dos consultores na escala_diaria', async () => {
    // Setup
    const solId = 'sol-troca-uuid-777';
    const solicitacaoTroca = {
      id: solId,
      tipo: 'troca',
      status: 'pendente_admin',
      solicitante_id: 'a1111111-0000-0000-0000-000000000001',
      solicitante_nome: 'Thiago Costa',
      destinatario_id: 'b2222222-0000-0000-0000-000000000002',
      destinatario_nome: 'Carlos Consultor',
      data_origem: '2026-09-10', // Dia 10
      data_destino: '2026-09-15' // Dia 15
    };

    const spySalvarCelula = vi.spyOn(EscalaService, 'salvarCelulaEscala').mockResolvedValue(true);
    const spyLoadEscala = vi.spyOn(EscalaService, 'loadEscalaMensal').mockResolvedValue({
      'Thiago Costa': ['10-17', '10-17', '10-17', '10-17', '10-17', '10-17', '10-17', '10-17', '10-17', '10-17'], // Dia 10 é índice 9 ('10-17')
      'Carlos Consultor': ['14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21', '14-21'] // Dia 15 é índice 14 ('14-21')
    });

    const mockUpdate = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        const q = createQueryMock(solicitacaoTroca);
        q.update = mockUpdate;
        return q;
      }
      return createQueryMock([]);
    });

    // Action
    const result = await EscalaService.atualizarStatusSolicitacao(solId, 'aprovado', 'Troca aprovada', 'Gestor');

    // Assert
    expect(result.success).toBe(true);
    // Deve salvar turno do Carlos (14-21) para o Thiago no dia 10 (idx 9)
    expect(spySalvarCelula).toHaveBeenCalledWith(2026, 9, 'Thiago Costa', 9, '14-21');
    // Deve salvar turno do Thiago (10-17) para o Carlos no dia 15 (idx 14)
    expect(spySalvarCelula).toHaveBeenCalledWith(2026, 9, 'Carlos Consultor', 14, '10-17');
    // Notifica solicitante original do deferimento
    expect(PushSenderService.sendToUser).toHaveBeenCalledWith(
      'a1111111-0000-0000-0000-000000000001',
      expect.objectContaining({
        title: expect.stringContaining('Resposta da Escala: Aprovada ✅')
      })
    );
  });

  it('deve carregar comentários e observações customizadas da escala_diaria', async () => {
    // Setup
    const mockRows = [
      { consultor_nome: 'Thiago Costa', data: '2026-09-05', observacao_custom: 'Entrada às 11h' },
      { consultor_nome: 'Carlos Consultor', data: '2026-09-12', observacao_custom: 'Reunião comercial' }
    ];

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return createQueryMock(mockRows);
      }
      return createQueryMock([]);
    });

    // Action
    const obsMap = await EscalaService.loadEscalaComentarios(2026, 9);

    // Assert
    expect(obsMap['Thiago Costa']).toBeDefined();
    expect(obsMap['Thiago Costa'][4]).toBe('Entrada às 11h'); // Dia 5 -> índice 4
    expect(obsMap['Carlos Consultor']).toBeDefined();
    expect(obsMap['Carlos Consultor'][11]).toBe('Reunião comercial'); // Dia 12 -> índice 11
  });

  it('deve persistir a ordenação customizada de consultores no Supabase', async () => {
    // Setup
    const novaOrdem = ['Marina Gestora', 'Thiago Costa', 'Carlos Consultor'];
    const mockUpsert = vi.fn().mockResolvedValue({ error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_eventos') {
        return {
          upsert: mockUpsert
        };
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.salvarOrdemConsultores(novaOrdem);

    // Assert
    expect(sucesso).toBe(true);
    expect(mockUpsert).toHaveBeenCalledWith(expect.objectContaining({
      titulo: 'CONFIG_ORDEM_ESCALA',
      consultor_nome: JSON.stringify(novaOrdem)
    }));
  });

  it('deve impedir atualização concorrente se a solicitação já foi aprovada ou recusada por outro admin', async () => {
    // Setup
    const solicitacaoJaProcessada = {
      id: 'sol-concorrente-1',
      status: 'aprovado',
      respondido_por: 'Admin Primário',
      resposta_admin: 'Aprovado mais cedo',
    };

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock(solicitacaoJaProcessada);
      }
      return createQueryMock([]);
    });

    // Action
    const resultado = await EscalaService.atualizarStatusSolicitacao(
      'sol-concorrente-1',
      'recusado',
      'Tentando recusar depois',
      'Admin Secundário'
    );

    // Assert
    expect(resultado.success).toBe(false);
    expect(resultado.alreadyProcessed).toBe(true);
    expect(resultado.currentStatus).toBe('aprovado');
    expect(resultado.respondidoPor).toBe('Admin Primário');
  });

  it('deve processar recusa de solicitação e notificar o consultor solicitante via push', async () => {
    // Setup
    const solPendente = {
      id: 'sol-recusar-1',
      status: 'pendente_admin',
      tipo: 'folga',
      solicitante_id: 'user-consultor-123',
      solicitante_nome: 'Consultor Pedinte',
      data_origem: '2026-10-15',
    };

    const mockUpdate = vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null })
    }));

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        const queryMock = createQueryMock(solPendente);
        queryMock.update = mockUpdate;
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action
    const resultado = await EscalaService.atualizarStatusSolicitacao(
      'sol-recusar-1',
      'recusado',
      'Limite de folgas diárias atingido',
      'Gestor Malta'
    );

    // Assert
    expect(resultado.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'recusado',
        resposta_admin: expect.stringContaining('Limite de folgas diárias atingido'),
      })
    );
    expect(PushSenderService.sendToUser).toHaveBeenCalledWith(
      'user-consultor-123',
      expect.objectContaining({
        title: expect.stringContaining('Resposta da Escala: Recusada ❌'),
        body: expect.stringContaining('foi recusada ❌ pela gestão'),
      })
    );
  });

  it('deve permitir cancelamento de solicitação pendente pelo próprio solicitante', async () => {
    // Setup
    const solPendente = {
      id: 'sol-cancelar-1',
      status: 'pendente_colega',
      solicitante_id: 'user-autor-1',
    };

    const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const mockUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEq });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        const queryMock = createQueryMock(solPendente);
        queryMock.update = mockUpdate;
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action
    const cancelado = await EscalaService.cancelarSolicitacao('sol-cancelar-1', 'user-autor-1');

    // Assert
    expect(cancelado).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'recusado',
        resposta_admin: 'Cancelada pelo próprio solicitante',
      })
    );
  });

  it('não deve permitir cancelamento se a solicitação já estiver concluída ou aprovada', async () => {
    // Setup
    const solConcluida = {
      id: 'sol-aprovada-antiga',
      status: 'aprovado',
      solicitante_id: 'user-autor-1',
    };

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock(solConcluida);
      }
      return createQueryMock([]);
    });

    // Action
    const cancelado = await EscalaService.cancelarSolicitacao('sol-aprovada-antiga', 'user-autor-1');

    // Assert
    expect(cancelado).toBe(false);
  });

  it('deve excluir evento de escala da tabela escala_eventos', async () => {
    // Setup
    const mockDeleteEq = vi.fn().mockResolvedValue({ error: null });
    const mockDelete = vi.fn().mockReturnValue({ eq: mockDeleteEq });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_eventos') {
        return { delete: mockDelete };
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.deletarEvento('evt-12345');

    // Assert
    expect(sucesso).toBe(true);
    expect(mockDeleteEq).toHaveBeenCalledWith('id', 'evt-12345');
  });

  // ==========================================
  // FLUXO 4: ÚLTIMOS 3 FERIADOS AUTOMÁTICOS E AJUSTES
  // ==========================================

  it('deve identificar dinamicamente os 3 ultimos feriados ocorridos ate outubro de 2026', () => {
    // Setup
    const ano = 2026;
    const mesOutubro = 10;

    // Action
    const ultimosTres = EscalaService.getUltimosTresFeriados(ano, mesOutubro);

    // Assert
    expect(ultimosTres.length).toBe(3);
    expect(ultimosTres[0].data).toBe('09/07');
    expect(ultimosTres[0].dataIso).toBe('2026-07-09');
    expect(ultimosTres[1].data).toBe('07/09');
    expect(ultimosTres[1].dataIso).toBe('2026-09-07');
    expect(ultimosTres[2].data).toBe('12/10');
    expect(ultimosTres[2].dataIso).toBe('2026-10-12');
  });

  it('deve identificar os 3 ultimos feriados ocorridos para meses anteriores como julho', () => {
    // Setup
    const ano = 2026;
    const mesJulho = 7;

    // Action
    const ultimosTres = EscalaService.getUltimosTresFeriados(ano, mesJulho);

    // Assert
    expect(ultimosTres.length).toBe(3);
    expect(ultimosTres[0].data).toBe('21/04');
    expect(ultimosTres[1].data).toBe('01/05');
    expect(ultimosTres[2].data).toBe('09/07');
  });

  it('deve identificar os 3 ultimos feriados ocorridos em 04 de novembro de 2026 sem incluir feriados futuros (15/11 e 20/11)', () => {
    // Setup: Data de corte 04/11/2026 (Finados já passou, mas Proclamação e Consciência Negra ainda não)
    const dataCorte = '2026-11-04';

    // Action
    const ultimosTres = EscalaService.getUltimosTresFeriados(dataCorte);

    // Assert: Deve conter 07/09, 12/10 e 02/11 em ordem cronológica
    expect(ultimosTres.length).toBe(3);
    expect(ultimosTres[0].data).toBe('07/09');
    expect(ultimosTres[0].dataIso).toBe('2026-09-07');
    expect(ultimosTres[1].data).toBe('12/10');
    expect(ultimosTres[1].dataIso).toBe('2026-10-12');
    expect(ultimosTres[2].data).toBe('02/11');
    expect(ultimosTres[2].dataIso).toBe('2026-11-02');

    // NUNCA conter feriados futuros
    const datasIso = ultimosTres.map(f => f.dataIso);
    expect(datasIso).not.toContain('2026-11-15');
    expect(datasIso).not.toContain('2026-11-20');
    expect(datasIso).not.toContain('2026-12-25');
  });

  it('deve atualizar a lista dinamicamente conforme feriados futuros passam a ocorrer', () => {
    // Setup 1: Em 16/11/2026, 15/11 já ocorreu mas 20/11 ainda é futuro
    const feriadosEm16Nov = EscalaService.getUltimosTresFeriados('2026-11-16');
    // Assert 1
    expect(feriadosEm16Nov.map(f => f.data)).toEqual(['12/10', '02/11', '15/11']);

    // Setup 2: Em 21/11/2026, 20/11 já ocorreu
    const feriadosEm21Nov = EscalaService.getUltimosTresFeriados('2026-11-21');
    // Assert 2
    expect(feriadosEm21Nov.map(f => f.data)).toEqual(['02/11', '15/11', '20/11']);
  });

  it('deve carregar plantoes dos ultimos 3 feriados automaticamente a partir da escala_diaria', async () => {
    // Setup
    const ano = 2026;
    const mes = 10;

    const mockDadosEscala = [
      { consultor_nome: 'Marinna', turno_codigo: '10-19', data: '2026-07-09' },
      { consultor_nome: 'Aline', turno_codigo: 'Folga', data: '2026-07-09' },
      { consultor_nome: 'Guto', turno_codigo: '12-21', data: '2026-09-07' },
      { consultor_nome: 'Maria', turno_codigo: '10-19', data: '2026-09-07' },
      { consultor_nome: 'Eduardo', turno_codigo: 'Folga', data: '2026-09-07' },
      { consultor_nome: 'Guto', turno_codigo: '10-17', data: '2026-10-12' },
      { consultor_nome: 'Marinna', turno_codigo: '10-17', data: '2026-10-12' },
      { consultor_nome: 'Rafael', turno_codigo: '-', data: '2026-10-12' },
    ];

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return createQueryMock(mockDadosEscala);
      }
      if (table === 'escala_eventos') {
        return createQueryMock([]); // sem ajustes manuais
      }
      return createQueryMock([]);
    });

    // Action
    const feriados = await EscalaService.loadFeriadosPlantoes(ano, mes);

    // Assert
    expect(feriados.length).toBe(3);
    // 09/07
    expect(feriados[0].data).toBe('09/07');
    expect(feriados[0].consultoresTrabalharam).toContain('Marinna');
    expect(feriados[0].consultoresTrabalharam).not.toContain('Aline');

    // 07/09
    expect(feriados[1].data).toBe('07/09');
    expect(feriados[1].consultoresTrabalharam).toContain('Guto');
    expect(feriados[1].consultoresTrabalharam).toContain('Maria');
    expect(feriados[1].consultoresTrabalharam).not.toContain('Eduardo');

    // 12/10
    expect(feriados[2].data).toBe('12/10');
    expect(feriados[2].consultoresTrabalharam).toContain('Guto');
    expect(feriados[2].consultoresTrabalharam).toContain('Marinna');
    expect(feriados[2].consultoresTrabalharam).not.toContain('Rafael');
  });

  it('deve carregar os ultimos 3 feriados em novembro travando na data atual sem projetar feriados futuros', async () => {
    // Setup
    const ano = 2026;
    const mesNovembro = 11;

    const mockDadosEscala = [
      { consultor_nome: 'Aline', turno_codigo: '10-19', data: '2026-09-07' },
      { consultor_nome: 'Guto', turno_codigo: '10-19', data: '2026-10-12' },
      { consultor_nome: 'Aline', turno_codigo: '10-19', data: '2026-11-02' },
      { consultor_nome: 'Marinna', turno_codigo: '10-19', data: '2026-11-02' },
      { consultor_nome: 'Eduardo', turno_codigo: 'Folga', data: '2026-11-02' },
      // Feriados futuros (15/11 e 20/11) que NUNCA devem ser carregados
      { consultor_nome: 'Guto', turno_codigo: '10-19', data: '2026-11-15' },
      { consultor_nome: 'Rafael', turno_codigo: '10-19', data: '2026-11-20' },
    ];

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return createQueryMock(mockDadosEscala);
      }
      return createQueryMock([]);
    });

    // Action: Data de corte travada em 04/11/2026 para validar travamento contra feriados futuros de novembro
    const feriados = await EscalaService.loadFeriadosPlantoes(ano, mesNovembro, '2026-11-04');

    // Assert: Exatamente 3 feriados passados
    expect(feriados.length).toBe(3);

    // 1º: 07/09 (Independência)
    expect(feriados[0].data).toBe('07/09');
    expect(feriados[0].dataIso).toBe('2026-09-07');
    expect(feriados[0].consultoresTrabalharam).toContain('Aline');

    // 2º: 12/10 (Aparecida)
    expect(feriados[1].data).toBe('12/10');
    expect(feriados[1].dataIso).toBe('2026-10-12');
    expect(feriados[1].consultoresTrabalharam).toContain('Guto');

    // 3º: 02/11 (Finados)
    expect(feriados[2].data).toBe('02/11');
    expect(feriados[2].dataIso).toBe('2026-11-02');
    expect(feriados[2].consultoresTrabalharam).toContain('Aline');
    expect(feriados[2].consultoresTrabalharam).toContain('Marinna');
    expect(feriados[2].consultoresTrabalharam).not.toContain('Eduardo');

    // Prova de fogo: NUNCA deve conter feriados futuros de novembro
    const datasIso = feriados.map(f => f.dataIso);
    expect(datasIso).not.toContain('2026-11-15');
    expect(datasIso).not.toContain('2026-11-20');
    expect(datasIso).not.toContain('2026-12-25');
  });

  it('deve priorizar ajustes manuais de escala_eventos sobre a escala automatica', async () => {
    // Setup
    const ano = 2026;
    const mes = 10;

    // Escala_diaria tem Eduardo trabalhando em 12/10
    const mockDadosEscala = [
      { consultor_nome: 'Eduardo', turno_codigo: '10-19', data: '2026-10-12' },
    ];

    // Porém, o gestor salvou um ajuste manual definindo apenas 'Marinna' e 'Laura'
    const mockAjusteManual = [
      {
        id: 'fp-2026-10-12',
        titulo: 'PLANTÃO: Nsa. Sra. Aparecida',
        data: '2026-10-12',
        consultor_nome: 'Marinna, Laura'
      }
    ];

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_diaria') {
        return createQueryMock(mockDadosEscala);
      }
      if (table === 'escala_eventos') {
        return createQueryMock(mockAjusteManual);
      }
      return createQueryMock([]);
    });

    // Action
    const feriados = await EscalaService.loadFeriadosPlantoes(ano, mes);

    // Assert
    const feriadoAparecida = feriados.find(f => f.data === '12/10');
    expect(feriadoAparecida).toBeDefined();
    expect(feriadoAparecida?.consultoresTrabalharam).toEqual(['Marinna', 'Laura']);
    expect(feriadoAparecida?.consultoresTrabalharam).not.toContain('Eduardo');
  });

  it('deve salvar ajustes de plantoes na tabela escala_eventos com IDs canonicos', async () => {
    // Setup
    const itensSalvar = [
      {
        id: 'fp-2026-07-09',
        data: '09/07',
        dataIso: '2026-07-09',
        nome: 'Revolução Constitucionalista',
        nomeCurto: 'Rev. Constitucionalista',
        consultoresTrabalharam: ['Marinna']
      },
      {
        id: 'fp-2026-09-07',
        data: '07/09',
        dataIso: '2026-09-07',
        nome: 'Independência do Brasil',
        nomeCurto: 'Independência',
        consultoresTrabalharam: ['Guto', 'Maria']
      }
    ];

    let upsertPayload: any[] = [];
    const mockUpsert = vi.fn().mockImplementation((rows) => {
      upsertPayload = rows;
      return Promise.resolve({ error: null });
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_eventos') {
        return { upsert: mockUpsert };
      }
      return createQueryMock([]);
    });

    // Action
    const sucesso = await EscalaService.salvarFeriadosPlantoes(itensSalvar);

    // Assert
    expect(sucesso).toBe(true);
    expect(mockUpsert).toHaveBeenCalled();
    expect(upsertPayload.length).toBe(2);
    expect(upsertPayload[0].id).toBe(EscalaService.toValidUUID('plantao-2026-07-09'));
    expect(upsertPayload[0].titulo).toBe('PLANTÃO: Revolução Constitucionalista');
    expect(upsertPayload[0].consultor_nome).toBe('Marinna');
    expect(upsertPayload[1].id).toBe(EscalaService.toValidUUID('plantao-2026-09-07'));
    expect(upsertPayload[1].consultor_nome).toBe('Guto, Maria');
  });

  it('deve aplicar novas faixas a partir de 01/01/2027 preservando o histórico até 2026', async () => {
    // Setup
    vi.restoreAllMocks();
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'profiles') {
        return createQueryMock([{ id: 'p-1', nome: 'Maria', ativo: true, participa_escala: true }]);
      }
      if (table === 'escala_diaria' || table === 'escala_ordem') {
        return createQueryMock([]);
      }
      return createQueryMock([]);
    });

    // Action
    const presets2026 = EscalaService.getTurnoPresets(2026).map(p => p.codigo);
    const presets2027 = EscalaService.getTurnoPresets(2027).map(p => p.codigo);
    const grade2026 = await EscalaService.loadEscalaMensal(2026, 12);
    const grade2027 = await EscalaService.loadEscalaMensal(2027, 1);

    // Assert
    expect(presets2026).toContain('10-17');
    expect(presets2026).toContain('15-22');
    expect(presets2027.slice(0, 4)).toEqual(['10:00-16:30', '11:00-17:30', '12:00-18:30', '16:30-22:00']);
    expect(EscalaService.getTurnoCls('16:30-22:00')).toBe('c15');
    expect(EscalaService.getTurnoCls('10-17')).toBe('c10');
    expect(grade2026['Maria'][0]).toBe('10-17');
    expect(grade2027['Maria'][0]).toBe('10:00-16:30');
  });
});


