import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InboxService } from '../../src/services/inboxService';
import { supabase } from '../../src/services/supabase';
import { PushSenderService } from '../../src/services/pushSenderService';
import { createSupabaseQueryMock as createQueryMock } from '../mocks/supabaseMock';

vi.mock('../../src/services/pushSenderService', () => ({
  PushSenderService: {
    sendToUser: vi.fn().mockResolvedValue({ success: true })
  }
}));

vi.mock('../../src/services/supabase', () => {
  const mockFrom = vi.fn();
  return {
    supabase: {
      from: mockFrom
    }
  };
});

describe('InboxService Subcutaneous Flow Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================
  // FLUXO 1: LEITURA E PERSISTÊNCIA DE ALERTAS
  // ==========================================

  it('deve mapear corretamente variantes de IDs de alertas lidos a partir de notificacoes', async () => {
    // Setup
    const userId = 'user-uuid-1234';
    const targetItemId = 'c112f72b-5bde-4559-95b2-2a484ce10289';

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return createQueryMock([
          { id: 'notif-uuid-999', item_id: targetItemId, parent_id: targetItemId }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const readIds = await InboxService.getReadAlerts(userId);

    // Assert
    expect(readIds).toContain('mention-notif-uuid-999');
    expect(readIds).toContain(`escala-sol-${targetItemId}-inbox`);
    expect(readIds).toContain(`escala-sol-${targetItemId}-decisao`);
    expect(readIds).toContain(`dm-direct-${targetItemId}`);
    expect(readIds).toContain(`manual-${targetItemId}`);
    expect(readIds).toContain(`passport-${targetItemId}`);
    expect(readIds).toContain(`refund-${targetItemId}`);
  });

  it('deve inserir notificacao de leitura no Supabase para alerta de escala sem registro previo', async () => {
    // Setup
    const userId = 'd11433e1-06c5-4002-be7e-0e2c44bc5782';
    const targetItemId = 'c112f72b-5bde-4559-95b2-2a484ce10289';
    const alertId = `escala-sol-${targetItemId}-inbox`;

    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    queryMock.insert = mockInsert;

    (supabase.from as any).mockReturnValue(queryMock);

    // Action
    await InboxService.markAlertAsRead(userId, alertId);

    // Assert
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: userId,
        item_id: targetItemId,
        lida: true,
        arquivada: false
      })
    );
  });

  it('deve atualizar notificacao para lida = false ao marcar como nao lido', async () => {
    // Setup
    const userId = 'd11433e1-06c5-4002-be7e-0e2c44bc5782';
    const targetItemId = '55d071a9-8210-45db-9637-6877a4d3f9fa';
    const alertId = `escala-sol-${targetItemId}-decisao`;

    const mockUpdate = vi.fn().mockReturnThis();
    const mockEqId = vi.fn().mockResolvedValue({ data: null, error: null });
    mockUpdate.mockReturnValue({ eq: mockEqId });

    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'existing-notif-uuid' },
      error: null
    });
    queryMock.update = mockUpdate;

    (supabase.from as any).mockReturnValue(queryMock);

    // Action
    await InboxService.markAlertAsUnread(userId, alertId);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        lida: false
      })
    );
    expect(mockEqId).toHaveBeenCalledWith('id', 'existing-notif-uuid');
  });

  it('deve processar marcacao em lote para multiplos alertas de tipos distintos', async () => {
    // Setup
    const userId = 'd11433e1-06c5-4002-be7e-0e2c44bc5782';
    const ids = [
      'escala-sol-c112f72b-5bde-4559-95b2-2a484ce10289-inbox',
      'mention-d11433e1-06c5-4002-be7e-0e2c44bc5782'
    ];

    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const mockUpdate = vi.fn().mockReturnValue({
      in: vi.fn().mockResolvedValue({ data: null, error: null })
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return {
          ...createQueryMock([]),
          update: mockUpdate,
          insert: mockInsert
        };
      }
      return createQueryMock([]);
    });

    // Action
    await InboxService.markAllAlertsAsRead(userId, ids);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith({ lida: true });
    expect(mockInsert).toHaveBeenCalled();
  });

  // ==========================================
  // FLUXO 2: ARQUIVAMENTO E DESARQUIVAMENTO
  // ==========================================

  it('deve arquivar lembrete manual persistindo na tabela lembretes', async () => {
    // Setup
    const reminderUUID = '88888888-4444-4444-4444-121212121212';
    const mockUpdate = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockReturnThis();
    const mockSelect = vi.fn().mockResolvedValue({ data: [{ id: reminderUUID }], error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'lembretes') {
        return {
          update: mockUpdate,
          eq: mockEq,
          select: mockSelect
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.archiveAlert({ id: `manual-${reminderUUID}`, type: 'manual' }, true);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith({ arquivado: true });
    expect(mockEq).toHaveBeenCalledWith('id', reminderUUID);
    expect(result).toBe(true);
  });

  it('deve arquivar notificacao de mencao persistindo na tabela notificacoes', async () => {
    // Setup
    const notifUUID = '77777777-3333-3333-3333-111111111111';
    const mockUpdate = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockReturnThis();
    const mockSelect = vi.fn().mockResolvedValue({ data: [{ id: notifUUID }], error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return {
          update: mockUpdate,
          eq: mockEq,
          select: mockSelect
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.archiveAlert({ id: `mention-${notifUUID}`, type: 'mention' }, true);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith({ arquivada: true });
    expect(mockEq).toHaveBeenCalledWith('id', notifUUID);
    expect(result).toBe(true);
  });

  it('deve arquivar mensagem direta sintetica inserindo registro em notificacoes com user_id', async () => {
    // Setup
    const userId = 'user-guto-uuid-1234';
    const msgUUID = '66666666-2222-2222-2222-000000000000';
    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = mockMaybeSingle;
    queryMock.insert = mockInsert;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.archiveAlert({ id: `dm-direct-${msgUUID}` }, true, userId);

    // Assert
    expect(mockInsert).toHaveBeenCalledWith({
      user_id: userId,
      item_id: msgUUID,
      parent_id: msgUUID,
      tipo_item: 'mensagem',
      lida: false,
      arquivada: true
    });
    expect(result).toBe(true);
  });

  it('deve arquivar alerta de sistema (passaporte ou reembolso) criando registro em notificacoes com user_id', async () => {
    // Setup
    const userId = 'user-guto-uuid-1234';
    const passUUID = '99999999-5555-5555-5555-000000000000';
    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = mockMaybeSingle;
    queryMock.insert = mockInsert;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.archiveAlert({ id: `passport-${passUUID}` }, true, userId);

    // Assert
    expect(mockInsert).toHaveBeenCalledWith({
      user_id: userId,
      item_id: passUUID,
      parent_id: passUUID,
      tipo_item: 'mensagem',
      lida: false,
      arquivada: true
    });
    expect(result).toBe(true);
  });

  it('deve lancar erro imediatamente (Fail-Fast) se o Supabase falhar no arquivamento', async () => {
    // Setup
    const userId = 'user-guto-uuid-1234';
    const msgUUID = '66666666-2222-2222-2222-000000000000';
    const dbError = new Error('Database connection failed');
    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: dbError });
    const mockMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });

    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = mockMaybeSingle;
    queryMock.insert = mockInsert;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action & Assert
    await expect(
      InboxService.archiveAlert({ id: `dm-direct-${msgUUID}` }, true, userId)
    ).rejects.toThrow('Database connection failed');
  });

  it('deve mapear corretamente variantes de IDs de alertas arquivados a partir de notificacoes', async () => {
    // Setup
    const userId = 'user-uuid-1234';
    const targetItemId = 'c112f72b-5bde-4559-95b2-2a484ce10289';

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return createQueryMock([
          { id: 'notif-uuid-888', item_id: targetItemId, parent_id: targetItemId }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const archivedIds = await InboxService.getArchivedAlerts(userId);

    // Assert
    expect(archivedIds).toContain('mention-notif-uuid-888');
    expect(archivedIds).toContain(`dm-direct-${targetItemId}`);
    expect(archivedIds).toContain(`passport-${targetItemId}`);
    expect(archivedIds).toContain(`refund-${targetItemId}`);
    expect(archivedIds).toContain(`pre-embarque-${targetItemId}`);
    expect(archivedIds).toContain(`pos-viagem-nps-${targetItemId}`);
    expect(archivedIds).toContain(`escala-sol-${targetItemId}-inbox`);
    expect(archivedIds).toContain(`sent-${targetItemId}`);
  });

  it('deve arquivar pessoalmente mensagem direta recebida quando o destinatario clica em excluir', async () => {
    // Setup
    const recipientUserId = 'user-destinatario-id';
    const senderUserId = 'user-remetente-id';
    const msgUUID = '11112222-3333-4444-5555-666677778888';

    const mockDelete = vi.fn().mockResolvedValue({ error: null });
    const archiveSpy = vi.spyOn(InboxService, 'archiveAlert').mockResolvedValue(true);

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return { delete: mockDelete };
      }
      return createQueryMock([]);
    });

    const clickedItem: any = {
      id: `dm-direct-${msgUUID}`,
      type: 'direct_message',
      targetId: msgUUID,
      senderId: senderUserId
    };

    // Action
    const result = await InboxService.deleteAlert(clickedItem, recipientUserId);

    // Assert
    expect(mockDelete).not.toHaveBeenCalled();
    expect(archiveSpy).toHaveBeenCalledWith(clickedItem, true, recipientUserId);
    expect(result).toBe(true);

    archiveSpy.mockRestore();
  });

  it('deve arquivar alerta de solicitacao de escala sem apagar o registro da tabela escala_solicitacoes', async () => {
    // Setup
    const userId = 'user-consultor-123';
    const solUUID = '77777777-8888-9999-aaaa-bbbbccccdddd';

    const mockDelete = vi.fn().mockResolvedValue({ error: null });
    const archiveSpy = vi.spyOn(InboxService, 'archiveAlert').mockResolvedValue(true);

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return { delete: mockDelete };
      }
      return createQueryMock([]);
    });

    const escalaItem: any = {
      id: `escala-sol-${solUUID}-inbox`,
      type: 'escala_solicitacao',
      targetId: solUUID,
    };

    // Action
    const result = await InboxService.deleteAlert(escalaItem, userId);

    // Assert
    expect(mockDelete).not.toHaveBeenCalled();
    expect(archiveSpy).toHaveBeenCalledWith(escalaItem, true, userId);
    expect(result).toBe(true);

    archiveSpy.mockRestore();
  });

  // ==========================================
  // FLUXO 3: COMPILAÇÃO E CARGA DE ALERTAS
  // ==========================================

  it('deve retornar lista vazia se usuario nao for fornecido em loadAndBuildAlerts', async () => {
    // Setup
    const user = null;
    const perfil = null;

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, 15);

    // Assert
    expect(alerts).toEqual([]);
  });

  it('deve compilar alertas de SLA de passaporte (expirado e proximo ao vencimento)', async () => {
    // Setup
    const user = { id: 'admin-user-id' };
    const perfil = { id: 'admin-user-id', role: 'admin', nome: 'Administrador' } as any;

    const dataOntem = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const dataEm30Dias = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'clientes') {
        return createQueryMock([
          {
            id: 'cli-expired-1',
            nome: 'Passageiro Vencido',
            passaporte_validade: dataOntem,
            consultor_responsavel_id: 'admin-user-id'
          },
          {
            id: 'cli-warning-2',
            nome: 'Passageiro Alerta',
            passaporte_validade: dataEm30Dias,
            consultor_responsavel_id: 'admin-user-id'
          }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, 15);
    const passAlerts = alerts.filter(a => a.type === 'passport');

    // Assert
    expect(passAlerts.length).toBe(2);
    expect(passAlerts[0].subject).toContain('expirado');
    expect(passAlerts[1].subject).toContain('perto de vencer');
  });

  it('deve compilar alertas de SLA de reembolso respeitando o prazo configurado', async () => {
    // Setup
    const user = { id: 'consultor-user-id' };
    const perfil = { id: 'consultor-user-id', role: 'consultor', nome: 'Consultor Teste' } as any;
    const prazoDias = 10;
    const dataCriacaoAtrasado = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString();

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'reembolsos') {
        return createQueryMock([
          {
            id: 'rem-uuid-1',
            created_at: dataCriacaoAtrasado,
            status: 'solicitado',
            valor_solicitado: 1500,
            consultor_solicitante_id: 'consultor-user-id',
            viagem: {
              consultor_id: 'consultor-user-id',
              destino: 'Paris',
              cliente: { nome: 'Maria Silva' }
            }
          }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, prazoDias);
    const refundAlert = alerts.find(a => a.type === 'refund');

    // Assert
    expect(refundAlert).toBeDefined();
    expect(refundAlert?.title).toContain('CRÍTICO - Reembolso VENCIDO!');
    expect(refundAlert?.targetId).toBe('rem-uuid-1');
  });

  it('deve compilar solicitacoes de escala pendentes para aprovacao do administrador', async () => {
    // Setup
    const user = { id: 'admin-id' };
    const perfil = { id: 'admin-id', role: 'admin', nome: 'Admin Chefe' } as any;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock([
          {
            id: 'sol-escala-uuid-1',
            tipo: 'folga',
            status: 'pendente_admin',
            solicitante_id: 'consultor-carlos-id',
            solicitante_nome: 'Carlos',
            motivo: 'Compromisso pessoal',
            data_origem: '2026-09-20',
            created_at: new Date().toISOString()
          }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, 15);
    const escalaAlert = alerts.find(a => a.id === 'escala-sol-sol-escala-uuid-1-inbox');

    // Assert
    expect(escalaAlert).toBeDefined();
    expect(escalaAlert?.type).toBe('escala_solicitacao');
    expect(escalaAlert?.title).toContain('Aprovação de Escala: Folga');
    expect(escalaAlert?.isDecision).toBe(false);
  });

  it('deve compilar notificacoes de atendimento presencial de balcao (co-piloto)', async () => {
    // Setup
    const user = { id: 'consultor-titular-id' };
    const perfil = { id: 'consultor-titular-id', role: 'consultor', nome: 'Thiago Costa' } as any;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'escala_solicitacoes') {
        return createQueryMock([
          {
            id: 'sol-balcao-uuid-2',
            tipo: 'atendimento_balcao',
            status: 'aprovado',
            solicitante_id: 'outro-consultor-id',
            solicitante_nome: 'Marina',
            destinatario_id: 'consultor-titular-id',
            destinatario_nome: 'Thiago Costa',
            motivo: 'Atendimento presencial ao cliente Marcelo',
            data_origem: '2026-09-09',
            created_at: new Date().toISOString()
          }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, 15);
    const balcaoAlert = alerts.find(a => a.type === 'atendimento_balcao');

    // Assert
    expect(balcaoAlert).toBeDefined();
    expect(balcaoAlert?.title).toContain('Atendimento no Balcão (Co-Piloto)');
    expect(balcaoAlert?.sender).toBe('Marina');
    expect(balcaoAlert?.isSent).toBe(false);
  });

  // ==========================================
  // FLUXO 4: REGRAS DE FILTRAGEM (filterAlerts)
  // ==========================================

  it('deve filtrar apenas itens ativos na pasta ativos excluindo arquivados e enviados', () => {
    // Setup
    const mockList: any[] = [
      { id: '1', arquivado: false, isSent: false, isDecision: false, createdAt: '2026-09-09T10:00:00Z' },
      { id: '2', arquivado: true, isSent: false, isDecision: false, createdAt: '2026-09-09T11:00:00Z' },
      { id: '3', arquivado: false, isSent: true, isDecision: false, createdAt: '2026-09-09T12:00:00Z' },
      { id: '4', arquivado: false, isSent: false, isDecision: true, createdAt: '2026-09-09T13:00:00Z' }
    ];

    // Action
    const result = InboxService.filterAlerts(mockList, { activeTab: 'ativos' });

    // Assert
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('1');
  });

  it('deve filtrar apenas alertas nao lidos quando onlyUnreadFilter for verdadeiro', () => {
    // Setup
    const mockList: any[] = [
      { id: 'item-lido', arquivado: false, isSent: false, isDecision: false, createdAt: '2026-09-09T10:00:00Z' },
      { id: 'item-pendente', arquivado: false, isSent: false, isDecision: false, createdAt: '2026-09-09T11:00:00Z' }
    ];
    const readList = ['item-lido'];

    // Action
    const result = InboxService.filterAlerts(mockList, {
      activeTab: 'ativos',
      onlyUnreadFilter: true,
      readList
    });

    // Assert
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('item-pendente');
  });

  it('deve filtrar alertas por termo de busca textual (assunto, remetente ou corpo)', () => {
    // Setup
    const mockList: any[] = [
      { id: '1', title: 'Voo cancelado', subject: 'Passageiro João', sender: 'Latam', body: 'Detalhes voo', createdAt: '2026-09-09T10:00:00Z' },
      { id: '2', title: 'Hotel reservado', subject: 'Passageiro Maria', sender: 'Booking', body: 'Reserva confirmada', createdAt: '2026-09-09T11:00:00Z' }
    ];

    // Action
    const resultPorPassageiro = InboxService.filterAlerts(mockList, { activeTab: 'todos', searchQuery: 'joão' });
    const resultPorFornecedor = InboxService.filterAlerts(mockList, { activeTab: 'todos', searchQuery: 'booking' });

    // Assert
    expect(resultPorPassageiro.length).toBe(1);
    expect(resultPorPassageiro[0].id).toBe('1');
    expect(resultPorFornecedor.length).toBe(1);
    expect(resultPorFornecedor[0].id).toBe('2');
  });

  it('deve filtrar alertas por categoria especifica (passaportes ou reembolsos)', () => {
    // Setup
    const mockList: any[] = [
      { id: 'p1', type: 'passport', createdAt: '2026-09-09T10:00:00Z' },
      { id: 'r1', type: 'refund', createdAt: '2026-09-09T11:00:00Z' },
      { id: 'm1', type: 'manual', createdAt: '2026-09-09T12:00:00Z' }
    ];

    // Action
    const passaportes = InboxService.filterAlerts(mockList, { activeTab: 'todos', categoryFilter: 'passaporte' });
    const reembolsos = InboxService.filterAlerts(mockList, { activeTab: 'todos', categoryFilter: 'refund' });

    // Assert
    expect(passaportes.length).toBe(1);
    expect(passaportes[0].id).toBe('p1');
    expect(reembolsos.length).toBe(1);
    expect(reembolsos[0].id).toBe('r1');
  });

  it('deve arquivar e desarquivar lembrete manual persistindo na tabela lembretes', async () => {
    // Setup
    const mockUpdate = vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn().mockResolvedValue({ data: [{ id: 'lembrete-123', arquivado: true }], error: null })
      }))
    }));

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'lembretes') {
        return { update: mockUpdate };
      }
      return createQueryMock([]);
    });

    // Action
    const arquivado = await InboxService.archiveAlert({ id: 'manual-lembrete-123' }, true);

    // Assert
    expect(arquivado).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith({ arquivado: true });
  });

  it('deve arquivar notificacao de mencao persistindo na tabela notificacoes', async () => {
    // Setup
    const mockUpdate = vi.fn(() => ({
      eq: vi.fn(() => ({
        select: vi.fn().mockResolvedValue({ data: [{ id: 'notif-456', arquivada: true }], error: null })
      }))
    }));

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return { update: mockUpdate };
      }
      return createQueryMock([]);
    });

    // Action
    const arquivado = await InboxService.archiveAlert({ id: 'mention-notif-456', type: 'mention' }, true);

    // Assert
    expect(arquivado).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith({ arquivada: true });
  });

  it('deve marcar multiplos alertas como lidos em massa chamando o banco', async () => {
    // Setup
    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const mockUpdate = vi.fn().mockReturnValue({
      in: vi.fn().mockResolvedValue({ data: null, error: null })
    });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return {
          ...createQueryMock([]),
          update: mockUpdate,
          insert: mockInsert
        };
      }
      return createQueryMock([]);
    });

    // Action
    await InboxService.markAllAlertsAsRead('user-1', ['mention-11111111-1111-1111-1111-111111111111', 'alert-22222222-2222-2222-2222-222222222222']);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith({ lida: true });
    expect(mockInsert).toHaveBeenCalled();
  });

  it('deve carregar mensagens de uma conversa por thread_id ordenadas cronologicamente', async () => {
    // Setup
    const mockMensagens = [
      { id: 'm1', thread_id: 'th-1', conteudo: 'Olá', created_at: '2026-09-09T10:00:00Z' },
      { id: 'm2', thread_id: 'th-1', conteudo: 'Tudo bem?', created_at: '2026-09-09T10:01:00Z' },
    ];

    const mockOrder = vi.fn().mockResolvedValue({ data: mockMensagens, error: null });
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return { select: mockSelect };
      }
      return createQueryMock([]);
    });

    // Action
    const mensagens = await InboxService.getThreadMessages('th-1');

    // Assert
    expect(mensagens).toHaveLength(2);
    expect(mockEq).toHaveBeenCalledWith('thread_id', 'th-1');
    expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: true });
  });

  it('deve desarquivar alerta atualizando arquivada para false no registro existente em notificacoes', async () => {
    // Setup
    const userId = 'user-guto-uuid-1234';
    const msgUUID = '66666666-2222-2222-2222-000000000000';

    const queryMock = createQueryMock(null);
    queryMock.maybeSingle = vi.fn().mockResolvedValue({ data: { id: 'notif-existente-123' }, error: null });
    const mockUpdate = vi.fn().mockReturnValue(queryMock);
    queryMock.update = mockUpdate;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return queryMock;
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.archiveAlert({ id: `dm-direct-${msgUUID}` }, false, userId);

    // Assert
    expect(mockUpdate).toHaveBeenCalledWith({ arquivada: false });
    expect(result).toBe(true);
  });

  it('deve excluir mensagem direta fisicamente quando o usuario atual e o remetente', async () => {
    // Setup
    const senderUserId = 'user-remetente-123';
    const msgUUID = '55554444-3333-2222-1111-000000000000';
    const mockDelete = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockResolvedValue({ error: null });

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          delete: mockDelete,
          eq: mockEq
        };
      }
      return createQueryMock([]);
    });

    const clickedItem: any = {
      id: `dm-direct-${msgUUID}`,
      type: 'direct_message',
      targetId: msgUUID,
      senderId: senderUserId
    };

    // Action
    const result = await InboxService.deleteAlert(clickedItem, senderUserId);

    // Assert
    expect(mockDelete).toHaveBeenCalled();
    expect(mockEq).toHaveBeenCalledWith('id', msgUUID);
    expect(result).toBe(true);
  });

  it('deve manter isolamento multiusuario garantindo que arquivamento do usuario A nao afete o usuario B', async () => {
    // Setup
    const userA = 'user-consultor-a';
    const userB = 'user-consultor-b';
    const sharedAlertItemId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'notificacoes') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn((col: string, val: string) => {
            if (col === 'user_id' && val === userA) {
              return {
                eq: vi.fn(() => Promise.resolve({
                  data: [{ id: 'notif-a', item_id: sharedAlertItemId, parent_id: sharedAlertItemId }],
                  error: null
                }))
              };
            }
            return {
              eq: vi.fn(() => Promise.resolve({ data: [], error: null }))
            };
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const archivedForA = await InboxService.getArchivedAlerts(userA);
    const archivedForB = await InboxService.getArchivedAlerts(userB);

    // Assert
    expect(archivedForA).toContain(`passport-${sharedAlertItemId}`);
    expect(archivedForB).not.toContain(`passport-${sharedAlertItemId}`);
  });

  it('deve marcar propriedade arquivado como true em loadAndBuildAlerts para alertas presentes em getArchivedAlerts', async () => {
    // Setup
    const user = { id: 'consultor-guto-id' };
    const perfil = { id: 'consultor-guto-id', role: 'consultor', nome: 'Guto' } as any;
    const passportItemId = 'pass-cli-1234';

    const getArchivedSpy = vi.spyOn(InboxService, 'getArchivedAlerts').mockResolvedValue([`passport-${passportItemId}`]);

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'clientes') {
        return createQueryMock([
          {
            id: passportItemId,
            nome: 'Cliente Arquivado Teste',
            passaporte_validade: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            consultor_responsavel_id: 'consultor-guto-id'
          }
        ]);
      }
      return createQueryMock([]);
    });

    // Action
    const alerts = await InboxService.loadAndBuildAlerts(user, perfil, 15);
    const passAlert = alerts.find(a => a.id === `passport-${passportItemId}`);

    // Assert
    expect(passAlert).toBeDefined();
    expect(passAlert?.arquivado).toBe(true);

    getArchivedSpy.mockRestore();
  });

  // ==========================================
  // FLUXO 6: ENVIO DE MENSAGENS DIRETAS & RESILIÊNCIA FK/SCHEMA DRIFT
  // ==========================================

  it('deve enviar mensagem direta vinculando destinatarios, notificacoes e disparando push', async () => {
    // Setup
    const remetenteId = 'consultor-origem-1';
    const recipientId = 'consultor-destino-2';
    const msgId = 'msg-uuid-101';

    let insertedMsgPayload: any = null;
    let insertedDestPayload: any = null;
    let insertedNotifPayload: any = null;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          insert: vi.fn((payload: any) => {
            insertedMsgPayload = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: msgId, ...payload },
                  error: null
                })
              })
            };
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null })
          })
        };
      }
      if (table === 'mensagem_destinatarios') {
        return {
          insert: vi.fn((payload: any) => {
            insertedDestPayload = payload;
            return Promise.resolve({ data: null, error: null });
          })
        };
      }
      if (table === 'notificacoes') {
        return {
          insert: vi.fn((payload: any) => {
            insertedNotifPayload = payload;
            return {
              select: vi.fn().mockResolvedValue({
                data: payload.map((p: any, idx: number) => ({ id: `notif-${idx}`, ...p })),
                error: null
              })
            };
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.sendDirectMessage({
      remetenteId,
      senderNome: 'Consultor Origem',
      recipients: [recipientId],
      assunto: 'Assunto Teste',
      conteudo: 'Mensagem de teste unitário'
    });

    // Assert
    expect(result).toBeDefined();
    expect(result.id).toBe(msgId);
    expect(insertedMsgPayload.remetente_id).toBe(remetenteId);
    expect(insertedDestPayload).toEqual([{ mensagem_id: msgId, destinatario_id: recipientId }]);
    expect(insertedNotifPayload).toHaveLength(1);
    expect(insertedNotifPayload[0].user_id).toBe(recipientId);
    expect(PushSenderService.sendToUser).toHaveBeenCalledWith(recipientId, expect.objectContaining({
      title: '💬 Nova Mensagem: Assunto Teste'
    }));
  });

  it('deve validar preventivamente se o replyToMessageId existe na tabela mensagens_diretas e anular parent_id se inexistente (evitando erro 23503)', async () => {
    // Setup
    const remetenteId = 'consultor-origem-1';
    const recipientId = 'consultor-destino-2';
    const invalidAlertId = 'solicitacao-escala-uuid-nao-mensagem';

    let insertedMsgPayload: any = null;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
            })
          }),
          insert: vi.fn((payload: any) => {
            insertedMsgPayload = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'msg-nova-999', ...payload },
                  error: null
                })
              })
            };
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null })
          })
        };
      }
      if (table === 'mensagem_destinatarios' || table === 'notificacoes') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [], error: null })
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.sendDirectMessage({
      remetenteId,
      recipients: [recipientId],
      assunto: 'Re: Solicitação de Escala',
      conteudo: 'Respondendo alerta geral',
      replyToMessageId: invalidAlertId
    });

    // Assert
    expect(result).toBeDefined();
    expect(insertedMsgPayload.parent_id).toBeNull();
  });

  it('deve executar fallback resiliente quando a insercao falhar com erro 23503 (violação de FK no parent_id)', async () => {
    // Setup
    const remetenteId = 'consultor-origem-1';
    const recipientId = 'consultor-destino-2';
    let insertAttempts = 0;
    let finalPayload: any = null;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'parent-fantasma' }, error: null })
            })
          }),
          insert: vi.fn((payload: any) => {
            insertAttempts++;
            finalPayload = payload;
            if (insertAttempts === 1) {
              return {
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: null,
                    error: {
                      code: '23503',
                      message: 'insert or update on table "mensagens_diretas" violates foreign key constraint "mensagens_diretas_parent_id_fkey"'
                    }
                  })
                })
              };
            }
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'msg-recuperada-123', ...payload },
                  error: null
                })
              })
            };
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null })
          })
        };
      }
      if (table === 'mensagem_destinatarios' || table === 'notificacoes') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [], error: null })
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.sendDirectMessage({
      remetenteId,
      recipients: [recipientId],
      assunto: 'Re: Teste FK Resiliente',
      conteudo: 'Testando recuperação automática de erro 23503',
      replyToMessageId: 'parent-fantasma'
    });

    // Assert
    expect(insertAttempts).toBe(2);
    expect(finalPayload.parent_id).toBeNull();
    expect(result.id).toBe('msg-recuperada-123');
  });

  it('deve inserir notificacoes diretamente com as colunas oficiais sem gerar erro 42703', async () => {
    // Setup
    const remetenteId = 'consultor-origem-1';
    const recipientId = 'consultor-destino-2';
    let notifPayloadRecebido: any = null;
    let notifInsertAttempts = 0;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          insert: vi.fn((payload: any) => ({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: 'msg-schema-test', ...payload }, error: null })
            })
          })),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null })
          })
        };
      }
      if (table === 'mensagem_destinatarios') {
        return {
          insert: vi.fn().mockResolvedValue({ data: null, error: null })
        };
      }
      if (table === 'notificacoes') {
        return {
          insert: vi.fn((payload: any) => {
            notifInsertAttempts++;
            notifPayloadRecebido = payload;
            return {
              select: vi.fn().mockResolvedValue({
                data: [{ id: 'notif-1', user_id: recipientId }],
                error: null
              })
            };
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.sendDirectMessage({
      remetenteId,
      recipients: [recipientId],
      assunto: 'Teste Notificacoes Schema Real',
      conteudo: 'Verificando insercao direta com colunas oficiais'
    });

    // Assert
    expect(notifInsertAttempts).toBe(1);
    expect(notifPayloadRecebido[0].mensagem_id).toBeUndefined();
    expect(notifPayloadRecebido[0].tipo_item).toBe('mensagem');
    expect(result).toBeDefined();
    expect(result.id).toBe('msg-schema-test');
  });

  it('deve formatar rótulo identificável de referência para viagem e orçamento', () => {
    // Setup
    const viagem = { codigo_ref: 'VIA-0118', destino: 'Orlando', cliente: { nome: 'João Silva' } };
    const orcamento = { destino: 'Paris', nome_cliente: 'Maria Souza' };

    // Action
    const labelViagem = InboxService.formatarReferenciaItem('viagem', viagem);
    const labelOrc = InboxService.formatarReferenciaItem('orcamento', orcamento);

    // Assert
    expect(labelViagem).toBe('#VIA-0118 — Orlando (João Silva)');
    expect(labelOrc).toBe('Paris (Maria Souza)');
  });

  it('deve gravar referencia_tipo, referencia_id e referencia_label e herdar referência da mensagem pai na thread', async () => {
    // Setup
    let insertedMsgPayload: any = null;

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === 'mensagens_diretas') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'msg-pai-1',
                  thread_id: 'thread-1',
                  referencia_tipo: 'viagem',
                  referencia_id: 'viagem-uuid-10',
                  referencia_label: '#VIA-0118 — Orlando (João Silva)'
                },
                error: null
              })
            })
          }),
          insert: vi.fn((payload: any) => {
            insertedMsgPayload = payload;
            return {
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'msg-filha-2', ...payload }, error: null })
              })
            };
          }),
          update: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ data: null, error: null })
          })
        };
      }
      if (table === 'mensagem_destinatarios' || table === 'notificacoes') {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [], error: null })
          })
        };
      }
      return createQueryMock([]);
    });

    // Action
    const result = await InboxService.sendDirectMessage({
      remetenteId: 'consultor-1',
      recipients: ['consultor-2'],
      assunto: 'Re: 💬 Menção em Viagem • #VIA-0118 — Orlando (João Silva)',
      conteudo: 'Ajustado como MKP!',
      replyToMessageId: 'msg-pai-1'
    });

    // Assert
    expect(result.id).toBe('msg-filha-2');
    expect(insertedMsgPayload.referencia_tipo).toBe('viagem');
    expect(insertedMsgPayload.referencia_id).toBe('viagem-uuid-10');
    expect(insertedMsgPayload.referencia_label).toBe('#VIA-0118 — Orlando (João Silva)');
  });
});
