import { describe, it, expect } from 'vitest';
import {
  normalizarTelefoneDigisac,
  telefoneEstaNaWhitelist,
  classificarEventoDigisac,
  estaDentroDoExpedienteBr
} from '../../src/utils/claudiaWebhookHelper';

describe('claudiaWebhookHelper (Testes Subcutâneos do Webhook Digisac)', () => {
  it('normalizarTelefoneDigisac e telefoneEstaNaWhitelist devem normalizar números BR e bloquear quem está fora da lista', () => {
    // Setup
    const whitelist = ['(11) 99999-8888', '5511977776666'];

    // Action
    const normSem55 = normalizarTelefoneDigisac('(11) 99999-8888');
    const autorizadoCom55 = telefoneEstaNaWhitelist('5511999998888', whitelist);
    const autorizadoSem55 = telefoneEstaNaWhitelist('11977776666', whitelist);
    const bloqueadoReal = telefoneEstaNaWhitelist('5511912345678', whitelist);

    // Assert
    expect(normSem55).toBe('5511999998888');
    expect(autorizadoCom55).toBe(true);
    expect(autorizadoSem55).toBe(true);
    expect(bloqueadoReal).toBe(false);
  });

  it('classificarEventoDigisac deve ignorar mensagens do próprio bot e detectar intervenção humana no mesmo usuário do token', () => {
    // Setup
    const payloadBot = {
      event: 'message.created',
      data: {
        contactId: 'c1',
        ticketId: 't1',
        isFromMe: true,
        origin: 'bot',
        text: 'Olá! Sou a Claudia.'
      }
    };
    const payloadHumano = {
      event: 'message.created',
      data: {
        contactId: 'c1',
        ticketId: 't1',
        isFromMe: true,
        origin: 'user',
        text: 'Oi, aqui é o consultor Bruno, assumi por aqui!'
      }
    };
    const payloadGrupo = {
      event: 'message.created',
      data: {
        contactId: 'c2',
        ticketId: 't2',
        isFromMe: false,
        isGroup: true,
        text: 'Mensagem em grupo'
      }
    };

    // Action
    const resBot = classificarEventoDigisac(payloadBot);
    const resHumano = classificarEventoDigisac(payloadHumano);
    const resGrupo = classificarEventoDigisac(payloadGrupo);

    // Assert
    expect(resBot.tipo).toBe('ignorar');
    expect(resBot.motivo).toBe('bot_message');
    expect(resHumano.tipo).toBe('intervencao_humana');
    expect(resHumano.ticketId).toBe('t1');
    expect(resGrupo.tipo).toBe('ignorar');
    expect(resGrupo.motivo).toBe('mensagem_de_grupo');
  });

  it('classificarEventoDigisac deve extrair corretamente mensagem de áudio (ptt) do cliente', () => {
    // Setup
    const payloadAudio = {
      event: 'message.created',
      data: {
        contactId: 'c-audio',
        ticketId: 't-audio',
        isFromMe: false,
        type: 'ptt',
        file: {
          url: 'https://agaxturibirapuera.digisac.app/media/audio123.ogg',
          mimetype: 'audio/ogg; codecs=opus'
        },
        contact: {
          name: 'Mariana',
          data: { number: '5511988887777' }
        }
      }
    };

    // Action
    const res = classificarEventoDigisac(payloadAudio);

    // Assert
    expect(res.tipo).toBe('mensagem_cliente');
    expect(res.isAudio).toBe(true);
    expect(res.mediaUrl).toContain('audio123.ogg');
    expect(res.mediaMimeType).toContain('audio/ogg');
    expect(res.telefonePayload).toBe('5511988887777');
    expect(res.nomePayload).toBe('Mariana');
  });

  it('estaDentroDoExpedienteBr deve distinguir horário comercial (UTC-3), plantão noturno e fim de semana', () => {
    // Setup (14:00 BRT = 17:00 UTC em quarta-feira; 21:00 BRT = 00:00 UTC; domingo 14:00 BRT)
    const quartaComercial = new Date('2026-12-02T17:00:00Z');
    const quartaNoite = new Date('2026-12-03T00:00:00Z');
    const domingoTarde = new Date('2026-12-06T17:00:00Z');

    // Action
    const emExpediente = estaDentroDoExpedienteBr(quartaComercial, '08:30', '18:30');
    const foraNoite = estaDentroDoExpedienteBr(quartaNoite, '08:30', '18:30');
    const foraDomingo = estaDentroDoExpedienteBr(domingoTarde, '08:30', '18:30');

    // Assert
    expect(emExpediente).toBe(true);
    expect(foraNoite).toBe(false);
    expect(foraDomingo).toBe(false);
  });
});
