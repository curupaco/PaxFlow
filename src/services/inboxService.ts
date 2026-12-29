import { supabase } from './supabase';
import { PerfilConsultor, AlertItem } from '../types';
import { BADGE_DEFINITIONS } from './gamification';
import { EscalaService, isSameConsultantName } from './escalaService';
import { formatTipoSolicitacaoEscala, formatStatusEscala, formatReembolsoStatus, formatarDataBR, formatarPeriodoDataBR } from '../utils/messageFormatter';
import { PushSenderService } from './pushSenderService';
import { podeAcessarFinanceiro } from '../utils/permissaoFinanceiro';
import { ContatosEmbarqueService } from './contatosEmbarqueService';

export class InboxService {
  /**
   * Formata uma etiqueta curta e identificável para Viagem ou Orçamento (ex: "#1042 — Orlando (João Silva)")
   */
  public static formatarReferenciaItem(tipo: 'viagem' | 'orcamento', registro: any): string {
    if (!registro) return '';
    const codigo = registro.codigo_ref || registro.codigoRef || '';
    const destino = (registro.destino || '').trim();
    const cliente = (
      registro.cliente?.nome ||
      registro.nome_cliente ||
      registro.nomeCliente ||
      ''
    ).trim();

    const partes: string[] = [];
    if (codigo) partes.push(`#${codigo}`);
    if (destino) partes.push(destino);
    let base = partes.join(' — ');
    if (!base) base = tipo === 'orcamento' ? 'Orçamento' : 'Viagem';
    return cliente ? `${base} (${cliente})` : base;
  }

  /**
   * Helper to check passport validity and return status & remaining days
   */
  private static checkPassaporteSLA(validadeStr: string): { status: 'ok' | 'warning' | 'expired'; days: number } {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const validade = validadeStr.includes('T') ? new Date(validadeStr) : new Date(`${validadeStr}T12:00:00`);
    validade.setHours(0, 0, 0, 0);

    const diferencaTempo = validade.getTime() - hoje.getTime();
    const diasParaVencer = Math.ceil(diferencaTempo / (1000 * 60 * 60 * 24));

    if (diasParaVencer < 0) {
      return { status: 'expired', days: diasParaVencer };
    } else if (diasParaVencer <= 180) {
      return { status: 'warning', days: diasParaVencer };
    }
    return { status: 'ok', days: diasParaVencer };
  }

  /**
   * Arquiva ou restaura um alerta persistindo diretamente no Supabase
   */
  /**
   * Arquiva ou restaura um alerta persistindo diretamente no Supabase
   */
  static async archiveAlert(
    item: { id: string; type?: string; consultorId?: string },
    shouldArchive: boolean,
    userId?: string
  ): Promise<boolean> {
    const alertId = item.id;
    try {
      // 1. Resolver userId com fallback seguro para a sessão autenticada
      let resolvedUserId = userId || item.consultorId;
      if (!resolvedUserId) {
        try {
          const { data: authData } = await supabase.auth.getUser();
          resolvedUserId = authData?.user?.id;
        } catch (_) {}
      }

      // 2. Lembretes manuais
      if (item.type === 'manual' || alertId.startsWith('manual-')) {
        const tableId = alertId.replace('manual-', '');
        const { data, error } = await supabase
          .from('lembretes')
          .update({ arquivado: shouldArchive })
          .eq('id', tableId)
          .select();

        if (error) {
          console.error('[Supabase] Erro ao atualizar arquivamento de lembrete:', error);
          throw error;
        }
        if (!data || data.length === 0) {
          throw new Error(`Lembrete não encontrado no Supabase para arquivamento: ${tableId}`);
        }
        return true;
      }

      // 3. Notificação existente por ID na tabela 'notificacoes' (ex: mention-<id>)
      if (alertId.startsWith('mention-') && !alertId.startsWith('mention-dm-direct-')) {
        const notifId = alertId.replace('mention-', '');
        if (notifId) {
          const { data, error } = await supabase
            .from('notificacoes')
            .update({ arquivada: shouldArchive })
            .eq('id', notifId)
            .select();

          if (error) {
            console.error('[Supabase] Erro ao atualizar arquivamento de notificação por ID:', error);
            throw error;
          }
          if (!data || data.length === 0) {
            throw new Error(`Notificação não encontrada no Supabase para arquivamento: ${notifId}`);
          }
          return true;
        }
      }

      // 4. Para todos os outros tipos ou alertas derivados/sintéticos:
      // Persistir em 'notificacoes' vinculado ao (user_id, item_id)
      const targetUUID = this.extractUUIDFromAlertId(alertId);
      if (!resolvedUserId) {
        throw new Error(`Usuário não autenticado ou não identificado para arquivar alerta: ${alertId}`);
      }
      if (!targetUUID) {
        throw new Error(`Não foi possível extrair o identificador único para arquivar alerta: ${alertId}`);
      }

      const { data: existing, error: selectErr } = await supabase
        .from('notificacoes')
        .select('id')
        .eq('user_id', resolvedUserId)
        .eq('item_id', targetUUID)
        .maybeSingle();

      if (selectErr) {
        console.error('[Supabase] Erro ao verificar notificação para arquivamento:', selectErr);
        throw selectErr;
      }

      if (existing?.id) {
        const { error: updateErr } = await supabase
          .from('notificacoes')
          .update({ arquivada: shouldArchive })
          .eq('id', existing.id);

        if (updateErr) {
          console.error('[Supabase] Erro ao atualizar status de arquivada:', updateErr);
          throw updateErr;
        }
      } else {
        const { error: insertErr } = await supabase
          .from('notificacoes')
          .insert({
            user_id: resolvedUserId,
            tipo_item: 'mensagem',
            item_id: targetUUID,
            parent_id: targetUUID,
            lida: false,
            arquivada: shouldArchive
          });

        if (insertErr) {
          console.error('[Supabase] Erro ao inserir registro de arquivamento:', insertErr);
          throw insertErr;
        }
      }
      return true;
    } catch (err) {
      console.error('[Supabase] Falha ao persistir status de arquivado no banco:', err);
      throw err;
    } finally {
      InboxService.notifyInboxUpdated();
    }
  }

  /**
   * Exclui ou desvincula um alerta de forma segura e centralizada
   */
  static async deleteAlert(
    item: AlertItem,
    userId?: string
  ): Promise<boolean> {
    try {
      let resolvedUserId: string | undefined = userId || item.consultorId;
      if (!resolvedUserId) {
        try {
          const { data: authData } = await supabase.auth.getUser();
          resolvedUserId = authData?.user?.id;
        } catch (_) {}
      }

      if (item.type === 'direct_message') {
        const isSender = Boolean(item.senderId && resolvedUserId && item.senderId === resolvedUserId);
        if (isSender) {
          if (item.threadId) {
            const { error } = await supabase
              .from('mensagens_diretas')
              .delete()
              .eq('thread_id', item.threadId);
            if (error) throw error;
          } else if (item.targetId) {
            const { error } = await supabase
              .from('mensagens_diretas')
              .delete()
              .eq('id', item.targetId);
            if (error) throw error;
          }
        } else {
          // Destinatário excluindo: arquiva pessoalmente na tabela notificacoes
          await this.archiveAlert(item, true, resolvedUserId);
        }
      } else if (item.type === 'manual') {
        const tableId = item.id.replace('manual-', '');
        const { error } = await supabase
          .from('lembretes')
          .delete()
          .eq('id', tableId);
        if (error) throw error;
      } else if (item.type === 'escala_solicitacao' || item.type === 'atendimento_balcao') {
        // Alertas de solicitações de escala e balcão: arquiva no Inbox preservando o registro original de escala
        await this.archiveAlert(item, true, resolvedUserId);
      } else if (item.id.startsWith('mention-') || item.type === 'campaign_notification' || item.type === 'mention') {
        const tableId = item.id.replace('mention-', '').replace('sent-', '');
        const { error } = await supabase
          .from('notificacoes')
          .delete()
          .eq('id', tableId);
        if (error) throw error;
      } else {
        await this.archiveAlert(item, true, resolvedUserId);
      }

      return true;
    } catch (err) {
      console.error('[Supabase] Erro ao excluir alerta:', err);
      throw err;
    } finally {
      InboxService.notifyInboxUpdated();
    }
  }

  private static notifyInboxUpdated(): void {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('paxflow-inbox-updated'));
    }
  }

  private static extractUUIDFromAlertId(alertId: string): string | null {
    const match = alertId.match(/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/);
    return match ? match[1] : null;
  }

  /**
   * Consulta os alertas lidos diretamente do Supabase (tabela notificacoes e mensagens_diretas)
   */
  static async getReadAlerts(userId: string): Promise<string[]> {
    if (!userId) return [];
    try {
      const { data: notifRead, error } = await supabase
        .from('notificacoes')
        .select('id, item_id, parent_id')
        .eq('user_id', userId)
        .eq('lida', true);

      if (error) {
        console.warn('Erro ao consultar notificações lidas no Supabase:', error.message);
      }

      const readIds = new Set<string>();

      (notifRead || []).forEach(n => {
        if (n.id) {
          readIds.add(`mention-${n.id}`);
          readIds.add(n.id);
        }
        if (n.item_id) {
          readIds.add(n.item_id);
          readIds.add(`dm-direct-${n.item_id}`);
          readIds.add(`mention-dm-direct-${n.item_id}`);
          readIds.add(`escala-sol-${n.item_id}-inbox`);
          readIds.add(`escala-sol-${n.item_id}-sent`);
          readIds.add(`escala-sol-${n.item_id}-decisao`);
          readIds.add(`passport-${n.item_id}`);
          readIds.add(`refund-${n.item_id}`);
          readIds.add(`manual-${n.item_id}`);
          readIds.add(`pre-embarque-${n.item_id}`);
          readIds.add(`pos-viagem-nps-${n.item_id}`);
          readIds.add(`risk-alerta-${n.item_id}`);
          readIds.add(`financeiro-conta-${n.item_id}`);
          readIds.add(`atendimento-balcao-${n.item_id}`);
        }
        if (n.parent_id) {
          readIds.add(n.parent_id);
          readIds.add(`dm-direct-${n.parent_id}`);
          readIds.add(`mention-dm-direct-${n.parent_id}`);
          readIds.add(`escala-sol-${n.parent_id}-inbox`);
          readIds.add(`escala-sol-${n.parent_id}-sent`);
          readIds.add(`escala-sol-${n.parent_id}-decisao`);
          readIds.add(`atendimento-balcao-${n.parent_id}`);
        }
      });

      return Array.from(readIds);
    } catch (e) {
      console.error('Exceção ao buscar alertas lidos no Supabase:', e);
      return [];
    }
  }

  /**
   * Consulta os alertas arquivados diretamente do Supabase (tabela notificacoes)
   */
  static async getArchivedAlerts(userId: string): Promise<string[]> {
    if (!userId) return [];
    try {
      const { data: notifArchived, error } = await supabase
        .from('notificacoes')
        .select('id, item_id, parent_id')
        .eq('user_id', userId)
        .eq('arquivada', true);

      if (error) {
        console.warn('Erro ao consultar notificações arquivadas no Supabase:', error.message);
      }

      const archivedIds = new Set<string>();

      (notifArchived || []).forEach(n => {
        if (n.id) {
          archivedIds.add(`mention-${n.id}`);
        }
        if (n.item_id) {
          archivedIds.add(`dm-direct-${n.item_id}`);
          archivedIds.add(`mention-dm-direct-${n.item_id}`);
          archivedIds.add(`escala-sol-${n.item_id}-inbox`);
          archivedIds.add(`escala-sol-${n.item_id}-sent`);
          archivedIds.add(`escala-sol-${n.item_id}-decisao`);
          archivedIds.add(`passport-${n.item_id}`);
          archivedIds.add(`refund-${n.item_id}`);
          archivedIds.add(`manual-${n.item_id}`);
          archivedIds.add(`pre-embarque-${n.item_id}`);
          archivedIds.add(`pos-viagem-nps-${n.item_id}`);
          archivedIds.add(`risk-alerta-${n.item_id}`);
          archivedIds.add(`financeiro-conta-${n.item_id}`);
          archivedIds.add(`atendimento-balcao-${n.item_id}`);
          archivedIds.add(`sent-${n.item_id}`);
          archivedIds.add(`sent-mention-${n.item_id}`);
        }
        if (n.parent_id) {
          archivedIds.add(`dm-direct-${n.parent_id}`);
          archivedIds.add(`mention-dm-direct-${n.parent_id}`);
          archivedIds.add(`escala-sol-${n.parent_id}-inbox`);
          archivedIds.add(`escala-sol-${n.parent_id}-sent`);
          archivedIds.add(`escala-sol-${n.parent_id}-decisao`);
          archivedIds.add(`sent-${n.parent_id}`);
          archivedIds.add(`pre-embarque-${n.parent_id}`);
          archivedIds.add(`pos-viagem-nps-${n.parent_id}`);
          archivedIds.add(`risk-alerta-${n.parent_id}`);
        }
      });

      return Array.from(archivedIds);
    } catch (e) {
      console.error('Exceção ao buscar alertas arquivados no Supabase:', e);
      return [];
    }
  }

  /**
   * Determina de forma determinística e resiliente se um alerta foi lido pelo usuário,
   * comparando IDs canônicos, IDs compostos (ex: pré-embarque por trecho),
   * prefixos de tipos e identificadores de destino (targetId).
   */
  static isAlertRead(alert: AlertItem, readList: string[] | Set<string>): boolean {
    if (!alert) return false;
    const readSet = readList instanceof Set ? readList : new Set(readList || []);

    // 1. Verificação direta do ID exato do card
    if (readSet.has(alert.id)) return true;

    // 2. Verificação direta pelo targetId isolado (se houver)
    if (alert.targetId && readSet.has(alert.targetId)) return true;

    // 3. Alertas de Pré-Embarque com ID composto (ex: pre-embarque-${v.id}-${emb.chave})
    if (alert.type === 'pre-embarque' || alert.id.startsWith('pre-embarque-')) {
      if (alert.targetId && readSet.has(`pre-embarque-${alert.targetId}`)) return true;
      const baseUUID = this.extractUUIDFromAlertId(alert.id);
      if (baseUUID && (readSet.has(`pre-embarque-${baseUUID}`) || readSet.has(baseUUID))) return true;
    }

    // 4. Alertas do Módulo Financeiro (ex: financeiro-conta-${conta.id})
    if (alert.type === 'financeiro' || alert.id.startsWith('financeiro-conta-')) {
      if (alert.targetId && (readSet.has(`financeiro-conta-${alert.targetId}`) || readSet.has(alert.targetId))) return true;
      const baseUUID = this.extractUUIDFromAlertId(alert.id);
      if (baseUUID && (readSet.has(`financeiro-conta-${baseUUID}`) || readSet.has(baseUUID))) return true;
    }

    // 5. Alertas de Solicitações de Escala e Balcão (ex: escala-sol-${sol.id}-inbox)
    if (alert.id.startsWith('escala-sol-') || alert.type === 'escala_solicitacao' || alert.type === 'atendimento_balcao') {
      if (alert.targetId) {
        if (readSet.has(`escala-sol-${alert.targetId}-inbox`) ||
            readSet.has(`escala-sol-${alert.targetId}-sent`) ||
            readSet.has(`escala-sol-${alert.targetId}-decisao`) ||
            readSet.has(`atendimento-balcao-${alert.targetId}`) ||
            readSet.has(alert.targetId)) {
          return true;
        }
      }
    }

    // 6. Mensagens Diretas e Menções (ex: dm-direct-${id} vs mention-${not.id} vs mention-dm-direct-${id})
    if (alert.type === 'direct_message' || alert.id.startsWith('dm-direct-') || alert.id.startsWith('mention-')) {
      if (alert.targetId) {
        if (readSet.has(`dm-direct-${alert.targetId}`) ||
            readSet.has(`mention-dm-direct-${alert.targetId}`) ||
            readSet.has(`mention-${alert.targetId}`) ||
            readSet.has(alert.targetId)) {
          return true;
        }
      }
    }

    // 7. Passaporte, Reembolso, Lembrete Manual, NPS e Risco
    if (alert.targetId) {
      if (alert.type === 'passport' && readSet.has(`passport-${alert.targetId}`)) return true;
      if (alert.type === 'refund' && readSet.has(`refund-${alert.targetId}`)) return true;
      if (alert.type === 'manual' && readSet.has(`manual-${alert.targetId}`)) return true;
      if (alert.type === 'pos-viagem-nps' && readSet.has(`pos-viagem-nps-${alert.targetId}`)) return true;
      if (alert.type === 'risk_alerta' && readSet.has(`risk-alerta-${alert.targetId}`)) return true;
    }

    return false;
  }

  /**
   * Marca um alerta como lido diretamente no Supabase
   */
  static async markAlertAsRead(userId: string, alertId: string): Promise<void> {
    if (!userId || !alertId) return;
    try {
      if (alertId.startsWith('mention-') && !alertId.startsWith('mention-dm-direct-')) {
        const notifId = alertId.replace('mention-', '');
        if (this.extractUUIDFromAlertId(notifId)) {
          const { error } = await supabase
            .from('notificacoes')
            .update({ lida: true })
            .eq('id', notifId);
          if (error) throw error;
        }
      } else {
        const targetUUID = this.extractUUIDFromAlertId(alertId);
        if (targetUUID) {
          const { data: existing } = await supabase
            .from('notificacoes')
            .select('id')
            .eq('user_id', userId)
            .eq('item_id', targetUUID)
            .maybeSingle();

          if (existing?.id) {
            await supabase
              .from('notificacoes')
              .update({ lida: true })
              .eq('id', existing.id);
          } else {
            await supabase
              .from('notificacoes')
              .insert({
                user_id: userId,
                tipo_item: 'mensagem',
                item_id: targetUUID,
                parent_id: targetUUID,
                lida: true,
                arquivada: false
              });
          }
        }
      }
      InboxService.notifyInboxUpdated();
    } catch (err) {
      console.error('Erro ao marcar alerta como lido no Supabase:', err);
    }
  }

  /**
   * Marca um alerta como não lido diretamente no Supabase
   */
  static async markAlertAsUnread(userId: string, alertId: string): Promise<void> {
    if (!userId || !alertId) return;
    try {
      if (alertId.startsWith('mention-') && !alertId.startsWith('mention-dm-direct-')) {
        const notifId = alertId.replace('mention-', '');
        if (this.extractUUIDFromAlertId(notifId)) {
          const { error } = await supabase
            .from('notificacoes')
            .update({ lida: false })
            .eq('id', notifId);
          if (error) throw error;
        }
      } else {
        const targetUUID = this.extractUUIDFromAlertId(alertId);
        if (targetUUID) {
          const { data: existing } = await supabase
            .from('notificacoes')
            .select('id')
            .eq('user_id', userId)
            .eq('item_id', targetUUID)
            .maybeSingle();

          if (existing?.id) {
            await supabase
              .from('notificacoes')
              .update({ lida: false })
              .eq('id', existing.id);
          } else {
            await supabase
              .from('notificacoes')
              .insert({
                user_id: userId,
                tipo_item: 'mensagem',
                item_id: targetUUID,
                parent_id: targetUUID,
                lida: false,
                arquivada: false
              });
          }
        }
      }
      InboxService.notifyInboxUpdated();
    } catch (err) {
      console.error('Erro ao marcar alerta como não lido no Supabase:', err);
    }
  }

  /**
   * Marca múltiplos alertas como lidos em massa diretamente no Supabase em lote (Batch)
   */
  static async markAllAlertsAsRead(userId: string, alertIds: string[]): Promise<void> {
    if (!userId || !alertIds || alertIds.length === 0) return;
    try {
      const mentionIds: string[] = [];
      const itemUUIDs: string[] = [];

      for (const alertId of alertIds) {
        if (alertId.startsWith('mention-') && !alertId.startsWith('mention-dm-direct-')) {
          const notifId = alertId.replace('mention-', '');
          if (this.extractUUIDFromAlertId(notifId)) {
            mentionIds.push(notifId);
          }
        } else {
          const targetUUID = this.extractUUIDFromAlertId(alertId);
          if (targetUUID) {
            itemUUIDs.push(targetUUID);
          }
        }
      }

      // 1. Atualizar notificações diretas em lote
      if (mentionIds.length > 0) {
        await supabase
          .from('notificacoes')
          .update({ lida: true })
          .in('id', mentionIds);
      }

      // 2. Processar alertas sintéticos vinculados a item_id em lote
      if (itemUUIDs.length > 0) {
        const uniqueUUIDs = Array.from(new Set(itemUUIDs));
        const { data: existingList } = await supabase
          .from('notificacoes')
          .select('id, item_id')
          .eq('user_id', userId)
          .in('item_id', uniqueUUIDs);

        const existingMap = new Map<string, string>();
        if (existingList) {
          existingList.forEach((row: any) => existingMap.set(row.item_id, row.id));
        }

        const toUpdateIds = Array.from(existingMap.values());
        if (toUpdateIds.length > 0) {
          await supabase
            .from('notificacoes')
            .update({ lida: true })
            .in('id', toUpdateIds);
        }

        const toInsertUUIDs = uniqueUUIDs.filter(uuid => !existingMap.has(uuid));
        if (toInsertUUIDs.length > 0) {
          const insertRows = toInsertUUIDs.map(uuid => ({
            user_id: userId,
            tipo_item: 'mensagem',
            item_id: uuid,
            parent_id: uuid,
            lida: true,
            arquivada: false
          }));

          await supabase
            .from('notificacoes')
            .insert(insertRows);
        }
      }

      InboxService.notifyInboxUpdated();
    } catch (err) {
      console.error('Erro ao marcar alertas como lidos em massa no Supabase:', err);
    }
  }

  /**
   * Fetches data from Supabase and compiles the alerts (manual & SLAs) de forma altamente paralelizada e otimizada
   */
  static async loadAndBuildAlerts(
    user: any,
    perfil: PerfilConsultor | null,
    prazoReembolsoDias: number
  ): Promise<AlertItem[]> {
    const list: AlertItem[] = [];

    if (!user) {
      return list;
    }

    const userIsAdmin = (perfil?.role || '').toLowerCase() === 'admin';

    try {
      // =========================================================================
      // DISPARO PARALELO DAS REQUISIÇÕES (PROMISE.ALL) - ZERO CASCATA SEQUENCIAL
      // =========================================================================

      // 1. Alertas arquivados do usuário
      const pArchived = InboxService.getArchivedAlerts(user.id);

      // 2. Perfis da agência com projeção enxuta para relacionamentos em memória
      const pProfiles = supabase.from('profiles').select('id, nome, avatar_url');

      // 3. Lembretes manuais com junções diretas no PostgREST
      const pLembretes = (async () => {
        try {
          let lembretesQuery = supabase
            .from('lembretes')
            .select(`
              *,
              orcamento:orcamentos (*),
              viagem:viagens (*, cliente:clientes(*)),
              consultor:profiles!lembretes_consultor_id_fkey (*)
            `)
            .order('created_at', { ascending: false });

          if (!userIsAdmin) {
            lembretesQuery = lembretesQuery.or(`consultor_id.eq.${user.id},criador_id.eq.${user.id}`);
          }

          const res = await lembretesQuery;
          if (res && res.error) {
            let fallbackQuery = supabase
              .from('lembretes')
              .select('*')
              .order('created_at', { ascending: false });
            if (!userIsAdmin) {
              fallbackQuery = fallbackQuery.or(`consultor_id.eq.${user.id},criador_id.eq.${user.id}`);
            }
            return await fallbackQuery;
          }
          return res;
        } catch (errQ) {
          console.warn('Erro ao consultar tabela de lembretes:', errQ);
          return { data: [] };
        }
      })();

      // 4. Checagem cirúrgica de passaportes (apenas clientes com validade <= 6 meses ou expirados)
      const limiteData = new Date();
      limiteData.setMonth(limiteData.getMonth() + 6);
      const limiteIso = limiteData.toISOString().split('T')[0];

      const pPassaportes = (async () => {
        try {
          let clientesQuery = supabase
            .from('clientes')
            .select('id, nome, email, telefone, passaporte_numero, passaporte_validade, consultor_responsavel_id, created_at')
            .not('passaporte_validade', 'is', null)
            .lte('passaporte_validade', limiteIso);

          if (!userIsAdmin) {
            clientesQuery = clientesQuery.eq('consultor_responsavel_id', user.id);
          }

          const res = await clientesQuery;
          if (res && res.error) {
            return await supabase.from('clientes').select('id, nome, email, telefone, passaporte_numero, passaporte_validade, consultor_responsavel_id, created_at');
          }
          return res;
        } catch (_) {
          return await supabase.from('clientes').select('*');
        }
      })();

      // 5. Reembolsos pendentes
      const pReembolsos = (async () => {
        try {
          let reembolsosQuery = supabase
            .from('reembolsos')
            .select(`
              *,
              viagem:viagens (
                *,
                cliente:clientes (*)
              )
            `)
            .not('status', 'in', '("pago","cancelado","concluido","recusado")')
            .order('created_at', { ascending: false });

          return await reembolsosQuery;
        } catch (err) {
          console.warn('Erro ao consultar reembolsos:', err);
          return { data: [] };
        }
      })();

      // 6. Notificações e menções diretas ativas
      const pNotificacoes = (async () => {
        try {
          let queryNotificacoes = supabase
            .from('notificacoes')
            .select(`
              *,
              comentario:comentarios (
                *,
                autor:profiles (*)
              )
            `)
            .order('created_at', { ascending: false });

          if (!userIsAdmin) {
            queryNotificacoes = queryNotificacoes.eq('user_id', user.id);
          }

          const res = await queryNotificacoes;
          if (res && res.error) {
            let fallbackQuery = supabase
              .from('notificacoes')
              .select(`
                *,
                comentario:comentarios (*)
              `)
              .order('created_at', { ascending: false });
            if (!userIsAdmin) {
              fallbackQuery = fallbackQuery.eq('user_id', user.id);
            }
            return await fallbackQuery;
          }
          return res;
        } catch (errNot) {
          console.warn('Exceção ao consultar notificações:', errNot);
          return { data: [] };
        }
      })();

      // 7. Mensagens diretas recebidas
      const pMensagensRecebidas = (async () => {
        try {
          let recipientMsgIds: string[] = [];
          if (!userIsAdmin) {
            const { data: destRows } = await supabase
              .from('mensagem_destinatarios')
              .select('mensagem_id')
              .eq('destinatario_id', user.id);
            recipientMsgIds = (destRows || []).map((d: any) => d.mensagem_id);
            if (recipientMsgIds.length === 0) {
              return { data: [] };
            }
          }

          let q = supabase
            .from('mensagens_diretas')
            .select('*, remetente:profiles!remetente_id(*), destinatarios:mensagem_destinatarios(*, destinatario:profiles!destinatario_id(*))')
            .order('created_at', { ascending: false });

          if (!userIsAdmin && recipientMsgIds.length > 0) {
            q = q.in('id', recipientMsgIds);
          }
          return await q;
        } catch (errDM) {
          return { data: [] };
        }
      })();

      // 8. Mensagens diretas enviadas
      const pEnviadas = (async () => {
        try {
          let queryEnviadas = supabase
            .from('mensagens_diretas')
            .select(`
              *,
              remetente:profiles!remetente_id (*),
              destinatarios:mensagem_destinatarios (*, destinatario:profiles!destinatario_id (*))
            `)
            .order('created_at', { ascending: false });

          if (!userIsAdmin) {
            queryEnviadas = queryEnviadas.eq('remetente_id', user.id);
          }
          return await queryEnviadas;
        } catch (eEnv) {
          return { data: [] };
        }
      })();

      // 9. Notificações de comentários enviadas pelo usuário (menções @ enviadas)
      const pNotificacoesEnviadas = (async () => {
        try {
          return await supabase
            .from('notificacoes')
            .select(`
              id,
              user_id,
              tipo_item,
              parent_id,
              created_at,
              destinatario:profiles!user_id (id, nome, avatar_url),
              comentario:comentarios!comentario_id (id, autor_id, texto, created_at)
            `)
            .not('comentario_id', 'is', null)
            .order('created_at', { ascending: false });
        } catch (eNotEnv) {
          return { data: [] };
        }
      })();

      // 10. Configurações globais de SLAs da agência (Parâmetros de SLAs & Prazos Automáticos)
      const pSettings = (async () => {
        try {
          const { data } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
          return data;
        } catch (_) {
          return null;
        }
      })();

      // 11. Divisões e parcerias ativas da consultora/consultor
      const pParcerias = !userIsAdmin
        ? (async () => {
            try {
              const { data } = await supabase
                .from('viagens_divisoes')
                .select('viagem_id')
                .eq('consultor_id', user.id);
              return (data || []).map((d: any) => d.viagem_id).filter(Boolean);
            } catch (_) {
              return [];
            }
          })()
        : Promise.resolve([]);

      // 12. Viagens operacionais relevantes com suporte unificado a datas de produtos e parcerias
      const agora = new Date();
      const pViagens = (async () => {
        try {
          let vQuery = supabase
            .from('viagens')
            .select(`
              *,
              cliente:clientes (*),
              produtos:produtos_viagem(*),
              divisoes:viagens_divisoes(*)
            `)
            .not('status', 'eq', 'cancelada');

          // Janela operacional temporal dinâmica calculada com folga segura para cobrir datas gerais, cruzeiros (20d+) e trechos
          const diasSlaPre = 35; // Folga de 35 dias para frente na query SQL (embarques futuros e cruzeiros)
          const dataMaximaIda = new Date(agora.getTime() + diasSlaPre * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
          const dataMinimaVolta = new Date(agora.getTime() - 8 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
          const dataMinimaIda = new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

          if (typeof (vQuery as any).or === 'function') {
            vQuery = vQuery.or(`and(data_ida.gte.${dataMinimaIda},data_ida.lte.${dataMaximaIda}),and(data_volta.gte.${dataMinimaVolta},data_volta.lte.${agora.toISOString().split('T')[0]})`);
          }

          if (!userIsAdmin) {
            const parceriasIds = await pParcerias;
            if (parceriasIds.length > 0 && typeof (vQuery as any).or === 'function') {
              vQuery = vQuery.or(`consultor_id.eq.${user.id},id.in.(${parceriasIds.join(',')})`);
            } else {
              vQuery = vQuery.eq('consultor_id', user.id);
            }
          }

          const res = await vQuery;
          if (res && res.error) {
            // Fallback defensivo para queries de viagens sem restrição de .or() em mocks
            let fallbackQuery = supabase
              .from('viagens')
              .select(`
                *,
                cliente:clientes (*),
                produtos:produtos_viagem(*)
              `)
              .not('status', 'eq', 'cancelada');
            if (!userIsAdmin) {
              fallbackQuery = fallbackQuery.eq('consultor_id', user.id);
            }
            return await fallbackQuery;
          }
          return res;
        } catch (errViag) {
          return { data: [] };
        }
      })();

      // 13. Solicitações de escala
      const pEscala = EscalaService.loadSolicitacoes().catch(errEsc => {
        console.warn('Erro ao carregar solicitações de escala:', errEsc);
        return [];
      });

      // 14. Gestão financeira e contas a pagar
      const podeVerFinanceiro = podeAcessarFinanceiro(perfil);
      const pFinanceiro = (async () => {
        if (!podeVerFinanceiro) return [];
        try {
          const { data: stFinanceiro } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
          const notificacoesFinanceiroAtivas = stFinanceiro ? (stFinanceiro as any).notificacoes_financeiro_ativas !== false : true;
          if (!notificacoesFinanceiroAtivas) return [];
          const { FinContasPagarService } = await import('./finContasPagarService');
          return await FinContasPagarService.obterContasCriticasAlerta(2);
        } catch (errFin) {
          return [];
        }
      })();

      // 15. Campanhas ativas (gamificação)
      const pCampanhas = (async () => {
        try {
          return await supabase.from('campaigns').select('*');
        } catch (_) {
          return { data: [] };
        }
      })();

      // RESOLUÇÃO DE TODAS AS PROMISES SIMULTANEAMENTE
      const [
        archivedList,
        profilesRes,
        lembretesRes,
        passaportesRes,
        reembolsosRes,
        notificacoesRes,
        mensagensRecebidasRes,
        enviadasRes,
        notificacoesEnviadasRes,
        viagensRes,
        solicitacoesEscala,
        contasCriticasFinanceiro,
        campanhasRes,
        settingsRes,
        _parceriasList
      ] = await Promise.all([
        pArchived,
        pProfiles,
        pLembretes,
        pPassaportes,
        pReembolsos,
        pNotificacoes,
        pMensagensRecebidas,
        pEnviadas,
        pNotificacoesEnviadas,
        pViagens,
        pEscala,
        pFinanceiro,
        pCampanhas,
        pSettings,
        pParcerias
      ]);

      const archivedSet = new Set(archivedList || []);
      const profilesList: any[] = profilesRes?.data || [];
      const profilesMap = new Map<string, any>();
      profilesList.forEach((p: any) => {
        if (p.id) profilesMap.set(p.id, p);
        if (p.nome) profilesMap.set(p.nome.toLowerCase().trim(), p);
      });

      // --- PARTE 1: PROCESSAMENTO DE LEMBRETES MANUAIS ---
      const lembretesData: any[] = lembretesRes?.data || [];
      let filteredLembretes = lembretesData;
      if (!userIsAdmin) {
        filteredLembretes = filteredLembretes.filter((lem: any) => 
          String(lem.consultor_id) === String(user.id) || String(lem.criador_id) === String(user.id)
        );
      }

      (filteredLembretes || []).forEach((lem: any) => {
        if (!lem.consultor && lem.consultor_id) {
          lem.consultor = profilesMap.get(lem.consultor_id);
        }

        const dataFormatada = new Date(lem.data_lembrete + 'T00:00:00').toLocaleDateString('pt-BR');
        const periodosMap: any = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
        const periodoText = periodosMap[lem.periodo] || lem.periodo;

        const isDelegated = lem.criador_id && String(lem.criador_id) !== String(lem.consultor_id);
        const isCreatedByMe = isDelegated && String(lem.criador_id) === String(user.id);
        const isReceivedByMe = isDelegated && String(lem.consultor_id) === String(user.id);

        let typeText = 'Orçamento';
        let detailLink = '';
        let subject = '';
        let body = '';
        let targetId = '';

        const criadorNome = lem.criador_id 
          ? (profilesMap.get(lem.criador_id)?.nome || 'Outro Consultor')
          : 'PaxFlow Reminders';

        const customDesc = (lem.descricao && String(lem.descricao).trim() !== '') ? String(lem.descricao).trim() : null;
        const descHighlight = customDesc ? `
          <div class="p-3 mb-3 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 rounded-xl text-slate-800 dark:text-slate-100 font-semibold text-xs leading-relaxed">
            <span class="text-indigo-600 dark:text-indigo-400 font-black uppercase tracking-wider text-[10px] block mb-1">📝 Descrição do Lembrete:</span>
            ${customDesc}
          </div>
        ` : '';

        if (lem.orcamento) {
          typeText = 'Orçamento';
          targetId = lem.orcamento.id;
          detailLink = `<a href="#" class="inbox-deep-link font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline" data-orcamento-id="${lem.orcamento.id}">[${lem.orcamento.nome_cliente} - ${lem.orcamento.destino}]</a>`;
          
          if (customDesc) {
            subject = isReceivedByMe ? `${criadorNome}: ${customDesc}` : customDesc;
          } else {
            if (isCreatedByMe) {
              subject = `Você agendou um lembrete para ${lem.consultor?.nome || 'Consultor'} sobre o orçamento de [${lem.orcamento.nome_cliente} - ${lem.orcamento.destino}].`;
            } else if (isReceivedByMe) {
              subject = `${criadorNome} agendou um lembrete para você sobre o orçamento de [${lem.orcamento.nome_cliente} - ${lem.orcamento.destino}].`;
            } else {
              subject = `Você cadastrou um alerta sobre o orçamento de [${lem.orcamento.nome_cliente} - ${lem.orcamento.destino}].`;
            }
          }

          if (isCreatedByMe) {
            body = `${descHighlight}Você agendou um lembrete para <strong>${lem.consultor?.nome || 'Consultor'}</strong> sobre o orçamento ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Este item está delegado a ele(a).`;
          } else if (isReceivedByMe) {
            body = `${descHighlight}O consultor <strong>${criadorNome}</strong> agendou um lembrete para você sobre o orçamento ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Por favor, clique no link acima para abrir e editar a negociação correspondente.`;
          } else {
            body = `${descHighlight}Você cadastrou um alerta sobre o orçamento ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Por favor, clique no link acima para abrir e editar a negociação correspondente.`;
          }
        } else if (lem.viagem) {
          typeText = 'Viagem';
          targetId = lem.viagem.id;
          
          let clientName = 'Passageiro Titular';
          if (lem.viagem.cliente && lem.viagem.cliente.nome) {
            clientName = lem.viagem.cliente.nome;
          } else if (lem.viagem.nome_cliente) {
            clientName = lem.viagem.nome_cliente;
          }

          detailLink = `<a href="#" class="inbox-deep-link font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline" data-viagem-id="${lem.viagem.id}">[${clientName} - ${lem.viagem.destino}]</a>`;

          if (customDesc) {
            subject = isReceivedByMe ? `${criadorNome}: ${customDesc}` : customDesc;
          } else {
            if (isCreatedByMe) {
              subject = `Você agendou um lembrete para ${lem.consultor?.nome || 'Consultor'} sobre a viagem de [${clientName} - ${lem.viagem.destino}].`;
            } else if (isReceivedByMe) {
              subject = `${criadorNome} agendou um lembrete para você sobre a viagem de [${clientName} - ${lem.viagem.destino}].`;
            } else {
              subject = `Você cadastrou um alerta sobre a viagem de [${clientName} - ${lem.viagem.destino}].`;
            }
          }

          if (isCreatedByMe) {
            body = `${descHighlight}Você agendou um lembrete para <strong>${lem.consultor?.nome || 'Consultor'}</strong> sobre a viagem ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Este item está delegado a ele(a).`;
          } else if (isReceivedByMe) {
            body = `${descHighlight}O consultor <strong>${criadorNome}</strong> agendou um lembrete para você sobre a viagem ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Por favor, clique no link acima para abrir e gerenciar a viagem correspondente.`;
          } else {
            body = `${descHighlight}Você cadastrou um alerta sobre a viagem ${detailLink} para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Por favor, clique no link acima para abrir e gerenciar a viagem correspondente.`;
          }
        } else {
          typeText = 'Compromisso';
          targetId = '';
          detailLink = '';

          if (customDesc) {
            subject = isReceivedByMe ? `${criadorNome}: ${customDesc}` : customDesc;
          } else {
            if (isCreatedByMe) {
              subject = `Você agendou um lembrete para ${lem.consultor?.nome || 'Consultor'} [Lembrete Geral].`;
            } else if (isReceivedByMe) {
              subject = `${criadorNome} agendou um lembrete para você [Lembrete Geral].`;
            } else {
              subject = `Você cadastrou um lembrete [Lembrete Geral].`;
            }
          }

          if (isCreatedByMe) {
            body = `${descHighlight}Você agendou um lembrete para <strong>${lem.consultor?.nome || 'Consultor'}</strong> para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.<br><br>Este item está delegado a ele(a).`;
          } else if (isReceivedByMe) {
            body = `${descHighlight}O consultor <strong>${criadorNome}</strong> agendou um lembrete para você para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.`;
          } else {
            body = `${descHighlight}Você cadastrou um lembrete para o período da <strong>${periodoText}</strong> em <strong>${dataFormatada}</strong>.`;
          }
        }

        list.push({
          id: `manual-${lem.id}`,
          type: 'manual',
          title: `Lembrete cadastrado - ${typeText}`,
          sender: lem.consultor?.nome || 'PaxFlow Reminders',
          senderAvatar: lem.consultor?.avatar_url || undefined,
          dateStr: dataFormatada,
          periodText: periodoText,
          subject: subject,
          body: body,
          targetId: targetId,
          arquivado: Boolean(lem.arquivado) || archivedSet.has(`manual-${lem.id}`),
          consultorId: lem.consultor_id,
          consultorNome: lem.consultor?.nome || 'Consultor',
          createdAt: lem.created_at,
          eventDate: lem.data_lembrete,
          criadorId: lem.criador_id || lem.consultor_id,
          isDelegated: isDelegated || false,
          isCreatedByMe: isCreatedByMe || false,
          isReceivedByMe: isReceivedByMe || false
        });
      });

      // --- PARTE 2: PROCESSAMENTO CIRÚRGICO DE PASSAPORTES ---
      const clientesData: any[] = passaportesRes?.data || [];

      (clientesData || []).forEach((c: any) => {
        if (!userIsAdmin && c.consultor_responsavel_id && c.consultor_responsavel_id !== user.id) {
          return;
        }

        const validade = c.passaporte_validade || c.passaporteValidade;
        if (!validade) return;

        const passSla = this.checkPassaporteSLA(validade);
        if (passSla.status === 'warning' || passSla.status === 'expired') {
          const uniqueId = `passport-${c.id}`;

          list.push({
            id: uniqueId,
            type: 'passport',
            title: passSla.status === 'expired' ? '🚨 Passaporte EXPIRADO!' : '⚠️ Alerta SLA - Validade de Passaporte',
            sender: 'PaxFlow SLA Control',
            senderAvatar: 'paxflow',
            dateStr: new Date(validade.includes('T') ? validade : `${validade}T12:00:00`).toLocaleDateString('pt-BR'),
            subject: `O passaporte do passageiro ${c.nome} está ${passSla.status === 'expired' ? 'expirado' : 'perto de vencer'}.`,
            body: `O passaporte do passageiro <strong>${c.nome}</strong> está ${passSla.status === 'expired' ? '<strong class="text-rose-500">expirado!</strong>' : `próximo ao vencimento (${passSla.days} dias restantes).`}<br><br><strong>Detalhes do Cliente:</strong><br>• E-mail: ${c.email || 'Não cadastrado'}<br>• Telefone: ${c.telefone || 'Não cadastrado'}<br>• Passaporte: ${c.passaporte_numero || 'S/N'}<br>• Vencimento: ${new Date(validade.includes('T') ? validade : `${validade}T12:00:00`).toLocaleDateString('pt-BR')}<br><br>Recomenda-se contatar o cliente para providenciar a emissão de um novo passaporte para viagens internacionais.`,
            targetId: c.id,
            arquivado: archivedSet.has(uniqueId),
            consultorId: c.consultor_responsavel_id || '',
            consultorNome: 'PaxFlow Automático',
            createdAt: c.created_at || new Date().toISOString(),
            eventDate: validade.split('T')[0]
          });
        }
      });

      // --- PARTE 3: PROCESSAMENTO DE REEMBOLSOS ---
      const reembolsosData: any[] = reembolsosRes?.data || [];

      (reembolsosData || []).forEach((rem: any) => {
        const consultorId = rem.viagem?.consultor_id || rem.consultor_solicitante_id;

        const st = String(rem.status || '').toLowerCase();
        const trat = String(rem.status_tratativa || '').toLowerCase();
        if (st === 'pago' || st === 'concluido' || st === 'cancelado' || st === 'recusado' || trat === 'concluido') {
          return;
        }

        if (!userIsAdmin && consultorId && consultorId !== user.id) {
          return;
        }

        const dataAbertura = new Date(rem.created_at);
        const hojeCalc = new Date();
        const diffMs = hojeCalc.getTime() - dataAbertura.getTime();
        const diasAbertos = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diasAbertos >= (prazoReembolsoDias - 2)) {
          const isAtrasado = diasAbertos >= prazoReembolsoDias;
          const isVencendoHoje = diasAbertos === prazoReembolsoDias;
          const uniqueId = `refund-${rem.id}`;
          const clienteNome = rem.viagem?.cliente?.nome || 'Passageiro';
          const destino = rem.viagem?.destino || 'Destino';

          const dataSla = new Date(rem.created_at);
          dataSla.setDate(dataSla.getDate() + prazoReembolsoDias);
          const eventDateStr = dataSla.toISOString().split('T')[0];

          const titleText = isAtrasado 
            ? (isVencendoHoje ? '⚠️ URGENTE - SLA de Reembolso Vence HOJE!' : '🚨 CRÍTICO - Reembolso VENCIDO!')
            : '⏳ Alerta Preventivo - Reembolso Próximo ao Vencimento';

          const statusText = formatReembolsoStatus(rem.status);

          let tratativaLabel = 'Ação Agência';
          if (trat.includes('fornecedor')) tratativaLabel = 'Ação Fornecedor';
          else if (trat.includes('agaxtur')) tratativaLabel = 'Ação Agaxtur';
          else if (trat.includes('agencia') || trat.includes('agência')) tratativaLabel = 'Ação Agência';

          list.push({
            id: uniqueId,
            type: 'refund',
            title: titleText,
            sender: 'PaxFlow Finance Alert',
            senderAvatar: 'paxflow',
            dateStr: `${diasAbertos} dias aberto (${isAtrasado ? `${diasAbertos - prazoReembolsoDias}d de atraso` : 'no prazo'})`,
            subject: `Reembolso de ${clienteNome} (${destino}) - ${isAtrasado ? 'PRAZO EXCEDIDO' : 'PRESTES A VENCER'}`,
            body: `O processo de reembolso referente à viagem de <strong>${clienteNome}</strong> para <strong>${destino}</strong> exige atenção da equipe financeira.<br><br>• <strong>Prazo da Agência:</strong> ${prazoReembolsoDias} dias.<br>• <strong>Tempo Decorrido:</strong> ${diasAbertos} dias (${isAtrasado ? `<span class="text-rose-600 font-extrabold">${diasAbertos - prazoReembolsoDias} dias de atraso</span>` : 'Prestes a vencer'}).<br>• <strong>Pendência Atual:</strong> ${tratativaLabel}.<br>• <strong>Status Atual:</strong> ${statusText}<br>• <strong>Valor Solicitado:</strong> R$ ${Number(rem.valor_solicitado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<br><br><strong>Ação Exigida:</strong> Favor verificar junto ao financeiro ou fornecedor para efetuar a devolução ao cliente e evitar disputas.`,
            targetId: rem.id,
            arquivado: archivedSet.has(uniqueId),
            consultorId: consultorId || '',
            consultorNome: 'PaxFlow Automático',
            createdAt: rem.created_at,
            eventDate: eventDateStr
          });
        }
      });

      // --- PARTE 4: PROCESSAMENTO DE NOTIFICAÇÕES E MENSAGENS DIRETAS ---
      const notificacoesData: any[] = notificacoesRes?.data || [];
      const notificacoesEnviadasPre: any[] = notificacoesEnviadasRes?.data || [];
      const viagensRefMap = new Map<string, any>();
      ((viagensRes?.data || []) as any[]).forEach((v: any) => {
        if (v?.id) viagensRefMap.set(v.id, v);
      });
      const orcamentosRefMap = new Map<string, any>();

      // Coletar IDs de viagens e orçamentos citados em menções para enriquecer o assunto e contexto
      const todasMencoesNotif = [...notificacoesData, ...notificacoesEnviadasPre].filter(
        (n: any) => n && n.parent_id && (n.tipo_item === 'viagem' || n.tipo_item === 'produto' || n.tipo_item === 'orcamento')
      );
      const viagemIdsFaltantes = Array.from(
        new Set(
          todasMencoesNotif
            .filter((n: any) => (n.tipo_item === 'viagem' || n.tipo_item === 'produto') && !viagensRefMap.has(n.parent_id))
            .map((n: any) => n.parent_id)
        )
      );
      const orcamentoIdsMencoes = Array.from(
        new Set(
          todasMencoesNotif
            .filter((n: any) => n.tipo_item === 'orcamento')
            .map((n: any) => n.parent_id)
        )
      );

      if (viagemIdsFaltantes.length > 0 || orcamentoIdsMencoes.length > 0) {
        const [vExtraRes, oExtraRes] = await Promise.all([
          viagemIdsFaltantes.length > 0
            ? supabase.from('viagens').select('id, codigo_ref, destino, cliente:clientes(nome)').in('id', viagemIdsFaltantes)
            : Promise.resolve({ data: [] }),
          orcamentoIdsMencoes.length > 0
            ? supabase.from('orcamentos').select('id, codigo_ref, destino, nome_cliente, cliente:clientes(nome)').in('id', orcamentoIdsMencoes)
            : Promise.resolve({ data: [] })
        ]);
        ((vExtraRes as any)?.data || []).forEach((v: any) => {
          if (v?.id) viagensRefMap.set(v.id, v);
        });
        ((oExtraRes as any)?.data || []).forEach((o: any) => {
          if (o?.id) orcamentosRefMap.set(o.id, o);
        });
      }

      const camps: any[] = campanhasRes?.data || [];

      if (camps.length > 0) {
        notificacoesData.forEach((n: any) => {
          if (n.tipo_item === 'campanha' && !n.campaign) {
            n.campaign = camps.find((c: any) => c.id === n.campaign_id);
          }
        });
      }

      // Mesclar mensagens diretas recebidas que ainda não constem em notificacoesData
      const msgsRecebidas: any[] = mensagensRecebidasRes?.data || [];
      if (msgsRecebidas.length > 0) {
        const msgsRecebidasMap = new Map<string, any>(msgsRecebidas.map((m: any) => [m.id, m]));

        // Hidratar notificações existentes do tipo 'mensagem' com o objeto da mensagem direta correspondente
        (notificacoesData || []).forEach((not: any) => {
          if (not.tipo_item === 'mensagem' && !not.mensagem) {
            const msgFound = msgsRecebidasMap.get(not.item_id) || msgsRecebidasMap.get(not.parent_id);
            if (msgFound) {
              not.mensagem = msgFound;
            }
          }
        });

        const existingNotifMsgIds = new Set(
          notificacoesData
            .filter((n: any) => n.tipo_item === 'mensagem')
            .map((n: any) => n.item_id || n.parent_id)
        );

        msgsRecebidas.forEach((msg: any) => {
          if (!existingNotifMsgIds.has(msg.id)) {
            notificacoesData.push({
              id: `dm-direct-${msg.id}`,
              user_id: user.id,
              tipo_item: 'mensagem',
              item_id: msg.id,
              parent_id: msg.id,
              lida: false,
              arquivada: false,
              created_at: msg.created_at,
              mensagem: msg
            });
          }
        });
      }

      (notificacoesData || []).forEach((not: any) => {
        const dataFormatada = new Date(not.created_at).toLocaleDateString('pt-BR');

        if (not.tipo_item === 'campanha') {
          if (!not.campaign) return;

          let metaLabel = '';
          if (not.campaign.tipo_meta === 'xp_acumulado') metaLabel = `${not.campaign.meta_quantidade} XP`;
          else if (not.campaign.tipo_meta === 'cliente_criado') metaLabel = `${not.campaign.meta_quantidade} Clientes`;
          else if (not.campaign.tipo_meta === 'orcamento_criado') metaLabel = `${not.campaign.meta_quantidade} Orç. Criados`;
          else if (not.campaign.tipo_meta === 'orcamento_andamento') metaLabel = `${not.campaign.meta_quantidade} Orç. em Andamento`;
          else if (not.campaign.tipo_meta === 'venda_aceita' || not.campaign.tipo_meta === 'orcamento_fechado') metaLabel = `${not.campaign.meta_quantidade} Orç. Fechados`;
          else if (not.campaign.tipo_meta === 'lembrete_criado') metaLabel = `${not.campaign.meta_quantidade} Lembretes`;
          else if (not.campaign.tipo_meta === 'reembolso_pago') metaLabel = `${not.campaign.meta_quantidade} Reembolsos`;
          else if (not.campaign.tipo_meta === 'produto_detalhado') metaLabel = `${not.campaign.meta_quantidade} Produtos`;

          const badgeObj = BADGE_DEFINITIONS.find((b: any) => b.key === not.campaign.badge_key);
          const badgeEmoji = badgeObj ? badgeObj.emoji : '🏆';
          const badgeNome = badgeObj ? badgeObj.nome : 'Medalha Especial';

          const dataInicioFmt = not.campaign.data_inicio ? not.campaign.data_inicio.split('-').reverse().join('/') : '';
          const dataFimFmt = not.campaign.data_fim ? not.campaign.data_fim.split('-').reverse().join('/') : '';

          list.push({
            id: `mention-${not.id}`,
            type: 'campaign_notification',
            title: `🎯 Campanha Ativa: ${not.campaign.titulo}`,
            sender: 'PaxFlow Gamificação',
            senderAvatar: 'paxflow',
            dateStr: dataFormatada,
            subject: `Meta: ${metaLabel}`,
            body: `
              <div class="space-y-4">
                <div class="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                  <h3 class="text-sm font-black text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-2">
                    🎯 ${not.campaign.titulo}
                  </h3>
                  <p class="text-xs text-slate-700 dark:text-slate-300 font-semibold leading-relaxed">
                    ${not.campaign.descricao || 'Sem descrição informada.'}
                  </p>
                </div>

                <div class="grid grid-cols-2 gap-3 text-xs">
                  <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                    <span class="block text-[10px] uppercase tracking-wider font-extrabold text-slate-400">📅 Período de Vigência</span>
                    <span class="font-bold text-slate-700 dark:text-slate-200">${dataInicioFmt} até ${dataFimFmt}</span>
                  </div>
                  <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                    <span class="block text-[10px] uppercase tracking-wider font-extrabold text-slate-400">🏆 Recompensa (Badge)</span>
                    <span class="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 mt-0.5">
                      <span>${badgeEmoji}</span>
                      <span>${badgeNome}</span>
                    </span>
                  </div>
                </div>

                <div class="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                  <span>📊 Meta da Campanha:</span>
                  <span class="text-sm font-black text-emerald-700 dark:text-emerald-400">${metaLabel}</span>
                </div>

                <p class="text-xs text-slate-400 font-medium">Acompanhe seu progresso dinâmico diretamente na barra lateral de Campanhas!</p>
              </div>
            `,
            targetId: not.campaign.id,
            arquivado: Boolean(not.arquivada) || archivedSet.has(`mention-${not.id}`),
            consultorId: not.user_id,
            consultorNome: 'PaxFlow Gamificação',
            createdAt: not.created_at,
            eventDate: not.created_at.split('T')[0]
          });
          return;
        }

        if (not.tipo_item === 'mensagem') {
          if (!not.mensagem) return;

          const remetente = not.mensagem.remetente || profilesMap.get(not.mensagem.remetente_id);
          const senderName = remetente ? remetente.nome : 'Consultor';
          const senderAvatar = remetente ? remetente.avatar_url : undefined;

          const destList = not.mensagem.destinatarios || [];
          const destNames = destList
            .map((d: any) => d.destinatario?.nome || profilesMap.get(d.destinatario_id)?.nome)
            .filter(Boolean);
          const recipientName = destNames.length > 0 ? destNames.join(', ') : 'Você';
          const recipientsHtml = `Para: ${recipientName}`;

          list.push({
            id: String(not.id).startsWith('dm-direct-') ? not.id : (String(not.id).startsWith('mention-') ? not.id : `mention-${not.id}`),
            type: 'direct_message',
            title: not.mensagem.assunto || 'Mensagem Direta',
            sender: senderName,
            senderAvatar: senderAvatar,
            dateStr: dataFormatada,
            subject: `De: ${senderName}`,
            body: not.mensagem.conteudo,
            targetId: not.mensagem.id,
            arquivado: Boolean(not.arquivada) || archivedSet.has(String(not.id).startsWith('dm-direct-') ? not.id : (String(not.id).startsWith('mention-') ? not.id : `mention-${not.id}`)) || (not.mensagem?.id ? (archivedSet.has(`dm-direct-${not.mensagem.id}`) || archivedSet.has(`mention-dm-direct-${not.mensagem.id}`)) : false),
            consultorId: not.user_id,
            consultorNome: senderName,
            createdAt: not.created_at,
            eventDate: not.created_at.split('T')[0],
            recipientsHtml,
            isSent: false,
            senderId: not.mensagem.remetente_id,
            parentId: not.mensagem.parent_id,
            threadId: not.mensagem.thread_id || not.mensagem.id,
            referenciaTipo: not.mensagem.referencia_tipo || undefined,
            referenciaId: not.mensagem.referencia_id || undefined,
            referenciaLabel: not.mensagem.referencia_label || undefined
          });
          return;
        }

        if (!not.comentario) return;

        const author = not.comentario.autor || profilesMap.get(not.comentario.autor_id || not.comentario.user_id);
        const authorName = author ? author.nome : 'Consultor';
        const authorAvatar = author ? author.avatar_url : undefined;

        let itemLabel = 'Item';
        let linkAttr = '';
        let refTipo: 'viagem' | 'orcamento' | undefined;
        let refLabel = '';
        if (not.tipo_item === 'orcamento') {
          itemLabel = 'Orçamento';
          linkAttr = `data-orcamento-id="${not.parent_id}"`;
          refTipo = 'orcamento';
          refLabel = InboxService.formatarReferenciaItem('orcamento', orcamentosRefMap.get(not.parent_id));
        } else if (not.tipo_item === 'viagem') {
          itemLabel = 'Viagem';
          linkAttr = `data-viagem-id="${not.parent_id}"`;
          refTipo = 'viagem';
          refLabel = InboxService.formatarReferenciaItem('viagem', viagensRefMap.get(not.parent_id));
        } else if (not.tipo_item === 'produto') {
          itemLabel = 'Produto';
          linkAttr = `data-viagem-id="${not.parent_id}"`;
          refTipo = 'viagem';
          refLabel = InboxService.formatarReferenciaItem('viagem', viagensRefMap.get(not.parent_id));
        }

        list.push({
          id: `mention-${not.id}`,
          type: 'mention',
          title: `💬 Menção em ${itemLabel}${refLabel ? ` • ${refLabel}` : ''}`,
          sender: authorName,
          senderAvatar: authorAvatar,
          dateStr: dataFormatada,
          subject: refLabel ? `${refLabel} — Você foi mencionado(a) por ${authorName}.` : `Você foi mencionado(a) por ${authorName}.`,
          body: `O consultor <strong>${authorName}</strong> mencionou você em um comentário no ${itemLabel}${refLabel ? ` (<strong>${refLabel}</strong>)` : ''}:<br><br>
                 <div class="pl-3 border-l-4 border-indigo-500 italic text-slate-600 dark:text-slate-400 py-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-r-lg my-3">
                   "${not.comentario.texto}"
                 </div>
                 Clique no link abaixo para abrir e ver os detalhes:<br>
                 <a href="#" class="inbox-deep-link font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline" ${linkAttr}>
                   [Ver Detalhes do(a) ${itemLabel}]
                 </a>`,
          targetId: not.parent_id,
          arquivado: Boolean(not.arquivada) || archivedSet.has(`mention-${not.id}`),
          consultorId: not.user_id,
          consultorNome: authorName,
          senderId: not.comentario.autor_id || not.comentario.user_id || not.comentario.autor?.id,
          createdAt: not.created_at,
          eventDate: not.created_at.split('T')[0],
          referenciaTipo: refTipo,
          referenciaId: not.parent_id || undefined,
          referenciaLabel: refLabel || undefined
        });
      });

      // --- PARTE 5: PROCESSAMENTO DE MENSAGENS E NOTIFICAÇÕES ENVIADAS ---
      const enviadasData: any[] = enviadasRes?.data || [];

      enviadasData.forEach((msg: any) => {
        const dataFormatada = new Date(msg.created_at).toLocaleDateString('pt-BR');
        const isSentByMe = msg.remetente_id === user.id;
        const senderName = isSentByMe ? 'Você' : (msg.remetente ? msg.remetente.nome : (profilesMap.get(msg.remetente_id)?.nome || 'Consultor'));
        const senderAvatar = msg.remetente ? msg.remetente.avatar_url : undefined;
        
        const destList = msg.destinatarios || [];
        const destNames = destList
          .map((d: any) => d.destinatario?.nome || profilesMap.get(d.destinatario_id)?.nome)
          .filter(Boolean);
        const destinatarioName = destNames.length > 0 ? destNames.join(', ') : 'Consultor';
        const recipientsHtml = `Para: ${destinatarioName}`;

        list.push({
          id: `sent-${msg.id}`,
          type: 'direct_message',
          title: msg.assunto || 'Mensagem Direta',
          sender: senderName,
          senderAvatar: senderAvatar,
          dateStr: dataFormatada,
          subject: `Para: ${destinatarioName}`,
          body: msg.conteudo,
          targetId: msg.id,
          arquivado: archivedSet.has(`sent-${msg.id}`) || archivedSet.has(`dm-direct-${msg.id}`),
          consultorId: msg.remetente_id,
          consultorNome: senderName,
          createdAt: msg.created_at,
          eventDate: msg.created_at.split('T')[0],
          recipientsHtml,
          isSent: true,
          senderId: msg.remetente_id,
          parentId: msg.parent_id,
          threadId: msg.thread_id || msg.id,
          referenciaTipo: msg.referencia_tipo || undefined,
          referenciaId: msg.referencia_id || undefined,
          referenciaLabel: msg.referencia_label || undefined
        });
      });

      const notificacoesEnviadas: any[] = notificacoesEnviadasPre;

      notificacoesEnviadas.forEach((not: any) => {
        if (!not.comentario) return;
        if (!userIsAdmin && not.comentario.autor_id !== user.id) return;
        const dataFormatada = new Date(not.created_at).toLocaleDateString('pt-BR');
        const destName = not.destinatario?.nome || 'Colega';
        const itemLabel = not.tipo_item === 'orcamento' ? 'Orçamento' : (not.tipo_item === 'viagem' ? 'Viagem' : 'Produto');
        let linkAttr = '';
        let refTipo: 'viagem' | 'orcamento' = 'viagem';
        let refLabel = '';
        if (not.tipo_item === 'orcamento') {
          linkAttr = `data-orcamento-id="${not.parent_id}"`;
          refTipo = 'orcamento';
          refLabel = InboxService.formatarReferenciaItem('orcamento', orcamentosRefMap.get(not.parent_id));
        } else {
          linkAttr = `data-viagem-id="${not.parent_id}"`;
          refTipo = 'viagem';
          refLabel = InboxService.formatarReferenciaItem('viagem', viagensRefMap.get(not.parent_id));
        }

        const isSentByMe = not.comentario.autor_id === user.id;
        const authorProfile = profilesMap.get(not.comentario.autor_id);
        const authorName = isSentByMe ? 'Você' : (authorProfile?.nome || 'Consultor');

        list.push({
          id: `sent-mention-${not.id}`,
          type: 'mention',
          title: `💬 Menção Enviada em ${itemLabel}${refLabel ? ` • ${refLabel}` : ''}`,
          sender: authorName,
          senderAvatar: authorProfile?.avatar_url,
          dateStr: dataFormatada,
          subject: refLabel ? `${refLabel} — Para: ${destName}` : `Para: ${destName}`,
          body: `${isSentByMe ? 'Você mencionou' : `${authorName} mencionou`} <strong>${destName}</strong> em um comentário no ${itemLabel}${refLabel ? ` (<strong>${refLabel}</strong>)` : ''}:<br><br>
                 <div class="pl-3 border-l-4 border-indigo-500 italic text-slate-600 dark:text-slate-400 py-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-r-lg my-3">
                   "${not.comentario.texto}"
                 </div>
                 Clique no link abaixo para abrir o item correspondente:<br>
                 <a href="#" class="inbox-deep-link font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline" ${linkAttr}>
                   [Ver Detalhes do(a) ${itemLabel}]
                 </a>`,
          targetId: not.parent_id,
          arquivado: archivedSet.has(`sent-mention-${not.id}`) || archivedSet.has(`mention-${not.id}`),
          consultorId: not.comentario.autor_id,
          consultorNome: authorName,
          senderId: not.comentario.autor_id,
          createdAt: not.created_at,
          eventDate: not.created_at.split('T')[0],
          recipientsHtml: `Para: ${destName}`,
          isSent: true,
          referenciaTipo: refTipo,
          referenciaId: not.parent_id || undefined,
          referenciaLabel: refLabel || undefined
        });
      });

      // --- PARTE 6: PROCESSAMENTO CIRÚRGICO DE VIAGENS (PRÉ-EMBARQUE, AÉREO E NPS) ---
      const viagensData: any[] = viagensRes?.data || [];
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      const slaPreEmbarqueDias = Number(settingsRes?.sla_pre_embarque_dias ?? 7);
      const slaCruzeiroPreEmbarqueDias = Number(settingsRes?.sla_cruzeiro_pre_embarque_dias ?? 20);
      const slaPosViagemDias = Number(settingsRes?.sla_pos_viagem_dias ?? 1);
      const msPorDia = 1000 * 60 * 60 * 24;

      (viagensData || []).forEach((v: any) => {
        if (!v.produtos) {
          v.produtos = [];
        }

        // Permissão: Admin, consultor titular ou parceiro na divisão
        const isTitular = v.consultor_id === user.id;
        const isParceiro = Array.isArray(v.divisoes) && v.divisoes.some((d: any) => d.consultor_id === user.id);
        if (!userIsAdmin && !isTitular && !isParceiro) {
          return;
        }

        const clienteNome = v.cliente?.nome || 'Passageiro';
        const destino = v.destino || 'Destino';
        const viagemTemCruzeiro = (v.produtos || []).some((p: any) => /cruzeiro|navio|mar[ií]timo/i.test(`${p.tipo || ''} ${p.descricao || ''}`));

        // 1. Alertas de Pré-Embarque via Motor Unificado de Embarques
        const embarques = ContatosEmbarqueService.obterEmbarquesViagem(v, v.produtos);

        embarques.forEach((emb) => {
          if (!emb.dataStr) return;
          const dataEmb = new Date(emb.dataStr + 'T00:00:00');
          dataEmb.setHours(0, 0, 0, 0);

          const diffMs = dataEmb.getTime() - hoje.getTime();
          const diasRestantes = Math.ceil(diffMs / msPorDia);
          const prodEmb = (emb as any).productId ? (v.produtos || []).find((p: any) => p.id === (emb as any).productId) : null;
          const isCruzeiroEmb = prodEmb
            ? /cruzeiro|navio|mar[ií]timo/i.test(`${prodEmb.tipo || ''} ${prodEmb.descricao || ''}`)
            : (/cruzeiro|navio|mar[ií]timo/i.test(String(emb.tipoDesc || '')) || (viagemTemCruzeiro && emb.tipo === 'ida'));
          const janelaSlaEmb = isCruzeiroEmb ? slaCruzeiroPreEmbarqueDias : slaPreEmbarqueDias;

          // Dispara alerta dentro da janela configurada em global_settings (7d padrão ou 20d cruzeiros)
          if (diasRestantes >= 0 && diasRestantes <= janelaSlaEmb) {
            const isUrgente = diasRestantes <= 2; // Menos de 48h
            const uniqueId = `pre-embarque-${v.id}-${emb.chave}`;
            const rotaOuDestino = emb.destino || destino;
            const locTexto = emb.loc || v.codigo_localizador || 'Não informado';

            list.push({
              id: uniqueId,
              type: 'pre-embarque',
              title: isUrgente 
                ? '🚨 URGENTE - Embarque em menos de 48h!' 
                : `✈️ Alerta - Pré-Embarque (${emb.tipoDesc || 'Voo'})`,
              sender: 'PaxFlow Operações',
              senderAvatar: 'paxflow',
              dateStr: dataEmb.toLocaleDateString('pt-BR'),
              subject: isUrgente 
                ? `🚨 EMBARQUE PRÓXIMO: ${clienteNome} (${rotaOuDestino}) em menos de 48h!`
                : `Pré-Embarque: ${clienteNome} (${rotaOuDestino}) em ${diasRestantes} dia(s).`,
              body: `O embarque de <strong>${clienteNome}</strong> com destino a <strong>${rotaOuDestino}</strong> (${emb.tipoDesc || 'Embarque'}) está agendado para <strong>${dataEmb.toLocaleDateString('pt-BR')}</strong> (${diasRestantes} dia(s) restante(s)).<br><br>• <strong>Data do Embarque:</strong> ${dataEmb.toLocaleDateString('pt-BR')}<br>• <strong>Localizador (LOC):</strong> ${locTexto}<br><br><strong>Checklist de Segurança Operacional:</strong><br>1. Confirmar emissão e envio de todos os vouchers aos passageiros.<br>2. Auxiliar o cliente com o check-in online na companhia aérea / operadora.<br>3. Conferir validade do passaporte, vistos e documentação sanitária.`,
              targetId: v.id,
              arquivado: archivedSet.has(uniqueId) || archivedSet.has(`pre-embarque-${v.id}`),
              consultorId: v.consultor_id || '',
              consultorNome: 'PaxFlow Automático',
              createdAt: v.created_at || new Date().toISOString(),
              eventDate: emb.dataStr
            });
          }
        });

        // 2. Alerta de Pós-Viagem NPS (baseado no slaPosViagemDias de global_settings)
        if (v.data_volta) {
          const dataVolta = new Date(v.data_volta + 'T00:00:00');
          dataVolta.setHours(0, 0, 0, 0);

          const diffMsDisparo = hoje.getTime() - dataVolta.getTime();
          const diasAposVolta = Math.floor(diffMsDisparo / msPorDia);

          if (diasAposVolta >= slaPosViagemDias && diasAposVolta <= (slaPosViagemDias + 7)) {
            const uniqueId = `pos-viagem-nps-${v.id}`;

            list.push({
              id: uniqueId,
              type: 'pos-viagem-nps',
              title: '⭐ Alerta - NPS de Pós-Viagem',
              sender: 'PaxFlow Qualidade & NPS',
              senderAvatar: 'paxflow',
              dateStr: dataVolta.toLocaleDateString('pt-BR'),
              subject: `Coletar NPS do cliente ${clienteNome} pós-retorno de ${destino}`,
              body: `O passageiro <strong>${clienteNome}</strong> retornou de sua viagem para <strong>${destino}</strong>.<br><br>• <strong>Data de Retorno:</strong> ${dataVolta.toLocaleDateString('pt-BR')}<br><br>Esta é a hora de ouro para medir a satisfação do cliente! Envie a pesquisa NPS para entender como foi a experiência e fortalecer o relacionamento.`,
              targetId: v.id,
              arquivado: archivedSet.has(uniqueId),
              consultorId: v.consultor_id || '',
              consultorNome: 'PaxFlow Automático',
              createdAt: v.created_at || new Date().toISOString(),
              eventDate: v.data_volta
            });
          }
        }

        // 3. Alerta Proativo de Risco Operacional Crítico (Embarque em até 15 dias e score < 60)
        if (v.data_ida && (v.status === 'CONFIRMADA' || !v.status || v.status === 'EM_ANDAMENTO')) {
          const dataIda = new Date(v.data_ida + 'T00:00:00');
          const diffMs = dataIda.getTime() - hoje.getTime();
          const diasAteIda = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

          if (diasAteIda >= 0 && diasAteIda <= 15) {
            let scoreViagem = v.score_risco !== undefined && v.score_risco !== null 
              ? Number(v.score_risco) 
              : (v.risk_score !== undefined && v.risk_score !== null ? Number(v.risk_score) : null);

            if (scoreViagem === null) {
              try {
                let sc = 100;
                if (!v.cliente?.passaporte_numero) sc -= 30;
                if (!v.produtos || v.produtos.length === 0) sc -= 25;
                scoreViagem = sc;
              } catch (_) {
                scoreViagem = 100;
              }
            }

            if (scoreViagem < 60) {
              const uniqueId = `risk-alerta-${v.id}`;
              list.push({
                id: uniqueId,
                type: 'risk_alerta',
                title: '🛡️ Alerta Crítico - PaxFlow Risk Score™',
                sender: 'Auditoria de Risco',
                senderAvatar: 'paxflow',
                dateStr: dataIda.toLocaleDateString('pt-BR'),
                subject: `🚨 RISCO CRÍTICO (${scoreViagem}/100): ${clienteNome} viaja para ${destino} em ${diasAteIda} dia(s)!`,
                body: `A auditoria operacional do PaxFlow Risk Score detectou vulnerabilidades críticas na viagem de <strong>${clienteNome}</strong> (${destino}), com embarque agendado para <strong>${dataIda.toLocaleDateString('pt-BR')}</strong> (${diasAteIda} dia(s) restante(s)).<br><br>• <strong>Score Operacional:</strong> <span style="color:#ef4444; font-weight:800;">${scoreViagem}/100 (Risco Elevado)</span><br>• <strong>Embarque:</strong> ${dataIda.toLocaleDateString('pt-BR')}<br><br><strong>Ação Mandatória:</strong> Acesse o gerenciador da viagem para conferir passaportes, anexar vouchers e confirmar o contato pré-embarque imediatamente.`,
                targetId: v.id,
                arquivado: archivedSet.has(uniqueId),
                consultorId: v.consultor_id || '',
                consultorNome: 'PaxFlow Risk Score',
                createdAt: v.created_at || new Date().toISOString(),
                eventDate: v.data_ida
              });
            }
          }
        }
      });

      // --- PARTE 7: PROCESSAMENTO DE SOLICITAÇÕES DE ESCALA ---
      (solicitacoesEscala || []).forEach(sol => {
        const isUserSolicitante = (sol.solicitante_id && String(sol.solicitante_id) === String(user.id)) ||
          isSameConsultantName(sol.solicitante_nome || '', perfil?.nome || '');
        const isUserDestinatario = (sol.destinatario_id && String(sol.destinatario_id) === String(user.id)) ||
          isSameConsultantName(sol.destinatario_nome || '', perfil?.nome || '');
        const isAdmin = userIsAdmin;

        let shouldInclude = false;
        let isSentItem = false;
        let cardTitle = '';
        let cardSubject = '';
        let cardBody = '';
        let cardSender = sol.solicitante_nome || 'Central de Escala';

        const solProfile = profilesMap.get(sol.solicitante_id) || profilesMap.get((sol.solicitante_nome || '').toLowerCase().trim());
        const senderAvatarReal = (sol as any).solicitante_avatar || solProfile?.avatar_url || undefined;

        const dataOrigemFmt = formatarDataBR(sol.data_origem);
        const dataDestinoFmt = formatarDataBR(sol.data_destino);
        const rangeStr = formatarPeriodoDataBR(sol.data_origem, sol.data_destino);

        if (sol.status === 'pendente_colega') {
          if (isUserDestinatario) {
            shouldInclude = true;
            cardTitle = 'Troca de Turno Solicitada por Colega';
            cardSubject = `${sol.solicitante_nome} solicitou trocar o turno de ${dataOrigemFmt} com você!`;
            cardBody = `
              <div class="space-y-2">
                <p><strong>Solicitante:</strong> ${sol.solicitante_nome}</p>
                <p>• <strong>Data Solicitante:</strong> ${dataOrigemFmt}<br>• <strong>Sua Data (Colega):</strong> ${dataDestinoFmt}</p>
                <p>• <strong>Motivo:</strong> ${sol.motivo || 'Sem observações'}</p>
                <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/60 mt-3">
                  <button class="btn-aceitar-troca-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-indigo-950/20" data-sol-id="${sol.id}">
                    <span>✅ Aceitar Troca</span>
                  </button>
                  <button class="btn-recusar-troca-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-rose-950/20" data-sol-id="${sol.id}">
                    <span>❌ Recusar</span>
                  </button>
                  <button class="btn-ver-na-escala inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-extrabold transition" data-sol-id="${sol.id}">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                    <span>Ver na Escala</span>
                  </button>
                </div>
              </div>
            `;
          } else if (isUserSolicitante) {
            shouldInclude = true;
            isSentItem = true;
            cardTitle = 'Solicitação de Troca Enviada ao Colega';
            cardSubject = `Sua solicitação de troca com ${sol.destinatario_nome} (${dataOrigemFmt}) aguarda aceite do colega.`;
            cardBody = `Você solicitou trocar seu turno de ${dataOrigemFmt} com o turno de ${dataDestinoFmt} de ${sol.destinatario_nome}.`;
          }
        } else if (sol.status === 'pendente_consultor') {
          const tipoInfo = formatTipoSolicitacaoEscala(sol.tipo);
          if (isUserDestinatario) {
            shouldInclude = true;
            cardTitle = `Proposta da Gestão: ${tipoInfo.label}`;
            cardSubject = `${sol.solicitante_nome} (Gestão) enviou uma proposta de ${tipoInfo.label.toLowerCase()} para você.`;
            cardBody = `
              <div class="space-y-2">
                <p><strong>Solicitante (Gestão):</strong> ${sol.solicitante_nome}</p>
                <p>• <strong>Período:</strong> ${rangeStr}</p>
                <p>• <strong>Motivo:</strong> ${sol.motivo || 'Sem observações'}</p>
                <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/60 mt-3">
                  <button class="btn-aceitar-proposta-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-emerald-950/20" data-sol-id="${sol.id}">
                    <span>✅ Aceitar Proposta</span>
                  </button>
                  <button class="btn-recusar-proposta-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-rose-950/20" data-sol-id="${sol.id}">
                    <span>❌ Recusar</span>
                  </button>
                  <button class="btn-ver-na-escala inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-extrabold transition" data-sol-id="${sol.id}">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                    <span>Ver na Escala</span>
                  </button>
                </div>
              </div>
            `;
          } else if (isUserSolicitante || isAdmin) {
            shouldInclude = true;
            isSentItem = true;
            cardTitle = `${tipoInfo.title} Enviada ao Consultor`;
            cardSubject = `Proposta de ${tipoInfo.label} para ${sol.destinatario_nome || 'Consultor'} aguarda aceite.`;
            cardBody = `Você/Gestão enviou uma proposta de ${tipoInfo.label} para ${sol.destinatario_nome || 'o consultor'}.`;
          }
        } else if (sol.tipo === 'atendimento_balcao') {
          const isUserDestinatarioBalcao = (sol.destinatario_id && String(sol.destinatario_id) === String(user.id)) || 
            (sol.destinatario_nome && perfil?.nome && isSameConsultantName(sol.destinatario_nome, perfil.nome));
          const isUserQuemAtendeu = (sol.solicitante_id && String(sol.solicitante_id) === String(user.id)) ||
            (sol.solicitante_nome && perfil?.nome && isSameConsultantName(sol.solicitante_nome, perfil.nome));

          if (isUserDestinatarioBalcao || isUserQuemAtendeu || isAdmin) {
            shouldInclude = true;
            if (isUserQuemAtendeu && !isUserDestinatarioBalcao) {
              isSentItem = true;
              cardTitle = '🤝 Atendimento Registrado no Balcão';
              cardSender = 'Você';
              cardSubject = `Para: ${sol.destinatario_nome || 'Consultor Titular'} • ${sol.motivo || 'Atendimento presencial'}`;
            } else {
              isSentItem = false;
              cardTitle = '🤝 Atendimento no Balcão (Co-Piloto)';
              cardSender = sol.solicitante_nome || 'Consultor Co-Piloto';
              cardSubject = sol.motivo || `Seu cliente foi atendido presencialmente no balcão por ${sol.solicitante_nome}.`;
            }
            cardBody = `
              <div class="space-y-2">
                <p>🤝 <strong>Atendimento Presencial Registrado</strong></p>
                <p>${sol.motivo || `Cliente atendido no balcão por ${sol.solicitante_nome}.`}</p>
                <p class="text-[11px] text-slate-400"><strong>Data e Hora:</strong> ${dataOrigemFmt}</p>
              </div>
            `;
          }
        } else if (sol.status === 'pendente_admin') {
          const tipoInfo = formatTipoSolicitacaoEscala(sol.tipo);
          if (isAdmin) {
            shouldInclude = true;
            cardTitle = `Aprovação de Escala: ${tipoInfo.label}`;
            cardSubject = `${tipoInfo.title} - ${sol.solicitante_nome}`;
            cardBody = `
              <div class="space-y-2">
                <p><strong>Solicitante:</strong> ${sol.solicitante_nome}</p>
                <p>${sol.tipo === 'troca' ? `• <strong>Troca com:</strong> ${sol.destinatario_nome}<br>• <strong>Data Solicitante:</strong> ${dataOrigemFmt}<br>• <strong>Data Colega:</strong> ${dataDestinoFmt}` : `• <strong>Período Solicitado:</strong> ${rangeStr}`}</p>
                <p>• <strong>Motivo:</strong> ${sol.motivo || 'Sem observações'}</p>
                <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/60 mt-3">
                  <button class="btn-aprovar-escala-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-emerald-950/20" data-sol-id="${sol.id}">
                    <span>✅ Aprovar</span>
                  </button>
                  <button class="btn-recusar-escala-inbox inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-extrabold transition shadow-md shadow-rose-950/20" data-sol-id="${sol.id}">
                    <span>❌ Recusar</span>
                  </button>
                  <button class="btn-ver-na-escala inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-extrabold transition" data-sol-id="${sol.id}">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                    <span>Ver na Escala</span>
                  </button>
                </div>
              </div>
            `;
          } else if (isUserSolicitante || isUserDestinatario) {
            shouldInclude = true;
            isSentItem = true;
            cardTitle = `${tipoInfo.title} Enviada à Gestão`;
            cardSubject = `Sua solicitação de ${tipoInfo.label} (${rangeStr}) está sob análise da gestão.`;
            cardBody = `Sua solicitação de ${tipoInfo.label} enviada em ${new Date(sol.created_at).toLocaleDateString('pt-BR')} foi encaminhada para aprovação final dos administradores.`;
          }
        } else if (sol.status === 'aprovado' || sol.status === 'recusado') {
          const tipoInfo = formatTipoSolicitacaoEscala(sol.tipo);
          const statusInfo = formatStatusEscala(sol.status);
          const isUserEnvolvido = isUserSolicitante || (sol.tipo === 'troca' && isUserDestinatario);
          const adminMatch = (sol.resposta_admin || '').match(/\(por ([^)]+)\)/);
          const respPor = sol.respondido_por || (adminMatch ? adminMatch[1] : 'um Administrador');
          const respEmStr = sol.respondido_em ? new Date(sol.respondido_em).toLocaleString('pt-BR') : '';

          if (isUserEnvolvido) {
            shouldInclude = true;
            const isRecusadoPorColega = sol.status === 'recusado' && (sol.resposta_admin || '').toLowerCase().includes('colega');
            cardTitle = `Resposta da Escala: ${statusInfo.label.toUpperCase()}`;
            cardSender = isRecusadoPorColega ? (sol.destinatario_nome || 'Colega') : 'Gestão da Agência';
            cardSubject = isRecusadoPorColega
              ? `Sua solicitação de troca com ${sol.destinatario_nome} foi recusada pelo colega.`
              : `Sua solicitação de ${tipoInfo.label} (${rangeStr}) foi ${statusInfo.label} pela gestão.`;
            cardBody = `
              <div class="space-y-2">
                <p>A solicitação de <strong>${tipoInfo.label}</strong> referente a <strong>${rangeStr}</strong> foi finalizada.</p>
                <p>• <strong>Status Final:</strong> <span class="${statusInfo.badgeClass}">${statusInfo.label}</span></p>
                <p>• <strong>Respondido Por:</strong> <strong>${respPor}</strong> ${respEmStr ? `em ${respEmStr}` : ''}</p>
                <p>• <strong>Observações:</strong> ${sol.resposta_admin || 'Sem observações adicionais.'}</p>
              </div>
            `;
          } else if (isAdmin) {
            shouldInclude = true;
            isSentItem = true;
            cardTitle = `Decisão de Escala: ${tipoInfo.label} (${statusInfo.label})`;
            cardSubject = `Decisão por ${respPor} para ${sol.solicitante_nome} (${rangeStr}).`;
            cardBody = `
              <div class="space-y-2">
                <p>A solicitação de ${tipoInfo.label} de <strong>${sol.solicitante_nome}</strong> (${rangeStr}) foi definida como <span class="${statusInfo.badgeClass}">${statusInfo.label}</span>.</p>
                <p>• <strong>Respondido Por:</strong> <strong>${respPor}</strong> ${respEmStr ? `em ${respEmStr}` : ''}</p>
                <p>• <strong>Observação:</strong> ${sol.resposta_admin || 'Sem observação'}</p>
              </div>
            `;
          }
        }

        if (shouldInclude) {
          const isBalcao = sol.tipo === 'atendimento_balcao';
          const isDecisionItem = !isBalcao && Boolean(isAdmin && (sol.status === 'aprovado' || sol.status === 'recusado'));
          const uniqueId = `escala-sol-${sol.id}-${isDecisionItem ? 'decisao' : (isSentItem ? 'sent' : 'inbox')}`;

          list.push({
            id: uniqueId,
            type: isBalcao ? 'atendimento_balcao' : 'escala_solicitacao',
            title: cardTitle,
            sender: cardSender,
            senderAvatar: senderAvatarReal,
            dateStr: new Date(sol.created_at).toLocaleDateString('pt-BR'),
            subject: cardSubject,
            body: cardBody,
            targetId: sol.id,
            arquivado: archivedSet.has(uniqueId) || (isBalcao ? archivedSet.has(`atendimento-balcao-${sol.id}`) : false),
            isSent: isSentItem,
            isDecision: isDecisionItem,
            consultorId: (isBalcao ? sol.destinatario_id : sol.solicitante_id) || '',
            consultorNome: sol.solicitante_nome || 'Consultor',
            createdAt: sol.created_at,
            eventDate: sol.data_origem,
            solicitacaoStatus: sol.status
          });
        }
      });

      // --- PARTE 8: PROCESSAMENTO DE CONTAS A PAGAR & GESTÃO FINANCEIRA ---
      const contasCriticas: any[] = contasCriticasFinanceiro || [];
      const hojeIso = new Date().toISOString().split('T')[0];

      contasCriticas.forEach(conta => {
        const venc = conta.data_vencimento_operacional || conta.data_vencimento;
        const uniqueId = `financeiro-conta-${conta.id}`;
        const isAtrasada = conta.status === 'atrasado' || venc < hojeIso;
        const isHoje = venc === hojeIso;

        let cardTitle = '';
        if (isAtrasada) {
          cardTitle = `🚨 Conta em Atraso: ${conta.descricao}`;
        } else if (isHoje) {
          cardTitle = `⏰ Vence Hoje: ${conta.descricao}`;
        } else {
          cardTitle = `📅 Vencimento Próximo: ${conta.descricao}`;
        }

        const valorFmt = (conta.valor_nominal || 0).toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        });

        const vencFormatado = venc.split('-').reverse().join('/');
        const cardSubject = `Valor: ${valorFmt} | Vencimento: ${vencFormatado} | Favorecido: ${conta.favorecido || 'Não informado'}`;
        
        const cardBody = `
          <div class="space-y-2">
            <p>Conta a pagar pendente de liquidação no módulo financeiro:</p>
            <p>• <strong>Descrição:</strong> ${conta.descricao || 'Sem descrição'}</p>
            <p>• <strong>Favorecido / Fornecedor:</strong> ${conta.favorecido || 'Não informado'}</p>
            <p>• <strong>Valor Nominal:</strong> <span class="font-bold text-rose-600 dark:text-rose-400">${valorFmt}</span></p>
            <p>• <strong>Vencimento Original:</strong> ${conta.data_vencimento.split('-').reverse().join('/')}</p>
            <p>• <strong>Vencimento Operacional:</strong> <span class="font-bold">${vencFormatado}</span></p>
            <p>• <strong>Forma de Pagamento:</strong> ${(conta.forma_pagamento || 'pix').toUpperCase()}</p>
            ${conta.observacoes ? `<p>• <strong>Observações:</strong> ${conta.observacoes}</p>` : ''}
          </div>
        `;

        list.push({
          id: uniqueId,
          type: 'financeiro',
          title: cardTitle,
          sender: 'Financeiro PaxFlow',
          senderAvatar: undefined,
          dateStr: new Date(conta.created_at || Date.now()).toLocaleDateString('pt-BR'),
          subject: cardSubject,
          body: cardBody,
          targetId: conta.id,
          arquivado: archivedSet.has(uniqueId),
          isSent: false,
          isDecision: false,
          consultorId: user.id,
          consultorNome: perfil?.nome || 'Operador Financeiro',
          createdAt: conta.created_at || new Date().toISOString(),
          eventDate: venc
        });
      });

    } catch (err) {
      console.error('Erro ao compilar alertas no serviço:', err);
    }

    return list;
  }

  /**
   * Fetches all messages belonging to a specific conversation thread
   */
  static async getThreadMessages(threadId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('mensagens_diretas')
        .select(`
          *,
          remetente:profiles!remetente_id (*),
          destinatarios:mensagem_destinatarios (*, destinatario:profiles!destinatario_id (*))
        `)
        .eq('thread_id', threadId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Erro ao buscar thread de mensagens:', err);
      return [];
    }
  }

  /**
   * Aplica regras de filtragem granular (pasta, categoria, consultor, busca e não lidas)
   */
  static filterAlerts(alerts: AlertItem[], options: FilterAlertsOptions = {}): AlertItem[] {
    const {
      activeTab = 'ativos',
      selectedConsultantFilter = 'todos',
      categoryFilter = 'todos',
      searchQuery = '',
      onlyUnreadFilter = false,
      readList = [],
      perfil = null
    } = options;

    let result = [...alerts];

    // 1. Filtrar por Pasta
    if (activeTab === 'ativos') {
      result = result.filter(a => !a.arquivado && !a.isSent && !a.isDecision);
    } else if (activeTab === 'arquivados') {
      result = result.filter(a => a.arquivado);
    } else if (activeTab === 'enviadas') {
      result = result.filter(a => a.isSent && !a.isDecision);
    } else if (activeTab === 'decisoes') {
      result = result.filter(a => a.isDecision || (a.type === 'escala_solicitacao' && a.isSent));
    } else if (activeTab === 'todos') {
      result = result.filter(() => true);
    } else if (activeTab === 'escala') {
      result = result.filter(a => a.type === 'escala_solicitacao' && !a.arquivado);
    }

    const isUserAdmin = (perfil?.role || '').toLowerCase() === 'admin';
    const isViewingOwnProfile = isUserAdmin && Boolean(perfil?.id) && selectedConsultantFilter === perfil?.id;

    // 2. Filtrar por Consultor (Admin)
    if (isUserAdmin && selectedConsultantFilter !== 'todos') {
      const filterId = selectedConsultantFilter;
      result = result.filter(a => {
        if (a.isSent) {
          return a.consultorId === filterId || a.senderId === filterId;
        }
        return (
          a.consultorId === filterId ||
          (a.type === 'manual' && a.criadorId === filterId) ||
          (isViewingOwnProfile && a.type === 'escala_solicitacao')
        );
      });
    }

    // 3. Filtrar por Categoria
    if (categoryFilter !== 'todos') {
      if (categoryFilter === 'alertas') {
        result = result.filter(a => a.type === 'passport' || a.type === 'refund' || a.type === 'pre-embarque' || a.type === 'pos-viagem-nps' || a.type === 'risk_alerta' || a.type === 'campaign_notification' || a.type === 'atendimento_balcao' || (isUserAdmin && a.type === 'escala_solicitacao' && !a.isSent));
      } else if (categoryFilter === 'depois') {
        result = result.filter(a => a.type === 'manual');
      } else if (categoryFilter === 'passaporte') {
        result = result.filter(a => a.type === 'passport');
      } else if (categoryFilter === 'refund') {
        result = result.filter(a => a.type === 'refund');
      } else if (categoryFilter === 'direct_message') {
        result = result.filter(a => a.type === 'direct_message');
      } else if (categoryFilter === 'escala') {
        result = result.filter(a => a.type === 'escala_solicitacao');
      } else if (categoryFilter === 'mention') {
        result = result.filter(a => a.type === 'mention' || a.type === 'atendimento_balcao');
      }
    }

    // 4. Busca textual
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(a => 
        (a.title?.toLowerCase() || '').includes(q) ||
        (a.sender?.toLowerCase() || '').includes(q) ||
        (a.subject?.toLowerCase() || '').includes(q) ||
        (a.body?.toLowerCase() || '').includes(q) ||
        (a.eventDate?.toLowerCase() || '').includes(q) ||
        (a.dateStr?.toLowerCase() || '').includes(q) ||
        (a.consultorNome?.toLowerCase() || '').includes(q) ||
        (a.periodText?.toLowerCase() || '').includes(q)
      );
    }

    // 5. Apenas não lidas
    if (onlyUnreadFilter) {
      result = result.filter(a => !InboxService.isAlertRead(a, readList));
    }

    // Ordenação decrescente de criação
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return result;
  }

  /**
   * Envia uma mensagem direta com validação preventiva de FK e fallback resiliente
   */
  static async sendDirectMessage(params: SendDirectMessageParams): Promise<any> {
    const {
      remetenteId,
      senderNome = 'Consultor',
      recipients,
      assunto,
      conteudo,
      replyToMessageId,
      replyToThreadId,
      referenciaTipo,
      referenciaId,
      referenciaLabel,
      lembrete
    } = params;

    const uniqueRecipients = Array.from(new Set(recipients)).filter(Boolean);
    if (uniqueRecipients.length === 0) {
      throw new Error('Selecione pelo menos um destinatário para enviar a mensagem.');
    }

    // Validar parent_id preventivamente na tabela mensagens_diretas (evitando erro 23503)
    let validParentId: string | null = null;
    let validThreadId: string | null = replyToThreadId || null;
    let resolvedRefTipo: 'viagem' | 'orcamento' | null = referenciaTipo || null;
    let resolvedRefId: string | null = referenciaId || null;
    let resolvedRefLabel: string | null = referenciaLabel || null;

    if (replyToMessageId) {
      try {
        const { data: parentCheck } = await supabase
          .from('mensagens_diretas')
          .select('id, thread_id, referencia_tipo, referencia_id, referencia_label')
          .eq('id', replyToMessageId)
          .maybeSingle();

        if (parentCheck) {
          validParentId = parentCheck.id;
          if (!validThreadId) validThreadId = parentCheck.thread_id || parentCheck.id;
          if (!resolvedRefId && parentCheck.referencia_id) {
            resolvedRefTipo = parentCheck.referencia_tipo || null;
            resolvedRefId = parentCheck.referencia_id;
            resolvedRefLabel = parentCheck.referencia_label || null;
          }
        }
      } catch (e) {
        console.warn('[InboxService] Mensagem pai não encontrada na tabela mensagens_diretas:', e);
      }
    }

    // Criar registro da mensagem direta (colunas físicas oficiais)
    const messagePayload: any = {
      remetente_id: remetenteId,
      assunto,
      conteudo,
      parent_id: validParentId,
      thread_id: validThreadId,
      referencia_tipo: resolvedRefTipo,
      referencia_id: resolvedRefId,
      referencia_label: resolvedRefLabel
    };

    let { data: insertedMsg, error: msgErr } = await supabase
      .from('mensagens_diretas')
      .insert(messagePayload)
      .select()
      .single();

    // Fallback resiliente caso ocorra erro 23503 (violação de foreign key no parent_id)
    if (msgErr && msgErr.code === '23503' && messagePayload.parent_id) {
      console.warn('[InboxService] parent_id inválido ou inexistente (23503). Retentando inserção com parent_id nulo...');
      messagePayload.parent_id = null;
      const retryRes = await supabase
        .from('mensagens_diretas')
        .insert(messagePayload)
        .select()
        .single();
      insertedMsg = retryRes.data;
      msgErr = retryRes.error;
    }

    if (msgErr) throw msgErr;
    if (!insertedMsg) throw new Error('Não foi possível registrar a mensagem.');

    const createdMsg = insertedMsg;
    const commonThreadId = replyToThreadId || validThreadId || createdMsg.id;

    if (!replyToThreadId && !validThreadId) {
      await supabase
        .from('mensagens_diretas')
        .update({ thread_id: commonThreadId })
        .eq('id', createdMsg.id);
    }

    // Vincular destinatários na tabela mensagem_destinatarios
    const recipientInserts = uniqueRecipients.map(recipientId => ({
      mensagem_id: createdMsg.id,
      destinatario_id: recipientId
    }));

    const { error: destErr } = await supabase
      .from('mensagem_destinatarios')
      .insert(recipientInserts);

    if (destErr) {
      console.warn('Aviso ao vincular mensagem_destinatarios:', destErr);
    }

    // Criar notificações no Inbox para cada destinatário (colunas oficiais)
    const notifInserts = uniqueRecipients.map(recipientId => ({
      user_id: recipientId,
      tipo_item: 'mensagem',
      item_id: createdMsg.id,
      parent_id: createdMsg.id,
      lida: false,
      arquivada: false
    }));

    const { data: createdNotifs, error: notifErr } = await supabase
      .from('notificacoes')
      .insert(notifInserts)
      .select();

    if (notifErr) {
      console.warn('Aviso ao registrar notificações no Inbox:', notifErr);
    }

    // Disparar Web Push para os destinatários
    for (const recipientId of uniqueRecipients) {
      const userNotif = (createdNotifs || []).find((n: any) => n.user_id === recipientId);
      const notifTargetId = userNotif ? `mention-${userNotif.id}` : createdMsg.id;
      PushSenderService.sendToUser(recipientId, {
        title: `💬 Nova Mensagem: ${assunto}`,
        body: `De: ${senderNome}`,
        url: `/#inbox?extraId=${notifTargetId}`
      });
    }

    // Agendamento de lembretes se fornecido
    if (lembrete && lembrete.dataLembrete) {
      const lembreteDesc = lembrete.descricao?.trim() || assunto.trim();
      const lembreteInserts = uniqueRecipients.map(recipientId => {
        const item: Record<string, any> = {
          orcamento_id: lembrete.orcamentoId || null,
          viagem_id: lembrete.viagemId || null,
          consultor_id: recipientId,
          criador_id: remetenteId,
          data_lembrete: lembrete.dataLembrete,
          periodo: lembrete.periodo,
          arquivado: false
        };
        if (lembreteDesc) {
          item.descricao = lembreteDesc;
        }
        return item;
      });

      const { error: lembreteErr } = await supabase
        .from('lembretes')
        .insert(lembreteInserts);

      if (lembreteErr) {
        console.warn('Aviso ao registrar lembretes:', lembreteErr);
      }
    }

    return createdMsg;
  }

  /**
   * Constrói eventos de Calendário (Visão Dupla: Ação SLA vs Embarque + Retorno)
   * a partir das viagens cadastradas, independentemente de quão distante esteja a data futura.
   */
  static buildCalendarScheduleFromViagens(
    viagens: any[],
    user: any,
    perfil: PerfilConsultor | null,
    slaPreEmbarqueDias: number = 7,
    slaCruzeiroPreEmbarqueDias: number = 20
  ): AlertItem[] {
    const events: AlertItem[] = [];
    if (!Array.isArray(viagens) || !user) return events;

    const userIsAdmin = (perfil?.role || '').toLowerCase() === 'admin';
    const msPorDia = 1000 * 60 * 60 * 24;

    viagens.forEach((v: any) => {
      if (String(v.status || '').toLowerCase() === 'cancelada') return;

      const isTitular = v.consultor_id === user.id;
      const isParceiro = Array.isArray(v.divisoes) && v.divisoes.some((d: any) => d.consultor_id === user.id);
      if (!userIsAdmin && !isTitular && !isParceiro) return;

      const clienteNome = v.cliente?.nome || 'Passageiro';
      const destino = v.destino_ref ? `${v.destino_ref.nome}, ${v.destino_ref.pais}` : (v.destino || 'Destino');
      const produtos = Array.isArray(v.produtos) ? v.produtos : [];
      const viagemTemCruzeiro = produtos.some((p: any) => /cruzeiro|navio|mar[ií]timo/i.test(`${p.tipo || ''} ${p.descricao || ''}`));

      let embarques = ContatosEmbarqueService.obterEmbarquesViagem(v, produtos);
      if (embarques.length === 0 && v.data_ida) {
        embarques = [{
          chave: 'viagem-geral',
          dataStr: String(v.data_ida).split('T')[0],
          destino,
          loc: v.codigo_localizador || '',
          tipo: 'viagem-geral',
          tipoDesc: viagemTemCruzeiro ? 'Cruzeiro' : 'Viagem',
          fornecedor: ''
        } as any];
      }

      embarques.forEach((emb: any) => {
        if (!emb.dataStr) return;
        const dataEmbStr = String(emb.dataStr).split('T')[0];
        const parts = dataEmbStr.split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return;

        const dataEmb = new Date(parts[0], parts[1] - 1, parts[2]);
        const prodEmb = emb.productId ? produtos.find((p: any) => p.id === emb.productId) : null;
        const isCruzeiroEmb = prodEmb
          ? /cruzeiro|navio|mar[ií]timo/i.test(`${prodEmb.tipo || ''} ${prodEmb.descricao || ''}`)
          : (/cruzeiro|navio|mar[ií]timo/i.test(String(emb.tipoDesc || '')) || (viagemTemCruzeiro && (emb.tipo === 'ida' || emb.tipo === 'viagem-geral')));
        const janelaSlaEmb = isCruzeiroEmb ? slaCruzeiroPreEmbarqueDias : slaPreEmbarqueDias;
        const rotaOuDestino = emb.destino || destino;
        const locTexto = emb.loc || v.codigo_localizador || 'S/N';

        // 1. Data Real do Voo / Embarque
        events.push({
          id: `cal-emb-${v.id}-${emb.chave}`,
          type: 'pre-embarque',
          calendarOnly: true,
          calendarCategory: 'embarque_agenda',
          title: `✈️ Embarque: ${clienteNome} - ${rotaOuDestino}`,
          sender: 'Agenda de Viagens',
          senderAvatar: 'paxflow',
          dateStr: dataEmb.toLocaleDateString('pt-BR'),
          subject: `Embarque confirmado (${emb.tipoDesc || 'Viagem'}) • ${clienteNome} ➔ ${rotaOuDestino} (LOC: ${locTexto})`,
          body: `<strong>Embarque Programado</strong><br>• <strong>Passageiro:</strong> ${clienteNome}<br>• <strong>Destino:</strong> ${rotaOuDestino}<br>• <strong>Data:</strong> ${dataEmb.toLocaleDateString('pt-BR')}<br>• <strong>Localizador:</strong> ${locTexto}`,
          targetId: v.id,
          arquivado: false,
          consultorId: v.consultor_id || '',
          consultorNome: 'Agenda de Embarques',
          createdAt: v.created_at || new Date().toISOString(),
          eventDate: dataEmbStr
        });

        // 2. Ação Operacional de SLA (Ex: 7d antes voo / 20d antes cruzeiro) - cálculo imune a DST em UTC
        const dataSlaUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - janelaSlaEmb));
        const dataSlaStr = dataSlaUtc.toISOString().split('T')[0];
        const dataSlaDisplay = dataSlaStr.split('-').reverse().join('/');
        events.push({
          id: `cal-sla-${v.id}-${emb.chave}`,
          type: 'pre-embarque',
          calendarOnly: true,
          calendarCategory: 'sla_acao',
          title: `📞 Ação Pré-Embarque: ${clienteNome} - ${rotaOuDestino}`,
          sender: 'PaxFlow SLA',
          senderAvatar: 'paxflow',
          dateStr: dataSlaDisplay,
          subject: `Checklist Pré-Embarque (${janelaSlaEmb} dias antes de ${dataEmb.toLocaleDateString('pt-BR')}) • ${clienteNome} (${rotaOuDestino})`,
          body: `<strong>Ação Operacional de Pré-Embarque</strong><br>• <strong>Passageiro:</strong> ${clienteNome}<br>• <strong>Embarque Real:</strong> ${dataEmb.toLocaleDateString('pt-BR')}<br>• <strong>Janela SLA (${isCruzeiroEmb ? 'Cruzeiro' : 'Padrão'}):</strong> ${janelaSlaEmb} dias antes<br>• <strong>Checklist:</strong> Emitir/enviar vouchers, orientar check-in e validar documentação.`,
          targetId: v.id,
          arquivado: false,
          consultorId: v.consultor_id || '',
          consultorNome: 'Checklist Pré-Embarque',
          createdAt: v.created_at || new Date().toISOString(),
          eventDate: dataSlaStr
        });
      });

      // 3. Data de Retorno Programada
      if (v.data_volta) {
        const dataVoltaStr = String(v.data_volta).split('T')[0];
        const dataVolta = new Date(dataVoltaStr + 'T00:00:00');
        if (!isNaN(dataVolta.getTime())) {
          events.push({
            id: `cal-ret-${v.id}`,
            type: 'pos-viagem-nps',
            calendarOnly: true,
            calendarCategory: 'retorno_agenda',
            title: `🏠 Retorno: ${clienteNome} - ${destino}`,
            sender: 'Agenda de Viagens',
            senderAvatar: 'paxflow',
            dateStr: dataVolta.toLocaleDateString('pt-BR'),
            subject: `Retorno programado de ${clienteNome} (${destino}). Preparar contato de boas-vindas e NPS.`,
            body: `<strong>Retorno de Viagem</strong><br>• <strong>Passageiro:</strong> ${clienteNome}<br>• <strong>Destino:</strong> ${destino}<br>• <strong>Data de Retorno:</strong> ${dataVolta.toLocaleDateString('pt-BR')}`,
            targetId: v.id,
            arquivado: false,
            consultorId: v.consultor_id || '',
            consultorNome: 'Agenda de Retornos',
            createdAt: v.created_at || new Date().toISOString(),
            eventDate: dataVoltaStr
          });
        }
      }
    });

    return events;
  }

  /**
   * Carrega todas as viagens ativas (inclusive futuras) para plotagem imediata na grade do Calendário
   */
  static async loadCalendarViagemEvents(user: any, perfil: PerfilConsultor | null): Promise<AlertItem[]> {
    if (!user) return [];
    const userIsAdmin = (perfil?.role || '').toLowerCase() === 'admin';

    try {
      const pSettings = supabase.from('global_settings').select('sla_pre_embarque_dias, sla_cruzeiro_pre_embarque_dias').limit(1).maybeSingle();
      let vQuery = supabase
        .from('viagens')
        .select('id, consultor_id, destino, data_ida, data_volta, status, codigo_localizador, created_at, cliente:clientes(nome), produtos:produtos_viagem(*), divisoes:viagens_divisoes(*), destino_ref:destinos(nome, pais)')
        .not('status', 'eq', 'cancelada');

      if (!userIsAdmin) {
        const { data: parcerias } = await supabase
          .from('viagens_divisoes')
          .select('viagem_id')
          .eq('consultor_id', user.id);
        const parceriasIds = (parcerias || []).map((d: any) => d.viagem_id).filter(Boolean);
        if (parceriasIds.length > 0 && typeof (vQuery as any).or === 'function') {
          vQuery = vQuery.or(`consultor_id.eq.${user.id},id.in.(${parceriasIds.join(',')})`);
        } else {
          vQuery = vQuery.eq('consultor_id', user.id);
        }
      }

      const [settingsRes, viagensRes] = await Promise.all([pSettings, vQuery]);
      const slaPre = Number(settingsRes?.data?.sla_pre_embarque_dias ?? 7);
      const slaCruzeiro = Number(settingsRes?.data?.sla_cruzeiro_pre_embarque_dias ?? 20);
      return this.buildCalendarScheduleFromViagens(viagensRes?.data || [], user, perfil, slaPre, slaCruzeiro);
    } catch (err) {
      console.warn('Aviso ao carregar agenda futura do calendário:', err);
      return [];
    }
  }
}

export interface SendDirectMessageParams {
  remetenteId: string;
  senderNome?: string;
  recipients: string[];
  assunto: string;
  conteudo: string;
  replyToMessageId?: string | null;
  replyToThreadId?: string | null;
  referenciaTipo?: 'viagem' | 'orcamento' | null;
  referenciaId?: string | null;
  referenciaLabel?: string | null;
  lembrete?: {
    dataLembrete: string;
    periodo: string;
    descricao?: string;
    orcamentoId?: string | null;
    viagemId?: string | null;
  } | null;
}

export interface FilterAlertsOptions {
  activeTab?: string;
  selectedConsultantFilter?: string;
  categoryFilter?: string;
  searchQuery?: string;
  onlyUnreadFilter?: boolean;
  readList?: string[];
  perfil?: PerfilConsultor | null;
}
