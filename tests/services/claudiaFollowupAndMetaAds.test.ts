import { describe, it, expect } from 'vitest';
import { extrairMetaReferralDigisac } from '../../src/utils/claudiaWebhookHelper';
import {
  avaliarAcaoAbandonoTriagem,
  avaliarAcaoFollowupProposta,
  deduplicarAtendimentosPorTelefone
} from '../../src/utils/claudiaFollowupHelper';
import { ClaudiaAtendimentoRecord } from '../../src/types';

describe('Claudia™ B1 (Follow-up/Abandono) & B3 (Meta Ads Attribution)', () => {
  describe('B3 — extrairMetaReferralDigisac', () => {
    it('deve extrair campanha Meta Ads (Click-to-WhatsApp) a partir de referral', () => {
      // Setup
      const payload = {
        event: 'message.created',
        data: {
          contactId: 'c1',
          text: 'Quero saber mais sobre Cancun',
          referral: {
            sourceType: 'ad',
            sourceId: '120210000123456',
            sourceUrl: 'https://fb.me/1abc',
            headline: 'Pacote Cancun Julho All Inclusive',
            ctwaClid: 'ctwa-xyz-999'
          }
        }
      };

      // Action
      const res = extrairMetaReferralDigisac(payload);

      // Assert
      expect(res.origemCampanha).toBe('Meta Ads: Pacote Cancun Julho All Inclusive');
      expect(res.metaReferral?.canal).toBe('Meta Ads');
      expect(res.metaReferral?.ctwaClid).toBe('ctwa-xyz-999');
    });

    it('deve identificar Instagram Ads quando sourceUrl apontar para instagram/ig.me', () => {
      // Setup
      const payload = {
        event: 'message.created',
        data: {
          contextInfo: {
            externalAdReply: {
              title: 'Caribe 2026 Sob Medida',
              sourceUrl: 'https://www.instagram.com/p/XYZ123/'
            }
          }
        }
      };

      // Action
      const res = extrairMetaReferralDigisac(payload);

      // Assert
      expect(res.origemCampanha).toBe('Instagram Ads: Caribe 2026 Sob Medida');
      expect(res.metaReferral?.canal).toBe('Instagram Ads');
    });

    it('deve retornar nulo para leads orgânicos sem metadados de anúncio', () => {
      // Setup
      const payload = {
        event: 'message.created',
        data: { contactId: 'c2', text: 'Oi, peguei o número no Google' }
      };

      // Action
      const res = extrairMetaReferralDigisac(payload);

      // Assert
      expect(res.origemCampanha).toBeNull();
      expect(res.metaReferral).toBeNull();
    });
  });

  describe('B1 — avaliarAcaoAbandonoTriagem', () => {
    const baseAtendimento: ClaudiaAtendimentoRecord = {
      id: 'at-1',
      canal: 'whatsapp',
      is_teste: true,
      identificador_cliente: '5511999998888',
      nome_identificado: 'Mariana',
      turnos_ia_count: 1,
      dados_coletados: { nome: 'Mariana', destino: 'Cancun', dados_faltantes: ['periodo_estimado'] },
      historico_mensagens: [],
      status: 'em_triagem',
      updated_at: '2026-12-04T10:00:00.000Z'
    };

    const config = {
      tempo_lembrete_abandono_min: 120,
      tempo_arquivar_abandono_horas: 24,
      nome_assistente: 'Claudia'
    };

    it('não deve agir antes de 120 min, deve enviar lembrete após 120 min e não duplicar lembrete depois', () => {
      // Setup
      const agora60min = Date.parse('2026-12-04T11:00:00.000Z');
      const agora130min = Date.parse('2026-12-04T12:10:00.000Z');
      const jaLembrado = { ...baseAtendimento, lembrete_abandono_enviado_em: '2026-12-04T12:10:00.000Z' };
      const agora5h = Date.parse('2026-12-04T15:00:00.000Z');

      // Action
      const resAntes = avaliarAcaoAbandonoTriagem({ atendimento: baseAtendimento, config, agoraMs: agora60min });
      const resLembrete = avaliarAcaoAbandonoTriagem({ atendimento: baseAtendimento, config, agoraMs: agora130min });
      const resJaLembrado = avaliarAcaoAbandonoTriagem({ atendimento: jaLembrado, config, agoraMs: agora5h });

      // Assert
      expect(resAntes.acao).toBe('nenhuma');
      expect(resLembrete.acao).toBe('enviar_lembrete');
      expect(resLembrete.mensagem).toContain('Mariana');
      expect(resLembrete.mensagem).toContain('Cancun');
      expect(resJaLembrado.acao).toBe('nenhuma');
    });

    it('deve arquivar por abandono quando atingir 24h sem resposta', () => {
      // Setup
      const agora25h = Date.parse('2026-12-05T11:00:00.000Z');

      // Action
      const res = avaliarAcaoAbandonoTriagem({ atendimento: baseAtendimento, config, agoraMs: agora25h });

      // Assert
      expect(res.acao).toBe('arquivar_abandono');
    });
  });

  describe('B1 — avaliarAcaoFollowupProposta', () => {
    const baseQualificado: ClaudiaAtendimentoRecord = {
      id: 'at-2',
      canal: 'whatsapp',
      is_teste: true,
      identificador_cliente: '5511988887777',
      nome_identificado: 'Rafael',
      turnos_ia_count: 2,
      dados_coletados: { nome: 'Rafael', destino: 'Orlando', dados_faltantes: [] },
      historico_mensagens: [],
      status: 'qualificado',
      orcamento_id: 'orc-99',
      updated_at: '2026-12-02T10:00:00.000Z'
    };

    const config = { tempo_followup_proposta_horas: 48 };

    it('deve enviar follow-up após 48h quando orçamento ainda estiver aberto e bloquear se já concluído ou já enviado', () => {
      // Setup
      const agora30h = Date.parse('2026-12-03T16:00:00.000Z');
      const agora50h = Date.parse('2026-12-04T12:00:00.000Z');
      const jaEnviado = { ...baseQualificado, followup_proposta_enviado_em: '2026-12-04T12:00:00.000Z' };

      // Action
      const resCedo = avaliarAcaoFollowupProposta({
        atendimento: baseQualificado,
        orcamento: { id: 'orc-99', status: 'SOLICITADO' },
        config,
        agoraMs: agora30h
      });
      const resEnviar = avaliarAcaoFollowupProposta({
        atendimento: baseQualificado,
        orcamento: { id: 'orc-99', status: 'SOLICITADO' },
        config,
        agoraMs: agora50h
      });
      const resFechado = avaliarAcaoFollowupProposta({
        atendimento: baseQualificado,
        orcamento: { id: 'orc-99', status: 'CONCLUIDO' },
        config,
        agoraMs: agora50h
      });
      const resDuplicado = avaliarAcaoFollowupProposta({
        atendimento: jaEnviado,
        orcamento: { id: 'orc-99', status: 'SOLICITADO' },
        config,
        agoraMs: agora50h
      });

      // Assert
      expect(resCedo.acao).toBe('nenhuma');
      expect(resEnviar.acao).toBe('enviar_followup');
      expect(resEnviar.mensagem).toContain('Rafael');
      expect(resEnviar.mensagem).toContain('Orlando');
      expect(resFechado.acao).toBe('nenhuma');
      expect(resDuplicado.acao).toBe('nenhuma');
    });
  });

  describe('B1 — deduplicarAtendimentosPorTelefone (anti-spam)', () => {
    it('deve manter apenas o atendimento mais recente por telefone e marcar os antigos repetidos como duplicados', () => {
      // Setup
      const lista = [
        { id: 't1', identificador_cliente: '5511999998888', updated_at: '2026-12-03T14:00:00Z' },
        { id: 't2', identificador_cliente: '5511999998888', updated_at: '2026-12-03T14:10:00Z' },
        { id: 't3', identificador_cliente: '11999998888', updated_at: '2026-12-03T14:20:00Z' },
        { id: 't4', identificador_cliente: '5511999998888', updated_at: '2026-12-03T14:30:00Z' },
        { id: 'outro', identificador_cliente: '5511977776666', updated_at: '2026-12-03T14:05:00Z' }
      ];

      // Action
      const res = deduplicarAtendimentosPorTelefone(lista);

      // Assert
      expect(res.principais.map(x => x.id)).toEqual(['t4', 'outro']);
      expect(res.duplicados.map(x => x.id)).toEqual(['t3', 't2', 't1']);
    });
  });
});
