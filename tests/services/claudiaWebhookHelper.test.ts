import { describe, it, expect } from 'vitest';
import {
  normalizarTelefoneDigisac,
  telefoneEstaNaWhitelist,
  classificarEventoDigisac,
  estaDentroDoExpedienteBr,
  filtrarUsuariosOnlineDigisac,
  selecionarConsultorOnlineDigisac,
  avaliarTravaPosHandoff,
  deveIgnorarPorAtendenteAtribuido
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

  it('filtrarUsuariosOnlineDigisac deve retornar apenas usuários ativos online no departamento de Vendas', () => {
    // Setup
    const deptVendas = 'dep-consultores';
    const deptOp = 'dep-operacional';
    const usuariosDigisac = [
      { id: 'u1', name: 'Guto', email: 'guto@agaxtur.com.br', status: 'online', departments: [{ id: deptVendas }] },
      { id: 'u2', name: 'Rafael', email: 'rafael@agaxtur.com.br', status: 'offline', clientsStatus: { web: 'offline', app: 'offline' }, departments: [{ id: deptVendas }] },
      { id: 'u3', name: 'Operacional', email: 'op@agaxtur.com.br', status: 'online', departments: [{ id: deptOp }] },
      { id: 'u4', name: 'Arquivado', email: 'arq@agaxtur.com.br', status: 'online', archivedAt: '2026-01-01', departments: [{ id: deptVendas }] }
    ];

    // Action
    const onlineVendas = filtrarUsuariosOnlineDigisac(usuariosDigisac, deptVendas);

    // Assert
    expect(onlineVendas).toHaveLength(1);
    expect(onlineVendas[0].id).toBe('u1');
    expect(onlineVendas[0].name).toBe('Guto');
  });

  it('selecionarConsultorOnlineDigisac deve ignorar consultor VIP offline e distribuir via roleta apenas entre usuários online no Digisac', () => {
    // Setup
    const digisacOnline = [
      { id: 'dig-guto', name: 'Guto Brassaroto', email: 'atendimento2@agaxtur.com.br', status: 'online', departmentIds: ['dep-consultores'] },
      { id: 'dig-maria', name: 'Maria Carvalho', email: 'atendimento1@agaxtur.com.br', status: 'online', departmentIds: ['dep-consultores'] }
    ];
    const perfisPaxflow = [
      { id: 'pax-vip-off', nome: 'Rafael Sousa', email: 'atendimento4@agaxtur.com.br', role: 'consultor', participa_escala: true },
      { id: 'pax-guto', nome: 'Guto Brassaroto', email: 'atendimento2@agaxtur.com.br', role: 'consultor', participa_escala: true },
      { id: 'pax-maria', nome: 'Maria Carvalho', email: 'atendimento1@agaxtur.com.br', role: 'consultor', participa_escala: true }
    ];
    const nomesEscaladosHoje = new Set(['guto brassaroto', 'maria carvalho']);
    const contagemCarga = { 'pax-guto': 3, 'pax-maria': 1 };

    // Action
    const escolhido = selecionarConsultorOnlineDigisac({
      digisacOnline,
      perfisPaxflow,
      nomesEscaladosHoje,
      contagemCarga,
      consultorHistoricoId: 'pax-vip-off',
      regraDistribuicao: 'roleta_escala'
    });

    // Assert
    expect(escolhido.temOnline).toBe(true);
    expect(escolhido.consultorId).toBe('pax-maria');
    expect(escolhido.digisacUserId).toBe('dig-maria');
    expect(escolhido.nomeConsultor).toBe('Maria Carvalho');
  });

  it('selecionarConsultorOnlineDigisac deve retornar temOnline=false e digisacUserId=null quando ninguém estiver online no Digisac', () => {
    // Setup
    const perfisPaxflow = [
      { id: 'pax-guto', nome: 'Guto Brassaroto', email: 'atendimento2@agaxtur.com.br', role: 'consultor', participa_escala: true }
    ];

    // Action
    const escolhido = selecionarConsultorOnlineDigisac({
      digisacOnline: [],
      perfisPaxflow,
      nomesEscaladosHoje: new Set(['guto brassaroto']),
      contagemCarga: {},
      consultorHistoricoId: 'pax-guto',
      regraDistribuicao: 'roleta_escala'
    });

    // Assert
    expect(escolhido.temOnline).toBe(false);
    expect(escolhido.digisacUserId).toBeNull();
    expect(escolhido.consultorId).toBeNull();
  });

  it('avaliarTravaPosHandoff deve respeitar os 3 modos (desligado, cooldown_telefone e trava_departamento)', () => {
    // Setup
    const agoraMs = Date.parse('2026-12-04T15:00:00.000Z');
    const recente = { status: 'qualificado', updated_at: '2026-12-04T12:00:00.000Z' }; // 3h atrás
    const antigo = { status: 'qualificado', updated_at: '2026-12-02T10:00:00.000Z' }; // 53h atrás

    // Action
    const resDesligado = avaliarTravaPosHandoff({
      modo: 'desligado',
      cooldownHoras: 24,
      ultimoAtendimentoTelefone: recente,
      departamentosBloqueados: ['dep-vendas'],
      agoraMs
    });
    const resCooldownBloq = avaliarTravaPosHandoff({
      modo: 'cooldown_telefone',
      cooldownHoras: 24,
      ultimoAtendimentoTelefone: recente,
      departamentosBloqueados: [],
      agoraMs
    });
    const resCooldownLib = avaliarTravaPosHandoff({
      modo: 'cooldown_telefone',
      cooldownHoras: 24,
      ultimoAtendimentoTelefone: antigo,
      departamentosBloqueados: [],
      agoraMs
    });
    const resDeptoBloq = avaliarTravaPosHandoff({
      modo: 'trava_departamento',
      cooldownHoras: 24,
      departamentoTicketAtual: 'dep-vendas',
      departamentoTriagemId: 'dep-triagem',
      departamentosBloqueados: ['dep-vendas', 'dep-pos'],
      agoraMs
    });
    const resDeptoTriagem = avaliarTravaPosHandoff({
      modo: 'trava_departamento',
      cooldownHoras: 24,
      departamentoTicketAtual: 'dep-triagem',
      departamentoTriagemId: 'dep-triagem',
      departamentosBloqueados: ['dep-vendas', 'dep-pos'],
      agoraMs
    });

    // Assert
    expect(resDesligado.bloquear).toBe(false);
    expect(resCooldownBloq.bloquear).toBe(true);
    expect(resCooldownBloq.motivo).toBe('cooldown_pos_handoff_ativo');
    expect(resCooldownLib.bloquear).toBe(false);
    expect(resDeptoBloq.bloquear).toBe(true);
    expect(resDeptoBloq.motivo).toBe('trava_departamento_ativo');
    expect(resDeptoTriagem.bloquear).toBe(false);
  });

  it('deveIgnorarPorAtendenteAtribuido deve bloquear tickets já atribuídos a humanos em operação normal e liberar na Whitelist', () => {
    // Setup
    const ticketComHumano = 'user-digisac-123';
    const ticketAguardando = '';

    // Action
    const resNormalComHumano = deveIgnorarPorAtendenteAtribuido({
      ticketUserId: ticketComHumano,
      ehLiberadoTesteWhitelist: false
    });
    const resNormalAguardando = deveIgnorarPorAtendenteAtribuido({
      ticketUserId: ticketAguardando,
      ehLiberadoTesteWhitelist: false
    });
    const resWhitelistLiberado = deveIgnorarPorAtendenteAtribuido({
      ticketUserId: ticketComHumano,
      ehLiberadoTesteWhitelist: true
    });

    // Assert
    expect(resNormalComHumano.ignorar).toBe(true);
    expect(resNormalComHumano.motivo).toBe('ticket_ja_atribuido_a_humano');
    expect(resNormalAguardando.ignorar).toBe(false);
    expect(resWhitelistLiberado.ignorar).toBe(false);
  });
});
