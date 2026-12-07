import {
  CLAUDIA_CONFIG_PADRAO,
  ClaudiaConfigService
} from '../../services/claudiaConfigService';
import { ClaudiaHandoffService } from '../../services/claudiaHandoffService';
import { showCustomAlert } from '../../services/dialog';
import {
  ClaudiaConfig,
  ClaudiaDepartamentoDigisac,
  ClaudiaModoOperacao,
  ClaudiaModoTravaPosHandoff,
  ClaudiaNivelEmojis,
  ClaudiaRegimeHorario,
  ClaudiaRegraAbandono,
  ClaudiaRegraDistribuicao,
  ClaudiaSimulacaoEstado,
  ClaudiaTomDeVoz
} from '../../types';
import { escapeHtml } from '../../utils/textHelper';

export class ClaudiaConfigTabView {
  private config: ClaudiaConfig = { ...CLAUDIA_CONFIG_PADRAO };
  private simulacao: ClaudiaSimulacaoEstado = ClaudiaConfigService.criarEstadoInicialSimulacao(CLAUDIA_CONFIG_PADRAO);
  private usuarioId: string = '';
  private digisacDomain: string = '';
  private digisacToken: string = '';
  private departamentosDigisac: ClaudiaDepartamentoDigisac[] = [];
  private carregado: boolean = false;
  private erroSchema: string | null = null;
  private modoMotorPlayground: 'local' | 'ia_real' = 'local';
  private carregandoIA: boolean = false;
  private erroIA: string | null = null;
  private ultimoModeloIA: string = 'gemini-3.5-flash-lite';
  private tokensSessaoIA: number = 0;
  private custoSessaoUsdIA: number = 0;
  private onRequestReRender: () => void;

  constructor(onRequestReRender: () => void) {
    this.onRequestReRender = onRequestReRender;
  }

  public async carregar(usuarioId: string, digisacCreds?: { domain?: string; token?: string }): Promise<void> {
    this.usuarioId = usuarioId;
    if (digisacCreds) {
      this.digisacDomain = digisacCreds.domain || '';
      this.digisacToken = digisacCreds.token || '';
    }
    if (this.carregado) return;
    try {
      this.config = await ClaudiaConfigService.obterConfiguracao();
      this.simulacao = ClaudiaConfigService.criarEstadoInicialSimulacao(this.config);
      this.erroSchema = null;
      this.carregado = true;
    } catch (err: any) {
      this.erroSchema = err?.message || 'Tabela public.claudia_config não encontrada ou inacessível.';
      this.carregado = true;
    }
  }

  public render(): string {
    const c = this.config;

    const statusBadge =
      c.modo_operacao === 'producao'
        ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">🟢 PRODUÇÃO ATIVA</span>`
        : c.modo_operacao === 'homologacao_whitelist'
        ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">🧪 MODO HOMOLOGAÇÃO (WHITELIST)</span>`
        : `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800">🔴 DESLIGADA (KILL SWITCH)</span>`;

    return `
      <div class="space-y-6 animate-fade-in">
        ${this.erroSchema ? `
          <div class="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs space-y-1">
            <strong class="block font-black">⚠️ Schema de Banco Pendente para a Claudia™</strong>
            <p>${escapeHtml(this.erroSchema)} Execute a migration <code>20261130_claudia_triagem_autonoma.sql</code> no SQL Editor do Supabase antes de salvar as configurações.</p>
          </div>
        ` : ''}

        <!-- Cabeçalho da Central de Comando -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="flex items-start gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/70 flex items-center justify-center text-2xl shrink-0">
              🤖
            </div>
            <div>
              <div class="flex items-center gap-2.5 flex-wrap">
                <h2 class="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight">PaxFlow Claudia™ — Triagem Autônoma</h2>
                ${statusBadge}
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Central de governança da concierge virtual: controle de ativação, testes direcionados por Whitelist, tom de fala, limites de tokens e guardrails.
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2.5 flex-wrap shrink-0">
            <a href="#claudia-playground-section" id="btn-ir-playground-claudia" class="h-[42px] px-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center gap-1.5 hover:bg-indigo-100 transition cursor-pointer">
              <span>🧪</span> Testar no Playground
            </a>
            <button type="button" id="btn-salvar-claudia-config" class="h-[42px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/15 transition active:scale-95 cursor-pointer flex items-center gap-1.5">
              <span>💾</span> Salvar Configurações
            </button>
          </div>
        </div>

        <!-- BLOCO 1: Controle Mestre (Modo de Operação, Canais & Horários) -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🔘</span> 1. Controle Mestre, Canais & Janela de Atuação
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defina quem a Claudia pode atender e em quais canais ela está autorizada a responder.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            ${this.renderCardModo('desligada', '🔴 Desligada', 'Kill Switch geral. Nenhuma mensagem externa é respondida; apenas o Simulador interno funciona.', c.modo_operacao)}
            ${this.renderCardModo('homologacao_whitelist', '🧪 Homologação (Whitelist)', 'Responde SOMENTE aos números e @perfis da lista de testes. 100% dos clientes reais são ignorados.', c.modo_operacao)}
            ${this.renderCardModo('producao', '🟢 Produção', 'Ativa para todos os novos leads de vendas nos canais habilitados abaixo.', c.modo_operacao)}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            ${this.renderSwitch('claudia-canal-whatsapp', 'WhatsApp (Digisac)', c.canal_whatsapp_ativo)}
            ${this.renderSwitch('claudia-canal-insta-dm', 'Instagram Direct (DM)', c.canal_instagram_dm_ativo)}
            ${this.renderSwitch('claudia-canal-insta-com', 'Comentários Instagram', c.canal_instagram_comentarios_ativo)}
            ${this.renderSwitch('claudia-transcricao-audio', 'Ouvir Áudios (Multimodal)', c.transcricao_audio_ativa)}
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Regime de Horário</label>
              <select id="claudia-regime-horario" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                <option value="24x7" ${c.regime_horario === '24x7' ? 'selected' : ''}>24 horas / 7 dias (Sempre ativa)</option>
                <option value="apenas_fora_expediente" ${c.regime_horario === 'apenas_fora_expediente' ? 'selected' : ''}>Apenas Fora do Horário Comercial (Plantão)</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Início do Expediente Humano</label>
              <input type="time" id="claudia-hora-inicio" value="${escapeHtml((c.horario_expediente_inicio || '08:30').slice(0, 5))}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Fim do Expediente Humano</label>
              <input type="time" id="claudia-hora-fim" value="${escapeHtml((c.horario_expediente_fim || '18:30').slice(0, 5))}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200" />
            </div>
          </div>
        </section>

        <!-- BLOCO 2: Whitelist de Testes Direcionados -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🧪</span> 2. Whitelist de Testes Direcionados (Isolamento Seguro)
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enquanto o Modo de Operação estiver em <strong>Homologação (Whitelist)</strong>, apenas os contatos abaixo interagem com a Claudia no WhatsApp/Instagram reais.
            </p>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div class="space-y-2.5">
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400">Telefones de Teste (WhatsApp E.164)</label>
              <div class="flex items-end gap-2">
                <input type="text" id="claudia-input-whitelist-tel" placeholder="Ex: 11999998888" class="flex-1 h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
                <button type="button" id="claudia-btn-add-tel" class="h-[42px] px-4 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-700 cursor-pointer shrink-0">+ Adicionar</button>
              </div>
              <div id="claudia-lista-whitelist-tel" class="flex flex-wrap gap-2 pt-1">
                ${this.renderListaTags(c.whitelist_telefones, 'whitelist-tel', 'Nenhum telefone na whitelist')}
              </div>
            </div>

            <div class="space-y-2.5">
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400">Perfis de Teste (Instagram @usuario)</label>
              <div class="flex items-end gap-2">
                <input type="text" id="claudia-input-whitelist-insta" placeholder="Ex: @gestor_agencia" class="flex-1 h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
                <button type="button" id="claudia-btn-add-insta" class="h-[42px] px-4 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-700 cursor-pointer shrink-0">+ Adicionar</button>
              </div>
              <div id="claudia-lista-whitelist-insta" class="flex flex-wrap gap-2 pt-1">
                ${this.renderListaTags(c.whitelist_instagram, 'whitelist-insta', 'Nenhum @perfil na whitelist')}
              </div>
            </div>
          </div>

          <div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="space-y-1 flex-1">
              ${this.renderSwitch(
                'claudia-whitelist-ignorar-travas',
                '🔓 Liberar números da Whitelist para testes (ignorar viagem ativa, consultor atribuído e cooldown)',
                c.whitelist_ignorar_travas_teste
              )}
              <p class="text-[11px] text-slate-500 dark:text-slate-400 pl-1">
                Atua apenas no modo <strong>Homologação (Whitelist)</strong> para você testar no seu celular mesmo com viagem ativa ou atendente no Digisac. Nunca afeta clientes reais.
              </p>
            </div>
            <button type="button" id="btn-claudia-liberar-whitelist" class="h-[42px] px-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-black hover:bg-amber-100 transition cursor-pointer shrink-0">
              🔄 Liberar Sessões da Whitelist
            </button>
          </div>
        </section>

        <!-- BLOCO 3: Tom de Fala, Personalidade & Mensagens -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🎙️</span> 3. Tom de Fala, Personalidade & Templates
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ajuste a identidade verbal da assistente. Variáveis suportadas: <code>{nome}</code>, <code>{consultor}</code> e <code>{destino}</code>.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Nome da Assistente</label>
              <input type="text" id="claudia-nome-assistente" value="${escapeHtml(c.nome_assistente)}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Estilo de Tom de Voz</label>
              <select id="claudia-tom-voz" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold">
                <option value="acolhedor" ${c.tom_de_voz === 'acolhedor' ? 'selected' : ''}>Acolhedor & Descontraído (Lazer/Família)</option>
                <option value="consultivo_executivo" ${c.tom_de_voz === 'consultivo_executivo' ? 'selected' : ''}>Consultivo & Executivo (Objetivo)</option>
                <option value="concierge_luxury" ${c.tom_de_voz === 'concierge_luxury' ? 'selected' : ''}>Concierge Luxury (Alta Renda / VIP)</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Densidade de Emojis</label>
              <select id="claudia-nivel-emojis" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold">
                <option value="nenhum" ${c.nivel_emojis === 'nenhum' ? 'selected' : ''}>Nenhum emoji</option>
                <option value="moderado" ${c.nivel_emojis === 'moderado' ? 'selected' : ''}>Moderado (Recomendado)</option>
                <option value="expressivo" ${c.nivel_emojis === 'expressivo' ? 'selected' : ''}>Expressivo</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Mensagem de Boas-Vindas</label>
              <textarea id="claudia-msg-boas-vindas" rows="2" class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium">${escapeHtml(c.msg_boas_vindas)}</textarea>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Passagem Comercial (Warm Handoff)</label>
              <textarea id="claudia-msg-handoff-comercial" rows="2" class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium">${escapeHtml(c.msg_handoff_comercial)}</textarea>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Passagem Pós-Venda / Suporte</label>
              <textarea id="claudia-msg-handoff-pos-venda" rows="2" class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium">${escapeHtml(c.msg_handoff_pos_venda)}</textarea>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Encerramento Fora de Expediente</label>
              <textarea id="claudia-msg-fora-expediente" rows="2" class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium">${escapeHtml(c.msg_fora_expediente)}</textarea>
            </div>
          </div>

          <div>
            <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Instruções Extras da Agência (Sazonais / Campanhas)</label>
            <textarea id="claudia-instrucoes-extras" rows="2" placeholder="Ex: Estamos com bloqueios exclusivos para Gramado no inverno; sempre pergunte a cidade de origem do embarque." class="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium">${escapeHtml(c.instrucoes_extras_prompt || '')}</textarea>
          </div>
        </section>

        <!-- BLOCO 4: Limites Operacionais & Controle de Tokens -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🎚️</span> 4. Limites Operacionais & Proteção de Consumo (Tokens)
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Evita loops infinitos com clientes e mantém o custo de IA estritamente previsível.
            </p>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Máx. Turnos / Lead</label>
              <input type="number" min="2" max="20" id="claudia-max-turnos" value="${c.max_turnos_triagem}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Janela Memória (Msgs)</label>
              <input type="number" min="2" max="20" id="claudia-janela-contexto" value="${c.janela_contexto_mensagens}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Teto Diário Leads</label>
              <input type="number" min="1" max="5000" id="claudia-limite-diario" value="${c.limite_diario_atendimentos}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Lembrete (Min)</label>
              <input type="number" min="15" max="1440" id="claudia-lembrete-min" value="${c.tempo_lembrete_abandono_min}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Arquivar (Horas)</label>
              <input type="number" min="1" max="168" id="claudia-arquivar-horas" value="${c.tempo_arquivar_abandono_horas}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Follow-up (Horas)</label>
              <input type="number" min="1" max="240" id="claudia-followup-horas" value="${c.tempo_followup_proposta_horas}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
            </div>
          </div>
        </section>

        <!-- BLOCO 5: Guardrails, Gatilhos Humanos & Produtos Não Operados -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🛡️</span> 5. Guardrails & Travas de Segurança Comercial
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Regras obrigatórias de proteção contra alucinação de preços, interferência em pós-venda e desperdício de fila.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${this.renderSwitch('claudia-gr-budget', 'Proibir perguntar Orçamento / Budget na triagem', c.guardrail_proibir_perguntar_budget)}
            ${this.renderSwitch('claudia-gr-precos', 'Proibir inventar ou estimar preços/tarifas', c.guardrail_proibir_estimar_precos)}
            ${this.renderSwitch('claudia-gr-viagem-ativa', 'Bloquear IA para clientes com viagem ativa', c.guardrail_bloquear_viagem_ativa)}
            ${this.renderSwitch('claudia-gr-pos-venda', 'Detectar Pós-Venda e transferir direto p/ Suporte', c.guardrail_detectar_pos_venda)}
            ${this.renderSwitch('claudia-gr-multi-dest', 'Desmembrar múltiplos destinos em cards separados', c.guardrail_desmembrar_multiplos_destinos)}
            ${this.renderSwitch('claudia-gr-risk-score', 'Checagem documental pré-venda (Risk Score™)', c.guardrail_checagem_documental_risk_score)}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div class="space-y-2.5">
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400">Palavras-Gatilho de Transbordo Humano Imediato</label>
              <div class="flex items-end gap-2">
                <input type="text" id="claudia-input-gatilho" placeholder="Ex: gerente, ouvidoria..." class="flex-1 h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
                <button type="button" id="claudia-btn-add-gatilho" class="h-[42px] px-4 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0">+ Gatilho</button>
              </div>
              <div class="flex flex-wrap gap-2 pt-1">
                ${this.renderListaTags(c.palavras_gatilho_humano, 'gatilho', 'Nenhum gatilho')}
              </div>
            </div>

            <div class="space-y-2.5">
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400">Produtos / Serviços NÃO Operados pela Agência</label>
              <div class="flex items-end gap-2">
                <input type="text" id="claudia-input-nao-operado" placeholder="Ex: excursão escolar..." class="flex-1 h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
                <button type="button" id="claudia-btn-add-nao-operado" class="h-[42px] px-4 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer shrink-0">+ Restrição</button>
              </div>
              <div class="flex flex-wrap gap-2 pt-1">
                ${this.renderListaTags(c.produtos_nao_operados, 'nao-operado', 'Nenhuma restrição')}
              </div>
            </div>
          </div>
        </section>

        <!-- BLOCO 6: Vínculo de Filas Digisac & Distribuição -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>🔗</span> 6. Distribuição de Leads & Vínculo de Filas (Digisac)
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defina como os orçamentos qualificados caem no PaxFlow e os IDs dos departamentos no Digisac (vinculados na Fase 2).
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Estratégia de Distribuição de Leads</label>
              <select id="claudia-regra-distribuicao" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold">
                <option value="roleta_escala" ${c.regra_distribuicao === 'roleta_escala' ? 'selected' : ''}>Roleta Balanceada (Escala Ativa do Dia)</option>
                <option value="mesa_unica" ${c.regra_distribuicao === 'mesa_unica' ? 'selected' : ''}>Mesa Única (Fila Aberta com tag LeadBot)</option>
                <option value="especialista_destino" ${c.regra_distribuicao === 'especialista_destino' ? 'selected' : ''}>Especialistas por Destino</option>
                <option value="fila_gestor" ${c.regra_distribuicao === 'fila_gestor' ? 'selected' : ''}>Fila do Gestor (Aprovação Manual)</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Tratamento de Abandono na Triagem</label>
              <select id="claudia-regra-abandono" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold">
                <option value="silencioso" ${c.regra_abandono === 'silencioso' ? 'selected' : ''}>Padrão Silencioso (1 lembrete + arquivar sem poluir Kanban)</option>
                <option value="criar_lead_incompleto" ${c.regra_abandono === 'criar_lead_incompleto' ? 'selected' : ''}>Criar Lead Incompleto no Kanban (⚠️ Resgate)</option>
              </select>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span class="text-xs text-slate-500 dark:text-slate-400">
              ${this.departamentosDigisac.length > 0 ? `✅ <strong>${this.departamentosDigisac.length}</strong> departamento(s) carregado(s) do Digisac.` : 'Clique para puxar automaticamente as filas cadastradas no painel do Digisac.'}
            </span>
            <button type="button" id="btn-claudia-sync-digisac" class="h-[42px] px-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold text-xs hover:bg-indigo-100 transition cursor-pointer shrink-0 flex items-center gap-1.5">
              <span>🔍</span> Sincronizar Filas do Digisac
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            ${this.renderCampoFilaDigisac('claudia-dep-triagem', 'ID Fila Entrada / Triagem IA', c.digisac_departamento_triagem_id || '')}
            ${this.renderCampoFilaDigisac('claudia-dep-vendas', 'ID Fila Comercial / Vendas', c.digisac_departamento_vendas_id || '')}
            ${this.renderCampoFilaDigisac('claudia-dep-posvenda', 'ID Fila Pós-Venda / Suporte', c.digisac_departamento_pos_venda_id || '')}
          </div>

          <!-- Proteção Pós-Transferência (Evitar Reinício de Conversa) -->
          <div class="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <h4 class="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-1.5">
                <span>🔇</span> Proteção Pós-Transferência (Evitar Reinício de Conversa)
              </h4>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Define como a Claudia reage se o cliente mandar outra mensagem após a transferência (ex.: <em>"Ok, obrigado"</em> ou <em>"Qual é o prazo?"</em>).
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button type="button" data-claudia-trava="desligado" class="btn-claudia-trava-handoff text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                c.modo_trava_pos_handoff === 'desligado'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-slate-300'
              }">
                <div class="text-xs font-black text-slate-800 dark:text-slate-100">⚪ Desligado</div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Sem trava extra após transferência. Bloqueia apenas mensagens no mesmo ticket; se o Digisac gerar novo ticket, a Claudia volta a responder.
                </p>
              </button>

              <button type="button" data-claudia-trava="cooldown_telefone" class="btn-claudia-trava-handoff text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                c.modo_trava_pos_handoff === 'cooldown_telefone'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-slate-300'
              }">
                <div class="text-xs font-black text-slate-800 dark:text-slate-100">⏳ Janela de Silêncio (Cooldown)</div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Após transferir, a Claudia fica em silêncio para esse telefone durante o período configurado abaixo — mesmo que o Digisac troque o ticket.
                </p>
              </button>

              <button type="button" data-claudia-trava="trava_departamento" class="btn-claudia-trava-handoff text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                c.modo_trava_pos_handoff === 'trava_departamento'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-slate-300'
              }">
                <div class="text-xs font-black text-slate-800 dark:text-slate-100">🏢 Trava por Departamento</div>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Enquanto o chamado estiver em Vendas ou Pós-Venda no Digisac, a Claudia não responde. Quando encerrar ou voltar à Triagem, ela volta a atender.
                </p>
              </button>
            </div>

            ${
              c.modo_trava_pos_handoff === 'cooldown_telefone'
                ? `<div class="max-w-xs pt-1">
                    <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Duração da Janela de Silêncio (Horas)</label>
                    <input type="number" min="1" max="168" id="claudia-cooldown-handoff-horas" value="${c.cooldown_pos_handoff_horas}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black text-center" />
                  </div>`
                : ''
            }
          </div>
        </section>

        <!-- PLAYGROUND / SIMULADOR INTERNO -->
        <section id="claudia-playground-section" class="bg-white dark:bg-slate-900 border-2 border-indigo-200/80 dark:border-indigo-900/70 rounded-2xl p-6 shadow-sm space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 class="text-sm font-black text-indigo-700 dark:text-indigo-300 uppercase tracking-wide flex items-center gap-2">
                <span>🧪</span> Playground Interno — Simulador da Claudia (Zero Risco)
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Teste o tom de voz, extração de JSON, guardrails e criação de card no Kanban sem acionar o WhatsApp real.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <div class="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1 gap-1">
                <button type="button" id="btn-claudia-motor-local" class="h-[34px] px-3 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  this.modoMotorPlayground === 'local'
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }">🧪 Simulador Local (Grátis)</button>
                <button type="button" id="btn-claudia-motor-ia" class="h-[34px] px-3 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  this.modoMotorPlayground === 'ia_real'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }">✨ IA Real (Gemini)</button>
              </div>
              <button type="button" id="claudia-sim-reset" class="h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold hover:bg-slate-100 cursor-pointer shrink-0">
                🔄 Reiniciar Conversa
              </button>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button type="button" data-cenario="Olá! Quero cotar uma viagem de casal para Cancun em julho com meu marido, sou a Mariana." class="btn-claudia-cenario px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer">✈️ Casal para Cancun</button>
            <button type="button" data-cenario="Oi, me chamo Rafael! Quero comparar valores entre Gramado e Maceió para outubro, 2 adultos e 1 criança de 6 anos." class="btn-claudia-cenario px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer">🔀 2 Destinos (Gramado e Maceió)</button>
            <button type="button" data-cenario="Quanto custa um pacote para Orlando em dezembro?" class="btn-claudia-cenario px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold hover:bg-amber-100 cursor-pointer">💰 Testar Guardrail de Preço</button>
            <button type="button" data-cenario="Preciso fazer check-in e pegar meu voucher do voo de amanhã" class="btn-claudia-cenario px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold hover:bg-rose-100 cursor-pointer">🛟 Testar Pós-Venda</button>
            <button type="button" data-cenario="Quero falar com um atendente humano agora" class="btn-claudia-cenario px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold hover:bg-rose-100 cursor-pointer">🙋 Testar Gatilho Humano</button>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <!-- Chat do Simulador -->
            <div class="lg:col-span-7 flex flex-col border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/70 dark:bg-slate-950/50">
              <div class="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                <span class="text-slate-700 dark:text-slate-200">Status: <strong class="uppercase text-indigo-600 dark:text-indigo-400">${escapeHtml(this.simulacao.status)}</strong></span>
                <div class="flex items-center gap-3">
                  ${
                    this.modoMotorPlayground === 'ia_real'
                      ? `<span class="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 text-[10px]">✨ ${escapeHtml(this.ultimoModeloIA)} · ${this.tokensSessaoIA} tokens · ~US$ ${this.custoSessaoUsdIA.toFixed(5)}</span>`
                      : ''
                  }
                  <span class="text-slate-500">Turnos: <strong>${this.simulacao.turnos_ia_count} / ${c.max_turnos_triagem}</strong></span>
                </div>
              </div>

              ${
                this.erroIA
                  ? `<div class="mx-4 mt-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                      <div class="flex items-center justify-between gap-2">
                        <strong class="font-bold">⚠️ Falha na IA Real (claudia-ai)</strong>
                        <button type="button" id="btn-claudia-copiar-erro" class="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-200 text-[11px] font-bold transition cursor-pointer shrink-0">
                          📋 Copiar erro
                        </button>
                      </div>
                      <pre class="mt-2 text-[11px] font-mono whitespace-pre-wrap break-all select-text max-h-64 overflow-y-auto custom-scrollbar bg-white/70 dark:bg-slate-950/60 p-2.5 rounded-lg border border-rose-200/80 dark:border-rose-900">${escapeHtml(this.erroIA)}</pre>
                    </div>`
                  : ''
              }

              <div id="claudia-sim-mensagens" class="p-4 space-y-3 h-72 overflow-y-auto custom-scrollbar">
                ${this.simulacao.historico_mensagens.map(m => {
                  const ehCliente = m.autor === 'cliente';
                  const ehSistema = m.autor === 'sistema';
                  return `
                    <div class="flex ${ehCliente ? 'justify-end' : 'justify-start'}">
                      <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                        ehCliente
                          ? 'bg-indigo-600 text-white rounded-br-sm'
                          : ehSistema
                          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-sm'
                      }">
                        ${m.guardrail ? `<span class="block text-[9px] font-black uppercase tracking-wider text-rose-500 dark:text-rose-400 mb-1">🛡️ ${escapeHtml(m.guardrail)}</span>` : ''}
                        <span>${escapeHtml(m.texto)}</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <form id="claudia-sim-form" class="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                <input type="text" id="claudia-sim-input" ${this.carregandoIA ? 'disabled' : ''} placeholder="Digite como se fosse o cliente no WhatsApp..." class="flex-1 h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium disabled:opacity-60" />
                <button type="submit" ${this.carregandoIA ? 'disabled' : ''} class="h-[42px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-600/15 transition active:scale-95 cursor-pointer shrink-0 disabled:opacity-60">
                  ${this.carregandoIA ? '⏳ Pensando...' : 'Enviar'}
                </button>
              </form>
            </div>

            <!-- Inspetor JSON em Tempo Real -->
            <div class="lg:col-span-5 flex flex-col justify-between border border-slate-200 dark:border-slate-800 rounded-2xl p-4 bg-slate-900 text-slate-100 space-y-3">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-black uppercase tracking-widest text-indigo-400">JSON Extraído em Tempo Real</span>
                  ${this.simulacao.ultimo_guardrail_acionado ? `<span class="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold border border-rose-500/40">${escapeHtml(this.simulacao.ultimo_guardrail_acionado)}</span>` : ''}
                </div>
                <pre class="text-[11px] font-mono text-emerald-300 bg-slate-950/90 p-3 rounded-xl overflow-x-auto max-h-60 custom-scrollbar">${escapeHtml(JSON.stringify(this.simulacao.dados_coletados, null, 2))}</pre>
              </div>

              <button type="button" id="claudia-sim-handoff-kanban" class="w-full h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2">
                <span>🚀</span> Simular Handoff no Kanban (Orçamento Teste)
              </button>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  private renderCardModo(
    modo: ClaudiaModoOperacao,
    titulo: string,
    desc: string,
    ativo: ClaudiaModoOperacao
  ): string {
    const selecionado = modo === ativo;
    return `
      <button type="button" data-claudia-modo="${modo}" class="btn-claudia-modo text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
        selecionado
          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 shadow-sm'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }">
        <strong class="block text-xs font-black text-slate-800 dark:text-slate-100">${titulo}</strong>
        <span class="block text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">${desc}</span>
      </button>
    `;
  }

  private renderSwitch(id: string, label: string, checked: boolean): string {
    return `
      <label for="${id}" class="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer select-none">
        <span class="text-xs font-bold text-slate-700 dark:text-slate-200">${label}</span>
        <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-indigo-600 rounded cursor-pointer shrink-0" />
      </label>
    `;
  }

  private renderCampoFilaDigisac(id: string, label: string, valorAtual: string): string {
    if (this.departamentosDigisac.length > 0) {
      return `
        <div>
          <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">${label}</label>
          <select id="${id}" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold">
            <option value="">Selecione a fila...</option>
            ${this.departamentosDigisac.map(d => `<option value="${escapeHtml(d.id)}" ${d.id === valorAtual ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
          </select>
        </div>
      `;
    }
    return `
      <div>
        <label class="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">${label}</label>
        <input type="text" id="${id}" value="${escapeHtml(valorAtual)}" placeholder="Sincronize ou cole o ID da fila" class="w-full h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
      </div>
    `;
  }

  private renderListaTags(lista: string[], tipo: string, vazioMsg: string): string {
    if (!lista || lista.length === 0) {
      return `<span class="text-[11px] text-slate-400 italic">${vazioMsg}</span>`;
    }
    return lista
      .map(
        (item, idx) => `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
        <span>${escapeHtml(item)}</span>
        <button type="button" data-tag-tipo="${tipo}" data-tag-idx="${idx}" class="btn-remover-claudia-tag text-slate-400 hover:text-rose-500 cursor-pointer font-black" title="Remover">✕</button>
      </span>
    `
      )
      .join('');
  }

  private lerCamposFormularioParaEstado(): void {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)?.value;
    const chk = (id: string) => Boolean((document.getElementById(id) as HTMLInputElement | null)?.checked);

    this.config.canal_whatsapp_ativo = chk('claudia-canal-whatsapp');
    this.config.canal_instagram_dm_ativo = chk('claudia-canal-insta-dm');
    this.config.canal_instagram_comentarios_ativo = chk('claudia-canal-insta-com');
    this.config.transcricao_audio_ativa = chk('claudia-transcricao-audio');
    this.config.whitelist_ignorar_travas_teste = chk('claudia-whitelist-ignorar-travas');

    this.config.regime_horario = (val('claudia-regime-horario') as ClaudiaRegimeHorario) || this.config.regime_horario;
    this.config.horario_expediente_inicio = val('claudia-hora-inicio') || this.config.horario_expediente_inicio;
    this.config.horario_expediente_fim = val('claudia-hora-fim') || this.config.horario_expediente_fim;

    this.config.nome_assistente = val('claudia-nome-assistente') || this.config.nome_assistente;
    this.config.tom_de_voz = (val('claudia-tom-voz') as ClaudiaTomDeVoz) || this.config.tom_de_voz;
    this.config.nivel_emojis = (val('claudia-nivel-emojis') as ClaudiaNivelEmojis) || this.config.nivel_emojis;
    this.config.msg_boas_vindas = val('claudia-msg-boas-vindas') ?? this.config.msg_boas_vindas;
    this.config.msg_handoff_comercial = val('claudia-msg-handoff-comercial') ?? this.config.msg_handoff_comercial;
    this.config.msg_handoff_pos_venda = val('claudia-msg-handoff-pos-venda') ?? this.config.msg_handoff_pos_venda;
    this.config.msg_fora_expediente = val('claudia-msg-fora-expediente') ?? this.config.msg_fora_expediente;
    this.config.instrucoes_extras_prompt = val('claudia-instrucoes-extras') ?? '';

    this.config.max_turnos_triagem = Number(val('claudia-max-turnos') || this.config.max_turnos_triagem);
    this.config.janela_contexto_mensagens = Number(val('claudia-janela-contexto') || this.config.janela_contexto_mensagens);
    this.config.limite_diario_atendimentos = Number(val('claudia-limite-diario') || this.config.limite_diario_atendimentos);
    this.config.tempo_lembrete_abandono_min = Number(val('claudia-lembrete-min') || this.config.tempo_lembrete_abandono_min);
    this.config.tempo_arquivar_abandono_horas = Number(val('claudia-arquivar-horas') || this.config.tempo_arquivar_abandono_horas);
    this.config.tempo_followup_proposta_horas = Number(val('claudia-followup-horas') || this.config.tempo_followup_proposta_horas);

    this.config.guardrail_proibir_perguntar_budget = chk('claudia-gr-budget');
    this.config.guardrail_proibir_estimar_precos = chk('claudia-gr-precos');
    this.config.guardrail_bloquear_viagem_ativa = chk('claudia-gr-viagem-ativa');
    this.config.guardrail_detectar_pos_venda = chk('claudia-gr-pos-venda');
    this.config.guardrail_desmembrar_multiplos_destinos = chk('claudia-gr-multi-dest');
    this.config.guardrail_checagem_documental_risk_score = chk('claudia-gr-risk-score');

    this.config.regra_distribuicao = (val('claudia-regra-distribuicao') as ClaudiaRegraDistribuicao) || this.config.regra_distribuicao;
    this.config.regra_abandono = (val('claudia-regra-abandono') as ClaudiaRegraAbandono) || this.config.regra_abandono;
    const cooldownHoras = val('claudia-cooldown-handoff-horas');
    if (cooldownHoras !== undefined) {
      this.config.cooldown_pos_handoff_horas = Math.max(1, Number(cooldownHoras || 24));
    }
    this.config.digisac_departamento_triagem_id = val('claudia-dep-triagem') ?? '';
    this.config.digisac_departamento_vendas_id = val('claudia-dep-vendas') ?? '';
    this.config.digisac_departamento_pos_venda_id = val('claudia-dep-posvenda') ?? '';
  }

  public setupEvents(): void {
    document.querySelectorAll('.btn-claudia-modo').forEach(btn => {
      btn.addEventListener('click', () => {
        this.lerCamposFormularioParaEstado();
        const novoModo = btn.getAttribute('data-claudia-modo') as ClaudiaModoOperacao | null;
        if (novoModo) {
          this.config.modo_operacao = novoModo;
          this.onRequestReRender();
        }
      });
    });

    document.querySelectorAll('.btn-claudia-trava-handoff').forEach(btn => {
      btn.addEventListener('click', () => {
        this.lerCamposFormularioParaEstado();
        const novaTrava = btn.getAttribute('data-claudia-trava') as ClaudiaModoTravaPosHandoff | null;
        if (novaTrava) {
          this.config.modo_trava_pos_handoff = novaTrava;
          this.onRequestReRender();
        }
      });
    });

    const addTag = (inputId: string, lista: string[], normalizar?: (v: string) => string) => {
      this.lerCamposFormularioParaEstado();
      const input = document.getElementById(inputId) as HTMLInputElement | null;
      const raw = input?.value?.trim() || '';
      if (!raw) return;
      const valor = normalizar ? normalizar(raw) : raw;
      if (valor && !lista.includes(valor)) {
        lista.push(valor);
      }
      this.onRequestReRender();
    };

    document.getElementById('claudia-btn-add-tel')?.addEventListener('click', () =>
      addTag('claudia-input-whitelist-tel', this.config.whitelist_telefones, v =>
        ClaudiaConfigService.normalizarTelefoneWhitelist(v)
      )
    );
    document.getElementById('btn-claudia-liberar-whitelist')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-claudia-liberar-whitelist') as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Liberando...';
      }
      const res = await ClaudiaConfigService.liberarSessoesTesteWhitelist();
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🔄 Liberar Sessões da Whitelist';
      }
      if (res.sucesso) {
        await showCustomAlert(
          `${res.registrosLiberados} sessão(ões) de teste liberada(s)! Os números da Whitelist já podem iniciar um novo atendimento limpo.`,
          'Whitelist Liberada'
        );
      } else {
        await showCustomAlert(res.erro || 'Erro ao liberar sessões da Whitelist.', 'Erro');
      }
    });
    document.getElementById('claudia-btn-add-insta')?.addEventListener('click', () =>
      addTag('claudia-input-whitelist-insta', this.config.whitelist_instagram, v =>
        ClaudiaConfigService.normalizarInstagramWhitelist(v)
      )
    );
    document.getElementById('claudia-btn-add-gatilho')?.addEventListener('click', () =>
      addTag('claudia-input-gatilho', this.config.palavras_gatilho_humano)
    );
    document.getElementById('claudia-btn-add-nao-operado')?.addEventListener('click', () =>
      addTag('claudia-input-nao-operado', this.config.produtos_nao_operados)
    );

    document.querySelectorAll('.btn-remover-claudia-tag').forEach(btn => {
      btn.addEventListener('click', () => {
        this.lerCamposFormularioParaEstado();
        const tipo = btn.getAttribute('data-tag-tipo');
        const idx = Number(btn.getAttribute('data-tag-idx'));
        if (tipo === 'whitelist-tel') this.config.whitelist_telefones.splice(idx, 1);
        if (tipo === 'whitelist-insta') this.config.whitelist_instagram.splice(idx, 1);
        if (tipo === 'gatilho') this.config.palavras_gatilho_humano.splice(idx, 1);
        if (tipo === 'nao-operado') this.config.produtos_nao_operados.splice(idx, 1);
        this.onRequestReRender();
      });
    });

    document.getElementById('btn-salvar-claudia-config')?.addEventListener('click', async () => {
      this.lerCamposFormularioParaEstado();
      const btn = document.getElementById('btn-salvar-claudia-config') as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Salvando...';
      }
      const res = await ClaudiaConfigService.salvarConfiguracao(this.config, this.usuarioId);
      if (res.sucesso && res.config) {
        this.config = res.config;
        this.erroSchema = null;
        await showCustomAlert('Configurações da Claudia™ salvas com sucesso no banco de dados!', 'Sucesso');
      } else {
        await showCustomAlert(res.erro || 'Não foi possível salvar as configurações.', 'Erro');
      }
      this.onRequestReRender();
    });

    document.getElementById('btn-claudia-copiar-erro')?.addEventListener('click', async () => {
      if (!this.erroIA) return;
      try {
        await navigator.clipboard.writeText(this.erroIA);
        const btn = document.getElementById('btn-claudia-copiar-erro');
        if (btn) {
          btn.textContent = '✅ Copiado!';
          setTimeout(() => {
            if (btn) btn.textContent = '📋 Copiar erro';
          }, 2000);
        }
      } catch (err) {
        console.warn('Falha ao copiar erro:', err);
      }
    });

    // Alternador de Motor do Playground (Simulador Local vs IA Real Gemini)
    document.getElementById('btn-claudia-motor-local')?.addEventListener('click', () => {
      this.lerCamposFormularioParaEstado();
      this.modoMotorPlayground = 'local';
      this.erroIA = null;
      this.onRequestReRender();
    });

    document.getElementById('btn-claudia-motor-ia')?.addEventListener('click', () => {
      this.lerCamposFormularioParaEstado();
      this.modoMotorPlayground = 'ia_real';
      this.erroIA = null;
      this.onRequestReRender();
    });

    // Eventos do Simulador Playground
    const enviarMensagemSim = async (texto: string) => {
      if (!texto.trim() || this.carregandoIA) return;
      this.lerCamposFormularioParaEstado();

      if (this.modoMotorPlayground === 'local') {
        this.simulacao = ClaudiaConfigService.processarMensagemSimulador({
          mensagem: texto,
          config: this.config,
          estadoAtual: this.simulacao
        });
        this.onRequestReRender();
        const box = document.getElementById('claudia-sim-mensagens');
        if (box) box.scrollTop = box.scrollHeight;
        return;
      }

      this.carregandoIA = true;
      this.erroIA = null;
      this.onRequestReRender();

      const res = await ClaudiaConfigService.processarMensagemComIA({
        mensagem: texto,
        config: this.config,
        estadoAtual: this.simulacao
      });

      this.carregandoIA = false;
      if (res.sucesso && res.estado) {
        this.simulacao = res.estado;
        if (res.meta) {
          this.ultimoModeloIA = res.meta.model || this.ultimoModeloIA;
          this.tokensSessaoIA += res.meta.totalTokens || 0;
          this.custoSessaoUsdIA += res.meta.custoEstimadoUsd || 0;
        }
      } else {
        this.erroIA = res.erro || 'Não foi possível obter resposta da Edge Function claudia-ai.';
      }

      this.onRequestReRender();
      const box = document.getElementById('claudia-sim-mensagens');
      if (box) box.scrollTop = box.scrollHeight;
    };

    document.getElementById('claudia-sim-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('claudia-sim-input') as HTMLInputElement | null;
      void enviarMensagemSim(input?.value || '');
    });

    document.querySelectorAll('.btn-claudia-cenario').forEach(btn => {
      btn.addEventListener('click', () => {
        const msg = btn.getAttribute('data-cenario') || '';
        this.lerCamposFormularioParaEstado();
        this.simulacao = ClaudiaConfigService.criarEstadoInicialSimulacao(this.config);
        this.erroIA = null;
        void enviarMensagemSim(msg);
      });
    });

    document.getElementById('claudia-sim-reset')?.addEventListener('click', () => {
      this.lerCamposFormularioParaEstado();
      this.simulacao = ClaudiaConfigService.criarEstadoInicialSimulacao(this.config);
      this.erroIA = null;
      this.tokensSessaoIA = 0;
      this.custoSessaoUsdIA = 0;
      this.onRequestReRender();
    });

    document.getElementById('claudia-sim-handoff-kanban')?.addEventListener('click', async () => {
      const res = await ClaudiaConfigService.simularHandoffNoKanban({
        estado: this.simulacao,
        config: this.config,
        consultorId: this.usuarioId
      });
      if (res.sucesso) {
        await showCustomAlert(
          `Simulação de Handoff concluída! ${res.orcamentosCriadosIds.length} orçamento(s) de teste criado(s) no Kanban.`,
          'Simulador Claudia™'
        );
      } else {
        await showCustomAlert(res.erro || 'Erro ao simular handoff no Kanban.', 'Erro');
      }
    });

    document.getElementById('btn-claudia-sync-digisac')?.addEventListener('click', async () => {
      this.lerCamposFormularioParaEstado();
      const btn = document.getElementById('btn-claudia-sync-digisac') as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Sincronizando...';
      }
      const res = await ClaudiaHandoffService.listarDepartamentosDigisac({
        domain: this.digisacDomain,
        token: this.digisacToken
      });
      if (res.sucesso) {
        this.departamentosDigisac = res.departamentos;
        await showCustomAlert(`${res.departamentos.length} departamento(s) sincronizado(s) com sucesso do Digisac!`, 'Digisac Sincronizado');
      } else {
        await showCustomAlert(res.erro || 'Não foi possível listar departamentos do Digisac.', 'Atenção');
      }
      this.onRequestReRender();
    });
  }
}
