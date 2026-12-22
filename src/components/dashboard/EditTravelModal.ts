import { supabase } from '../../services/supabase';
import { ContatosEmbarqueService } from '../../services/contatosEmbarqueService';
import { DestinosAutocomplete } from '../DestinosAutocomplete';
import { CommentsService } from '../../services/comments';
import { RiskScoreService } from '../../services/riskScoreService';
import { isRiskScoreEnabled, isUpsellEnabled } from '../../utils/featureFlags';
import { UpsellEngineService } from '../../services/upsellEngineService';
import { showCustomConfirm } from '../../services/dialog';
import { SendTemplateMessageModal } from './SendTemplateMessageModal';
import { renderHelpIcon } from '../../utils/helpHelper';
import { podeAcessarFinanceiro } from '../../utils/permissaoFinanceiro';
import { attachModalDismiss } from '../../utils/modalHelper';
import { parsePnrText } from '../../utils/pnrParser';
import { StudioExtractionService } from '../../services/studioExtractionService';import { ClienteDetalhesModal } from '../common/ClienteDetalhesModal';
import { RemarcacaoModal } from './RemarcacaoModal';
import { SolicitarReembolsoModal } from '../reembolsos/SolicitarReembolsoModal';
import { EditarReembolsoModal } from '../reembolsos/EditarReembolsoModal';
import { ReembolsosService, ReembolsoPendenteResumo } from '../../services/reembolsosService';
import {
  renderCurrencyInputHTML,
  renderDateInputHTML,
  setupFormValidation,
  formatCurrencyValue,
  formatMoney,
  attachCurrencyMask,
  formatBrDateToIso,
  parseDoubleBr,
  formatDateBr,
  validateDate
} from '../../utils/masks';
import {
  renderTimelineHTML,
  renderReembolsosTabHTML,
  renderNovoProdutoFormHTML,
  renderLateralEditorPaneHTML,
  renderTrechoRowHTML,
  obterTiposProdutoValidos
} from './DashboardTemplates';
import {
  isTipoRav,
  isTipoMarkup,
  calcularFinanceiroProduto,
  isLocBloqueadoPorEdicao
} from '../../utils/productFinancialHelper';
import { limparObservacoesTralha } from '../../services/anexosService';
import { renderIataDatalistHTML } from '../../utils/iataCatalog';

export interface EditTravelModalOptions {
  perfil: any;
  consultores: any[];
  tiposProduto: any[];
  viagens: any[];
  isFallbackMode: boolean;
  user: any;
  onUpdate: (viagemAtualizada?: any) => Promise<void>;
  showToast: (message: string, type: 'success' | 'error', err?: any) => void;
  checkSLA: (viagem: any) => { alert: boolean; type: string | null; text: string };
}

export class EditTravelModal {
  private options: EditTravelModalOptions;
  private tripId!: string;
  private selectedProductId: string | null = null;
  private selectedProductDirty: boolean = false;
  private destAutocomplete: DestinosAutocomplete | null = null;
  private locConferenciasMap: { [locKey: string]: boolean } = {};
  private currentLoadedViagem: any = null;
  private globalSettings: any = null;
  private currentActiveTab: 'detalhes' | 'produtos' | 'vouchers' | 'comentarios' | 'reembolsos' = 'detalhes';
  private expandedLocKeys: Set<string> = new Set<string>();
  private cachedFormasRecebimento: any[] | null = null;
  private cachedLocPagamentos: any[] | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;
  private mainFormDirty: boolean = false;
  private static activeStaticCleanup: (() => void) | null = null;

  constructor(options: EditTravelModalOptions) {
    this.options = options;
  }

  /**
   * Abre o modal buscando os dados atualizados da viagem de forma paralelizada (Promise.all)
   */
  public async open(tripId: string, activeTab: 'detalhes' | 'produtos' | 'vouchers' | 'comentarios' | 'reembolsos' = 'detalhes'): Promise<void> {
    this.tripId = tripId;
    this.currentActiveTab = activeTab;
    this.mainFormDirty = false;
    this.expandedLocKeys.clear();

    EditTravelModal.activeStaticCleanup?.();
    EditTravelModal.activeStaticCleanup = null;

    // Destruir autocompletes ativos antes de reabrir/re-renderizar
    if (this.destAutocomplete) {
      this.destAutocomplete.destroy();
      this.destAutocomplete = null;
    }
    const oldRows = document.querySelectorAll('.trecho-item-row');
    oldRows.forEach((row: any) => {
      if (row._autocompletes) {
        row._autocompletes.forEach((ac: any) => ac.destroy());
      }
    });

    try {
      const modalWidthClass = 'max-w-5xl lg:max-w-6xl xl:max-w-7xl';
      this.renderModalOverlay(modalWidthClass);

      const overlayLoadingEl = document.getElementById('modal-overlay');
      if (overlayLoadingEl) {
        this.modalDismissCleanup = attachModalDismiss({
          overlay: overlayLoadingEl,
          onClose: () => this.closeModal()
        });
        EditTravelModal.activeStaticCleanup = () => this.closeModal();
      }
      
      const modalContent = document.getElementById('modal-content-container');
      if (!modalContent) return;

      modalContent.innerHTML = `
        <div class="p-8 text-center text-slate-500 text-sm font-semibold flex flex-col items-center justify-center gap-3">
          <div class="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Carregando dados da viagem...</span>
        </div>
      `;

      // 1. DISPARO PARALELO DAS CONSULTAS PRIMÁRIAS
      const globalSettingsPromise = (!this.globalSettings && !this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase.from('global_settings').select('*').limit(1).maybeSingle();
              return data || null;
            } catch {
              return null;
            }
          })()
        : Promise.resolve(this.globalSettings);

      const viagemPromise = (!this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('viagens')
                .select('*, cliente:clientes(*), reembolsos(*, produto:produtos_viagem(*)), produtos:produtos_viagem(*), destino_ref:destinos(*)')
                .eq('id', tripId)
                .maybeSingle();
              return data || null;
            } catch {
              return null;
            }
          })()
        : Promise.resolve((this.options.viagens || []).find(v => v.id === tripId));

      const locConfsPromise = (!this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('loc_conferencias')
                .select('codigo_localizador, conferido')
                .eq('viagem_id', tripId);
              return data || [];
            } catch {
              return [];
            }
          })()
        : Promise.resolve([]);

      const formasPromise = (!this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('formas_recebimento')
                .select('*')
                .eq('ativo', true);
              return data || [];
            } catch {
              return [];
            }
          })()
        : Promise.resolve([]);

      const locPagsPromise = (!this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('loc_pagamentos')
                .select('*, formas_recebimento(*)')
                .eq('viagem_id', tripId);
              return data || [];
            } catch {
              return [];
            }
          })()
        : Promise.resolve([]);

      const tiposProdutoPromise = (!this.options.tiposProduto || this.options.tiposProduto.length === 0)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('tipos_produto')
                .select('*')
                .order('nome', { ascending: true });
              return data || [];
            } catch {
              return [];
            }
          })()
        : Promise.resolve(this.options.tiposProduto);

      const [sData, viagemRaw, confData, formasData, pagsData, tiposData] = await Promise.all([
        globalSettingsPromise,
        viagemPromise,
        locConfsPromise,
        formasPromise,
        locPagsPromise,
        tiposProdutoPromise
      ]);

      if (tiposData && tiposData.length > 0) {
        this.options.tiposProduto = tiposData;
      }
      this.options.tiposProduto = obterTiposProdutoValidos(this.options.tiposProduto);

      if (sData) this.globalSettings = sData;
      this.cachedFormasRecebimento = formasData;
      this.cachedLocPagamentos = pagsData;

      this.locConferenciasMap = {};
      if (Array.isArray(confData)) {
        confData.forEach((row: any) => {
          if (row.codigo_localizador) {
            this.locConferenciasMap[row.codigo_localizador.trim().toUpperCase()] = row.conferido;
          }
        });
      }

      let viagem = viagemRaw;
      if (!viagem) {
        // Tenta buscar via RPC SECURITY DEFINER (para Co-Piloto sem bloqueio de RLS)
        try {
          const { data: rpcData, error: rpcErr } = await supabase.rpc('obter_viagem_co_piloto', { p_trip_id: tripId });
          if (!rpcErr && rpcData) {
            viagem = rpcData;
          }
        } catch (e) {
          console.warn('RPC obter_viagem_co_piloto falhou, usando fallbacks:', e);
        }
      }

      if (!viagem) {
        viagem = (this.options.viagens || []).find(v => v.id === tripId);
      }

      if (!viagem) {
        throw new Error('Não foi possível carregar os detalhes desta viagem.');
      }

      if (viagem && viagem.destino_ref) {
        viagem.destino = `${viagem.destino_ref.nome}, ${viagem.destino_ref.pais}`;
      }

      if (viagem && !viagem.produtos) {
        viagem.produtos = [];
      }

      // 2. DISPARO PARALELO DAS CONSULTAS SECUNDÁRIAS
      const consultorPromise = (viagem.consultor_id && !this.options.isFallbackMode)
        ? (async () => {
            try {
              const { data } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', viagem.consultor_id)
                .maybeSingle();
              return data || null;
            } catch {
              return null;
            }
          })()
        : Promise.resolve(null);

      const divisoesPromise = (async () => {
        try {
          const { ViagensDivisoesService } = await import('../../services/viagensDivisoesService');
          return await ViagensDivisoesService.obterDivisoesPorViagem(tripId, viagem.consultor_id);
        } catch (errDiv) {
          console.warn('Aviso ao carregar divisões da viagem:', errDiv);
          return [];
        }
      })();

      const reembolsosPromise = (viagem.cliente_id && !this.options.isFallbackMode)
        ? ReembolsosService.obterReembolsosPendentesPorCliente(viagem.cliente_id).catch(e => {
            console.warn('Erro ao carregar reembolsos do cliente para alertas:', e);
            return [];
          })
        : Promise.resolve([]);

      const [consultorData, divisoesData, reembolsosCliente] = await Promise.all([
        consultorPromise,
        divisoesPromise,
        reembolsosPromise
      ]);

      viagem.consultor = consultorData || null;
      viagem.divisoes = divisoesData || [];
      viagem.processo_conferido = !!viagem.processo_conferido;
      (viagem as any)._reembolsosPendentesCliente = reembolsosCliente || [];

      // Verificação de Atendimento Presencial / Balcão (Modo Co-Piloto)
      const currentUserId = this.options.user?.id;
      const userRole = this.options.perfil?.role || 'consultor';
      const isParceiro = viagem && Array.isArray(viagem.divisoes) && viagem.divisoes.some((d: any) => (d.consultor_id || d.consultorId) === currentUserId);
      const isOwner = viagem && (viagem.consultor_id === currentUserId || viagem.consultor_responsavel_id === currentUserId || isParceiro);
      const isCoPiloto = !isOwner && userRole !== 'admin';

      if (isCoPiloto && viagem) {
        const coPilotoNome = this.options.perfil?.nome || 'Consultor';
        const titularNome = this.options.consultores.find(c => c.id === viagem.consultor_id)?.nome || 'Consultor Responsável';

        const sessionKey = `paxflow-balcao-logged-${tripId}-${currentUserId}`;
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true');
          await CommentsService.registrarLogAtendimentoBalcao('viagem', tripId, coPilotoNome, currentUserId || 'usr-1');

          const { BalcaoService } = await import('../../services/balcaoService');
          await BalcaoService.gerarAlertaAtendimentoBalcao(
            viagem.consultor_id,
            titularNome,
            viagem.cliente?.nome || 'Cliente',
            coPilotoNome,
            'viagem',
            tripId,
            currentUserId
          );
        }
        (viagem as any)._isCoPiloto = true;
        (viagem as any)._titularNome = titularNome;
      }

      this.currentLoadedViagem = viagem;

      // 3. LISTA DE CLIENTES OTIMIZADA: Apenas o titular da viagem é carregado inicialmente
      const nomeClienteTitular = viagem.cliente?.nome || viagem.cliente_nome || 'Cliente';
      const listaClientes: any[] = viagem.cliente_id 
        ? [{ id: viagem.cliente_id, nome: nomeClienteTitular }] 
        : [{ id: '', nome: 'Selecione o cliente...' }];

      // Renderiza a estrutura do Modal com as Abas
      this.renderEdicaoEProdutosModalContent(viagem, listaClientes, activeTab);

      // Lazy-load de outros clientes caso o consultor clique no seletor para trocar
      const selectCliente = document.getElementById('edit-viagem-cliente') as HTMLSelectElement;
      selectCliente?.addEventListener('focus', async () => {
        if (selectCliente.options.length <= 1) {
          try {
            const { data } = await supabase.from('clientes').select('id, nome').order('nome', { ascending: true }).limit(200);
            if (data && data.length > 0) {
              const currentId = selectCliente.value;
              selectCliente.innerHTML = data.map(c => `
                <option value="${c.id}" class="bg-white dark:bg-slate-800" ${c.id === currentId ? 'selected' : ''}>${c.nome}</option>
              `).join('');
            }
          } catch (eCli) {
            console.warn('Erro ao carregar clientes adicionais:', eCli);
          }
        }
      }, { once: true });
      
      // Carrega e exibe os produtos da viagem (utilizando o cache sem consultas repetidas)
      await this.loadAndRenderProdutosViagem(tripId);

    } catch (err: any) {
      console.error('Erro ao carregar detalhes da viagem:', err);
      this.options.showToast('Erro ao carregar detalhes da viagem.', 'error', err);
      this.closeModal();
    }
  }

  private renderEdicaoEProdutosModalContent(v: any, clientes: any[], activeTab: 'detalhes' | 'produtos' | 'vouchers' | 'comentarios' | 'reembolsos' = 'detalhes'): void {
    const modalContent = document.getElementById('modal-content-container');
    if (!modalContent) return;

    if (this.selectedProductId && (!v.produtos || !v.produtos.some((p: any) => p.id === this.selectedProductId))) {
      this.selectedProductId = null;
    }
    const selectedProduct = this.selectedProductId
      ? v.produtos?.find((p: any) => p.id === this.selectedProductId)
      : null;

    // Compilar cronograma geral de datas
    const cronograma: { data: string; rotulo: string; tipo: string; cor: string }[] = [];
    if (v.data_ida) {
      cronograma.push({
        data: v.data_ida,
        rotulo: '🛫 Embarque / Início da Viagem',
        tipo: 'viagem',
        cor: 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-400 border border-emerald-100/35 dark:border-emerald-900/40'
      });
    }
    if (v.data_volta) {
      cronograma.push({
        data: v.data_volta,
        rotulo: '🛬 Desembarque / Fim da Viagem',
        tipo: 'viagem',
        cor: 'bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-400 border border-rose-100/35 dark:border-rose-900/40'
      });
    }
    if (v.data_financeiro) {
      cronograma.push({
        data: v.data_financeiro,
        rotulo: '💳 Prazo Limite Financeiro',
        tipo: 'financeiro',
        cor: 'bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-400 border border-amber-100/35 dark:border-amber-900/40'
      });
    }

    if (v.produtos && v.produtos.length > 0) {
      v.produtos.forEach((p: any) => {
        const prodTipoUpper = (p.tipo || 'outro').toUpperCase();
        const icon = this.getIconForType(p.tipo);

        if (p.data_servico) {
          const fornLabel = p.fornecedor ? `${p.fornecedor} &bull; ` : '';
          cronograma.push({
            data: p.data_servico,
            rotulo: `${icon} [${prodTipoUpper}] ${fornLabel}${p.descricao || 'Serviço'} (Data Principal)`,
            tipo: 'produto',
            cor: 'bg-indigo-50 dark:bg-indigo-950/35 text-indigo-700 dark:text-indigo-400 border border-indigo-200/30 dark:border-indigo-900/30'
          });
        }

        // Trechos aéreos no cronograma
        if (p.dados_adicionais && Array.isArray(p.dados_adicionais.trechos)) {
          p.dados_adicionais.trechos.forEach((t: any, idx: number) => {
            const labelTrecho = `${icon} [TRECHO ${idx + 1}] ${t.origem} ➔ ${t.destino}`;
            if (t.dataIda) {
              cronograma.push({
                data: t.dataIda,
                rotulo: `${labelTrecho} &bull; Ida do Trecho`,
                tipo: 'produto-adicional',
                cor: 'bg-indigo-50/75 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100/30 dark:border-indigo-900/30'
              });
            }
            if (t.dataVolta) {
              cronograma.push({
                data: t.dataVolta,
                rotulo: `${labelTrecho} &bull; Volta do Trecho`,
                tipo: 'produto-adicional',
                cor: 'bg-indigo-50/75 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100/30 dark:border-indigo-900/30'
              });
            }
          });
        }

        if (p.datas_adicionais && p.datas_adicionais.length > 0) {
          p.datas_adicionais.forEach((d: any) => {
            const fornLabel = p.fornecedor ? `${p.fornecedor} &bull; ` : '';
            cronograma.push({
              data: d.data,
              rotulo: `${icon} [${prodTipoUpper}] ${fornLabel}${p.descricao || 'Serviço'} (${d.rotulo})`,
              tipo: 'produto-adicional',
              cor: 'bg-slate-100/80 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 border border-slate-200/40 dark:border-slate-800/40'
            });
          });
        }
      });
    }

    cronograma.sort((a, b) => a.data.localeCompare(b.data));

    const cronogramaHTML = renderTimelineHTML(cronograma);

    // Prazos e SLAs
    const reembolsoConcluido = v.reembolsos && v.reembolsos.some((r: any) => r.status === 'pago');
    const sla = reembolsoConcluido ? { alert: false, type: null, text: '' } : this.options.checkSLA(v);
    
    const dono = v.consultor;
    const consultorNome = dono ? dono.nome : 'Não atribuído';

    const renderReembolsosHTML = (): string => renderReembolsosTabHTML(v.reembolsos);

    const isSelectedProductLocConferido = selectedProduct 
      ? !!this.locConferenciasMap[(selectedProduct.codigo_reserva || '').trim().toUpperCase()]
      : false;

    const viagemProcessoConferido = !!v.processo_conferido;
    const isAdmin = this.options.perfil?.role === 'admin';
    const podeVerConciliacaoBancaria = podeAcessarFinanceiro(this.options.perfil);

    const risk = RiskScoreService.calculateTripRiskScore(v, v.cliente, v.produtos, this.globalSettings, this.options.user, this.options.perfil);
    const showRiskScore = isRiskScoreEnabled(this.options.user, this.options.perfil, this.globalSettings);

    const showUpsell = isUpsellEnabled(this.options.user, this.options.perfil, this.globalSettings);
    const upsellOps = showUpsell ? UpsellEngineService.calculateUpsellOpportunities({
      produtos: v.produtos || [],
      destino: v.destino || '',
      totalPax: v.num_passageiros || v.total_passageiros || 2,
      valorTotal: Number(v.valor_total) || 0,
      clienteNome: v.cliente?.nome || '',
      dispensados: v.upsell_dispensados || [],
      perfil: this.options.perfil,
      user: this.options.user,
      settings: this.globalSettings
    }) : [];

    modalContent.innerHTML = `
      <div class="p-6">
        ${v._isCoPiloto ? `
          <div class="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-300 animate-fade-in">
            <div class="flex items-center gap-2">
              <span class="text-base">🤝</span>
              <div>
                <span class="font-extrabold">Modo Co-Piloto (Atendimento Presencial de Balcão)</span>
                <p class="text-[11px] font-medium text-amber-600/80 dark:text-amber-400/80">Você está atendendo o cliente no balcão. O consultor titular continua sendo <strong>${v._titularNome}</strong>.</p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded bg-amber-500/20 text-[10px] font-black uppercase tracking-wider shrink-0">Auditoria Ativa</span>
          </div>
        ` : ''}

        <!-- Alertas de Reembolso (Própria Viagem ou Cross-Viagem) -->
        ${(() => {
          const pendentes = (v._reembolsosPendentesCliente || []) as ReembolsoPendenteResumo[];
          const daPropriaViagem = pendentes.filter(r => r.viagem_id === v.id);
          const deOutrasViagens = pendentes.filter(r => r.viagem_id !== v.id);

          return `
            ${daPropriaViagem.length > 0 ? `
              <div class="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-between text-xs font-bold text-rose-700 dark:text-rose-300 animate-fade-in shadow-xs gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-base shrink-0">💸</span>
                  <div class="min-w-0">
                    <span class="font-extrabold uppercase tracking-wide text-[11px] block">Reembolso em Andamento nesta Viagem</span>
                    <p class="text-[11px] font-medium text-rose-600/90 dark:text-rose-300/90 leading-tight">
                      Esta viagem possui <strong>${daPropriaViagem.length} solicitação(ões) de estorno</strong> no valor total de <strong>R$ ${daPropriaViagem.reduce((s, r) => s + r.valor_solicitado, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>. A viagem segue seu ciclo operacional normal até o retorno.
                    </p>
                  </div>
                </div>
                <button type="button" id="btn-ver-reembolsos-banner" class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase tracking-wider shrink-0 transition shadow-xs">
                  Ver Reembolsos ↗
                </button>
              </div>
            ` : ''}

            ${deOutrasViagens.length > 0 ? `
              <div class="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-300 animate-fade-in shadow-xs gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-base shrink-0">⚠️</span>
                  <div class="min-w-0">
                    <span class="font-extrabold uppercase tracking-wide text-[11px] block">Atenção Financeira (Reembolso em Outra Viagem do Cliente)</span>
                    <p class="text-[11px] font-medium text-amber-800/90 dark:text-amber-300/90 leading-tight">
                      Este passageiro possui <strong>${deOutrasViagens.length} reembolso(s) em aberto</strong> na viagem <strong>${deOutrasViagens[0].viagem_destino || 'Viagem'}</strong> (${deOutrasViagens[0].viagem_codigo_ref || ''}) no valor de <strong>R$ ${deOutrasViagens[0].valor_solicitado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> (${deOutrasViagens[0].forma_devolucao || 'Estorno'}).
                    </p>
                  </div>
                </div>
                <span class="px-2.5 py-1 rounded bg-amber-500/20 text-[10px] font-black uppercase tracking-wider shrink-0">Alerta de Passageiro</span>
              </div>
            ` : ''}
          `;
        })()}

        <!-- Topo com Título e Fechar -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 gap-3">
          <div>
            <h3 class="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 flex flex-wrap items-center gap-1.5 font-sans">
              ✈️ Gerenciar Viagem ${renderHelpIcon('conferencia-viagem')}
              ${(v.codigoRef || v.codigo_ref) ? `<span class="ml-1 text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-200/50 dark:border-slate-700/50">${v.codigoRef || v.codigo_ref}</span>` : ''}
              ${showRiskScore ? `
                <button id="btn-modal-risk-score-header" class="ml-1 px-2.5 py-0.5 rounded-lg text-[10px] sm:text-xs font-black tracking-wider flex items-center gap-1 border shadow-xs transition transform hover:scale-105 cursor-pointer font-sans ${risk.badgeClass}" title="PaxFlow Risk Score™: ${risk.score}/100 (${risk.fraseStatus}) — Clique para abrir o diagnóstico de risco">
                  <span>🛡️ Risk Score: ${risk.score}/100</span>
                </button>
              ` : ''}
            </h3>
            <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold flex items-center flex-wrap gap-1">
              <span>Destino: <span class="font-bold text-slate-600 dark:text-slate-300">${v.destino}</span></span>
            </p>
          </div>
          <div class="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
            <!-- Botão de Processo -->
            ${isAdmin ? `
              <button id="btn-processo-global" class="px-2.5 py-1.5 rounded-lg text-[10px] font-black tracking-wider transition uppercase shadow-sm border font-sans ${
                viagemProcessoConferido 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-400 dark:border-emerald-800' 
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-500 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-400 dark:border-slate-700'
              }">
                ${viagemProcessoConferido ? '✔️ Processo Conferido' : '⚙️ Conferir Processo'}
              </button>
            ` : (viagemProcessoConferido ? `
              <span class="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:text-emerald-400 dark:bg-emerald-950/20 dark:border-emerald-900/40 text-[10px] font-black flex items-center gap-1 shadow-sm font-sans">
                ✔️ Processo Conferido
              </span>
            ` : '')}

            <button id="btn-financeiro-global" class="hidden px-2.5 py-1.5 rounded-lg text-[10px] font-black tracking-wider transition uppercase shadow-sm border font-sans"></button>
            <button id="btn-close-edit-modal-x" class="p-1 text-slate-400 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 font-bold transition text-lg ml-auto sm:ml-0">✕</button>
          </div>
        </div>

        <!-- Seletor de Abas da Viagem (Desktop e Mobile) -->
        <div class="scroll-indicator-fade mb-6">
          <div class="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-px overflow-x-auto custom-scrollbar pb-1">
            <button id="tab-detalhes-btn" type="button" class="border-b-2 ${activeTab === 'detalhes' ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black' : 'border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold'} px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer">
              <span>📝</span>
              <span>Geral &amp; Passageiro</span>
            </button>
            <button id="tab-produtos-btn" type="button" class="border-b-2 ${activeTab === 'produtos' ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black' : 'border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold'} px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer">
              <span>🛍️</span>
              <span>Produtos &amp; Serviços</span>
            </button>
            <button id="tab-vouchers-btn" type="button" class="border-b-2 ${activeTab === 'vouchers' ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black' : 'border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold'} px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer">
              <span>🎫</span>
              <span>Vouchers &amp; Documentos</span>
            </button>
            <button id="tab-comentarios-btn" type="button" class="border-b-2 ${activeTab === 'comentarios' ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black' : 'border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold'} px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer">
              <span>💬</span>
              <span>Linha do Tempo &amp; Comentários</span>
            </button>
            <button id="tab-reembolsos-btn" type="button" class="border-b-2 ${activeTab === 'reembolsos' ? 'border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black' : 'border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold'} px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer">
              <span>💸</span>
              <span>Reembolsos</span>
              ${v.reembolsos && v.reembolsos.length > 0 ? `<span class="px-1.5 py-0.5 bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 text-[10px] font-black rounded-full">${v.reembolsos.length}</span>` : ''}
            </button>
          </div>
        </div>

        <!-- CONTEÚDO PRINCIPAL (5 Abas Independentes e Espaçosas) -->
        <div class="relative min-h-[350px]">
          
          <!-- ABA 1: GERAL & PASSAGEIRO -->
          <div id="tab-detalhes-content" class="space-y-5 ${activeTab === 'detalhes' ? '' : 'hidden'}">
            
            <!-- Perfil do Responsável, SLA e Risk Score -->
            <div class="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/50 dark:border-slate-800 flex-wrap gap-2">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider font-sans">Responsável:</span>
                <select id="edit-viagem-consultor" ${!isAdmin ? 'disabled' : ''} class="text-xs font-extrabold bg-transparent text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer border border-slate-200/60 dark:border-slate-700 rounded-lg px-2 py-1 font-sans">
                  ${this.options.consultores.map(c => `
                    <option value="${c.id}" ${c.id === v.consultor_id ? 'selected' : ''} class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">${c.nome}</option>
                  `).join('')}
                </select>

                <!-- Botão de Parceria / Divisão de Viagem -->
                <button 
                  type="button" 
                  id="btn-abrir-split-viagem" 
                  class="px-2.5 py-1 text-[11px] font-bold rounded-lg border transition flex items-center gap-1.5 shadow-2xs font-sans ${Array.isArray(v.divisoes) && v.divisoes.length > 1 ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'}"
                  title="${viagemProcessoConferido && !isAdmin ? 'Viagem conferida pelo gestor (edição restrita a administradores)' : 'Configurar divisão de vendas e comissões entre consultores'}"
                >
                  <span>${viagemProcessoConferido && !isAdmin ? '🔒' : '🤝'}</span>
                  <span>${Array.isArray(v.divisoes) && v.divisoes.length > 1 ? `Parceria (${v.divisoes.length})` : 'Dividir Venda'}</span>
                </button>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                ${showRiskScore ? `
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider font-sans">Risk Score:</span>
                    <button id="btn-modal-risk-score-panel" class="px-2.5 py-1 rounded-lg text-xs font-black tracking-wide border shadow-xs transition transform hover:scale-105 cursor-pointer font-sans ${risk.badgeClass}" title="PaxFlow Risk Score™: ${risk.score}/100 (${risk.fraseStatus}) — Clique para abrir o diagnóstico">
                      <span>🛡️ ${risk.score}/100</span>
                    </button>
                  </div>
                ` : ''}

                ${sla.alert ? `
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider font-sans">Alerta SLA:</span>
                    <span class="px-2.5 py-1 rounded-lg text-xs font-black tracking-wide animate-pulse border font-sans ${
                      sla.type === 'pre-embarque' 
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-900/55' 
                        : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/55'
                    }">
                      ⚠️ ${sla.text}
                    </span>
                  </div>
                ` : ''}
              </div>
            </div>

            <!-- Atalhos de Comunicação -->
            <div class="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/50 dark:border-slate-800 mt-2 flex-wrap">
              <span class="text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider font-sans">Comunicação:</span>
              <button id="btn-modal-whatsapp" type="button" class="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40 rounded-lg text-xs font-bold transition">
                <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.197 1.451 4.777 1.451 5.51 0 9.997-4.493 10-10.008.002-2.673-1.037-5.186-2.93-7.079-1.892-1.893-4.401-2.934-7.078-2.934-5.518 0-10.007 4.493-10.01 10.01-.001 1.708.455 3.377 1.32 4.887L1.134 22.84l4.513-1.186zm11.23-7.925c-.297-.149-1.758-.868-2.03-.967-.273-.099-.471-.148-.669.149-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.568-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>
                WhatsApp
              </button>

              <!-- Botão de Remarcar Viagem com Blindagem Contábil -->
              <button id="btn-modal-remarcar-viagem" type="button" class="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 rounded-lg text-xs font-bold transition font-sans shadow-xs" title="Remarcar datas da viagem e sincronizar relatório de embarques com blindagem contábil">
                <span>🔁 Remarcar Viagem</span>
              </button>
              ${(v.pos_contato_concluido || v.nps_respondido || v.nps_nota !== undefined || v.npsNota !== undefined || v.status === 'concluida') ? `
                <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 font-sans flex items-center gap-1">
                  ✅ Pós-Contato Concluído ${v.nps_nota !== undefined && v.nps_nota !== null ? `(NPS: ${v.nps_nota}/10)` : ''}
                </span>
              ` : (v.status === 'pos_viagem' ? `
                <button id="btn-modal-copiar-nps" type="button" class="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40 rounded-lg text-xs font-bold transition font-sans" title="Copiar link da pesquisa de NPS para enviar ao cliente">
                  📋 Copiar Link NPS
                </button>
                <button id="btn-modal-concluir-pos-contato" type="button" class="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold transition shadow-sm font-sans" title="Marcar pós-contato realizado e finalizar SLA">
                  ✅ Concluir Pós-Contato
                </button>
              ` : '')}
            </div>


            <form id="form-editar-viagem" class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Passageiro / Cliente *</label>
                <div class="flex items-center gap-2">
                  <select id="edit-viagem-cliente" required ${viagemProcessoConferido ? 'disabled' : ''} class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-medium text-sm font-sans">
                    ${clientes.map(c => `<option value="${c.id}" class="bg-white dark:bg-slate-800" ${c.id === v.cliente_id ? 'selected' : ''}>${c.nome}</option>`).join('')}
                  </select>
                  <button id="btn-atalho-cliente-modal" type="button" class="shrink-0 px-3 py-2.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-xs" title="Abrir cadastro completo do cliente">
                    <span class="text-sm">👤</span>
                    <span class="hidden sm:inline">Ver Ficha</span>
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Destino *</label>
                <input id="edit-viagem-destino" type="text" required ${viagemProcessoConferido ? 'disabled' : ''} value="${v.destino}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-medium text-sm font-sans" />
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Valor Total (R$) *</label>
                ${renderCurrencyInputHTML('edit-viagem-valor', v.valor_total || 0, '0,00', true, viagemProcessoConferido)}
              </div>

              <!-- Datas Responsivas (1 coluna no mobile, 3 colunas no desktop) -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 leading-tight font-sans">Data Ida *</label>
                  ${renderDateInputHTML('edit-viagem-ida', v.data_ida || '', 'DD/MM/AAAA', true, viagemProcessoConferido)}
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 leading-tight font-sans">Data Volta</label>
                  ${renderDateInputHTML('edit-viagem-volta', v.data_volta || '', 'DD/MM/AAAA', false, viagemProcessoConferido)}
                </div>
                <div>
                  <label id="label-edit-viagem-data-financeiro" class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 leading-tight font-sans flex items-center gap-1">Data Finan. ${v.status !== 'fechado' ? '*' : ''} ${renderHelpIcon('data-financeiro')}</label>
                  ${renderDateInputHTML('edit-viagem-data-financeiro', v.data_financeiro || '', 'DD/MM/AAAA', v.status !== 'fechado', viagemProcessoConferido)}
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans flex items-center gap-1">Status / Etapa * ${renderHelpIcon('status-viagem')}</label>
                <select id="edit-viagem-status" required class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-medium text-sm font-sans">
                  <option value="pos_venda" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'fechado' ? 'disabled' : ''} ${v.status === 'pos_venda' ? 'selected' : ''}>Pós-Venda</option>
                  <option value="fechado" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'fechado' ? 'selected' : ''}>Fechado</option>
                  <option value="pre_embarque" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'pre_embarque' ? 'selected' : ''}>Pré-Embarque</option>
                  <option value="em_viagem" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'em_viagem' ? 'selected' : ''}>Em Viagem</option>
                  <option value="pos_viagem" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'pos_viagem' ? 'selected' : ''}>Pós-Viagem</option>
                  <option value="reembolso_solicitado" class="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" ${v.status === 'reembolso_solicitado' ? 'selected' : ''}>Reembolso Solicitado</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 font-sans">Observações Operacionais</label>
                <textarea id="edit-viagem-obs" rows="2.5" ${viagemProcessoConferido ? 'disabled' : ''} class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 text-sm font-medium font-sans">${limparObservacoesTralha(v.observacoes)}</textarea>
              </div>

              <!-- Rodapé Fixo (Sticky Footer) para Ações de Salvamento -->
              <div class="sticky bottom-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-100 dark:border-slate-800 py-3 px-4 -mx-4 mt-4 rounded-b-2xl flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 font-sans">
                <div class="flex items-center gap-2 w-full sm:w-auto">
                  ${this.options.perfil?.role === 'admin' && !viagemProcessoConferido ? `
                    <button id="btn-excluir-viagem" type="button" class="w-full sm:w-auto px-4 h-[42px] bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-extrabold text-[11px] tracking-wider rounded-xl transition uppercase cursor-pointer">
                      Excluir
                    </button>
                  ` : ''}
                </div>

                <div class="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                  <button id="btn-close-edit-modal" type="button" class="flex-1 sm:flex-none px-4 h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs tracking-wider rounded-xl transition uppercase text-center cursor-pointer">
                    Cancelar
                  </button>
                  <button id="btn-save-edit-trip" type="submit" title="Salvar Alterações (Ctrl+S)" class="flex-1 sm:flex-none px-5 h-[42px] bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs tracking-wider rounded-xl shadow-md shadow-indigo-600/15 transition active:scale-95 uppercase text-center cursor-pointer flex items-center justify-center gap-1.5">
                    <span>💾</span>
                    <span>Salvar Alterações</span>
                  </button>
                </div>
              </div>
            </form>

            <!-- Cronograma Geral de Datas -->
            <div class="mt-4 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              ${cronogramaHTML}
            </div>

            <!-- Conciliação Bancária (Somente Leitura - Restrito ao Financeiro) -->
            ${podeVerConciliacaoBancaria ? `
              <div id="card-conciliacao-bancaria-viagem" class="mt-4 border-t border-slate-100 dark:border-slate-800/80 pt-4">
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-400">
                  🪙 Carregando resumo de Conciliação Bancária...
                </div>
              </div>
            ` : ''}
          </div>

          <!-- ABA 2: PRODUTOS & SERVIÇOS (Layout Dividido em 2 Colunas no Desktop) -->
          <div id="tab-produtos-content" class="${activeTab === 'produtos' ? '' : 'hidden'}">
            
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              <!-- COLUNA DA ESQUERDA: LISTA & TOTALIZADORES (lg:col-span-7) -->
              <div class="space-y-5 lg:col-span-7">
                
                <!-- Painel Financeiro (Totalizadores e Alocação dos Produtos) -->
                <div id="painel-financeiro-produtos" class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/50 dark:border-slate-800 mb-2">
                  <div>
                    <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider leading-tight">Valor da Viagem</span>
                    <strong id="fin-valor-venda" class="text-sm font-black text-slate-800 dark:text-slate-100">R$ 0,00</strong>
                  </div>
                  <div>
                    <span class="block text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider leading-tight">Total em Produtos</span>
                    <strong id="fin-valor-produtos" class="text-sm font-black text-slate-800 dark:text-slate-100 font-bold">R$ 0,00</strong>
                  </div>
                  <div>
                    <span id="fin-label-pendente" class="block text-[10px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider leading-tight">Alocação de Produtos</span>
                    <strong id="fin-valor-pendente" class="text-sm font-black text-emerald-600 dark:text-emerald-400">R$ 0,00</strong>
                  </div>
                  <div>
                    <span class="block text-[10px] text-indigo-500 dark:text-indigo-400 font-bold uppercase tracking-wider leading-tight">Rentabilidade</span>
                    <strong id="fin-valor-rentabilidade" class="text-sm font-black text-indigo-600 dark:text-indigo-400">R$ 0,00</strong>
                    <div id="fin-valor-mkp-rav" class="text-[8.5px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 leading-tight flex flex-col gap-0.5 hidden"></div>
                  </div>
                </div>
                
                <!-- Lista de Produtos Existentes (Rolagem Única do Modal) -->
                <div>
                  <div class="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <div class="flex items-center gap-2.5 flex-wrap">
                      <h4 class="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-wide">Produtos Cadastrados nesta Viagem</h4>
                      <div class="flex items-center gap-1">
                        <button type="button" id="btn-expandir-todos-locs" class="px-2 py-0.5 text-[10px] font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded transition cursor-pointer" title="Expandir todos os grupos de LOC">
                          Expandir Todos
                        </button>
                        <button type="button" id="btn-recolher-todos-locs" class="px-2 py-0.5 text-[10px] font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded transition cursor-pointer" title="Recolher todos os grupos de LOC">
                          Recolher Todos
                        </button>
                      </div>
                    </div>
                    ${selectedProduct ? `
                      <button type="button" id="btn-novo-produto-trigger-topo" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-indigo-200/60 dark:border-indigo-800/60 shadow-xs cursor-pointer" title="Limpar seleção e cadastrar um novo serviço">
                        <span>➕</span>
                        <span>Novo Serviço</span>
                      </button>
                    ` : ''}
                  </div>
                  <div id="lista-produtos-viagem-container" class="space-y-2.5">
                    <p class="text-center text-xs text-slate-400 dark:text-slate-400 font-medium py-4">Buscando produtos...</p>
                  </div>
                </div>

                ${showUpsell && upsellOps.length > 0 ? `
                  <!-- BLOCO PREDIÇÃO PAXFLOW UPSELL ENGINE -->
                  <div id="paxflow-upsell-container" class="p-4 bg-gradient-to-br from-indigo-50/90 via-purple-50/60 to-slate-50 border border-indigo-200/80 dark:from-indigo-950/80 dark:via-slate-900 dark:to-purple-950/80 dark:border-indigo-500/30 rounded-2xl text-slate-800 dark:text-white space-y-3 shadow-xs dark:shadow-md mt-4">
                    <div class="flex items-center justify-between">
                      <div class="flex items-center gap-2">
                        <span class="text-base">🚀</span>
                        <div>
                          <h4 class="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 font-sans">PaxFlow Upsell Engine™ — Upgrades & Adicionais</h4>
                          <p class="text-[10px] text-slate-600 dark:text-slate-300 font-medium">Oportunidades inteligentes para aumentar a margem e o conforto do cliente</p>
                        </div>
                      </div>
                      <span class="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 shrink-0 font-sans">Preditivo</span>
                    </div>

                    <div id="paxflow-upsell-cards-list" class="grid grid-cols-1 gap-2">
                      ${upsellOps.map(u => `
                        <div id="upsell-card-${u.id}" class="p-3 bg-white/90 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 rounded-xl border border-indigo-100/80 dark:border-white/10 shadow-xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-300">
                          <div class="space-y-0.5 flex-1 min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                              <span class="text-xs font-black text-slate-900 dark:text-indigo-100 font-sans">${u.titulo}</span>
                              <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${u.corBadge} font-sans">${u.badgeTexto}</span>
                              ${u.comissaoEstimada ? `
                                <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-sans flex items-center gap-1 shadow-2xs" title="Ganhos estimados de comissão para a equipe comercial nesta venda">
                                  <span>💰 + R$ ${u.comissaoEstimada.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  <span class="text-[8px] opacity-75 font-normal">comissão</span>
                                </span>
                              ` : ''}
                            </div>
                            <p class="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">${u.descricao}</p>
                            <span class="text-[10px] text-emerald-700 dark:text-emerald-300 font-extrabold block">+ R$ ${u.valorEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} &bull; Sugestão: ${u.produtoSugerido}</span>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            ${u.mensagemWhatsApp ? `
                              <button type="button" 
                                data-upsell-wa="${encodeURIComponent(u.mensagemWhatsApp)}" 
                                class="btn-whatsapp-upsell px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50 dark:border-emerald-700/50 rounded-lg text-[10px] font-black uppercase transition flex items-center gap-1 font-sans shadow-xs cursor-pointer" 
                                title="Enviar script comercial persuasivo via WhatsApp ou Digisac">
                                <span>💬 WhatsApp</span>
                              </button>
                            ` : ''}
                            <button type="button" 
                              data-upsell-tipo="${u.categoriaProduto}" 
                              data-upsell-desc="${u.produtoSugerido}" 
                              data-upsell-valor="${u.valorEstimado}" 
                              class="btn-quick-add-upsell px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 dark:hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black uppercase shrink-0 transition flex items-center gap-1 font-sans shadow-xs cursor-pointer"
                              title="Preencher automaticamente formulário de novo produto">
                              <span>+ Incluir</span>
                            </button>
                            <button type="button" 
                              data-upsell-id="${u.id}"
                              data-viagem-id="${v.id}"
                              class="btn-dismiss-upsell p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-xs font-bold transition cursor-pointer"
                              title="Dispensar sugestão para esta viagem">
                              ✕
                            </button>
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}

              </div>

              <!-- COLUNA DA DIREITA: FORMULÁRIO DINÂMICO (NOVO OU EDITAR) (lg:col-span-5) -->
              <div id="coluna-formulario-produtos" class="space-y-4 lg:col-span-5 lg:sticky lg:top-2">
                ${selectedProduct ? `
                  ${renderLateralEditorPaneHTML(
                    selectedProduct,
                    activeTab,
                    this.options.tiposProduto,
                    (tipo) => this.getIconForType(tipo),
                    isSelectedProductLocConferido
                  )}
                ` : `
                  <div class="bg-white dark:bg-slate-900 shadow-sm rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
                    ${renderNovoProdutoFormHTML(this.options.tiposProduto)}
                  </div>
                `}
              </div>

            </div>

          </div>

          <!-- ABA 3: VOUCHERS & DOCUMENTOS -->
          <div id="tab-vouchers-content" class="space-y-4 ${activeTab === 'vouchers' ? '' : 'hidden'}">
            <div class="p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-4">
              <div class="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 class="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
                    📁 Documentos &amp; Vouchers da Viagem
                  </h4>
                  <span class="text-[11px] text-slate-400 font-medium">Passaportes, vistos, bilhetes e reservas anexadas a esta viagem</span>
                </div>
                <div>
                  <input type="file" id="input-viagem-upload-doc" class="hidden" accept="application/pdf,image/*" multiple />
                  <button id="btn-viagem-upload-doc" type="button" class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs tracking-wider rounded-xl shadow-sm transition uppercase flex items-center gap-1.5 cursor-pointer">
                    <span>➕</span> Anexar Arquivos
                  </button>
                </div>
              </div>
              
              <!-- Container de Múltiplos Documentos -->
              <div id="viagem-doc-container" class="space-y-2">
                <div class="flex items-center gap-2 p-3 text-xs text-slate-400 italic">
                  <div class="w-3.5 h-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  <span>Carregando documentos anexados...</span>
                </div>
              </div>
              <div id="viagem-upload-status" class="mt-2 hidden"></div>
            </div>
          </div>

          <!-- ABA 4: LINHA DO TEMPO & COMENTÁRIOS -->
          <div id="tab-comentarios-content" class="space-y-4 ${activeTab === 'comentarios' ? '' : 'hidden'}">
            <div class="p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-slate-200/70 dark:border-slate-800">
              <div id="viagem-comments-container"></div>
            </div>
          </div>

          <!-- ABA 5: REEMBOLSOS -->
          <div id="tab-reembolsos-content" class="space-y-4 ${activeTab === 'reembolsos' ? '' : 'hidden'}">
            ${renderReembolsosHTML()}
          </div>

          ${renderIataDatalistHTML()}
        </div>

      </div>
    `;

    // Fechar Modal
    const handleClose = async () => {
      this.closeModal();
      await this.options.onUpdate(this.currentLoadedViagem);
    };
    const overlayEl = document.getElementById('modal-overlay');
    if (this.modalDismissCleanup) {
      this.modalDismissCleanup();
      this.modalDismissCleanup = null;
    }
    if (overlayEl) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: overlayEl,
        onClose: handleClose,
        hasUnsavedChanges: () => Boolean(this.selectedProductDirty || this.mainFormDirty)
      });
      EditTravelModal.activeStaticCleanup = () => {
        if (this.modalDismissCleanup) {
          this.modalDismissCleanup();
          this.modalDismissCleanup = null;
        }
        if (this.keydownHandler) {
          window.removeEventListener('keydown', this.keydownHandler);
          this.keydownHandler = null;
        }
      };
    }
    const formEditarViagem = document.getElementById('form-editar-viagem');
    formEditarViagem?.addEventListener('input', () => { this.mainFormDirty = true; });
    formEditarViagem?.addEventListener('change', () => { this.mainFormDirty = true; });
    document.getElementById('btn-close-edit-modal-x')?.addEventListener('click', handleClose);
    document.getElementById('btn-close-edit-modal')?.addEventListener('click', handleClose);
    document.getElementById('btn-cancel-edit')?.addEventListener('click', handleClose);

    // Atalho Ctrl+S / Cmd+S para salvar rapidamente
    this.registerKeyboardShortcuts();

    // Enviar WhatsApp (Ações rápidas)
    document.getElementById('btn-modal-whatsapp')?.addEventListener('click', () => {
      SendTemplateMessageModal.open({
        clienteNome: v.cliente?.nome || '',
        clienteTelefone: v.cliente?.telefone || '',
        destino: v.destino,
        localizador: v.codigo_localizador,
        dataIda: v.data_ida,
        viagemId: v.id,
        consultorNome: this.options.consultores.find(c => c.id === v.consultor_id)?.nome || this.options.perfil?.nome || 'Consultor',
        showToast: this.options.showToast
      });
    });

    // Atalho: Assistente de Remarcação de Viagem (Blindagem Contábil)
    document.getElementById('btn-modal-remarcar-viagem')?.addEventListener('click', () => {
      const modalRemarcacao = new RemarcacaoModal({
        viagem: v,
        consultorId: this.options.user?.id || v.consultor_id || '',
        consultorNome: this.options.perfil?.nome || this.options.user?.email || 'Consultor',
        showToast: (msg, tipo) => this.options.showToast(msg, tipo === 'error' ? 'error' : 'success'),
        onSuccess: async () => {
          await this.options.onUpdate(this.currentLoadedViagem);
          await this.open(v.id, 'detalhes');
        }
      });
      modalRemarcacao.open();
    });

    // Atalho Inteligente: Disparar Pré-Embarque (quando pendente)
    document.getElementById('btn-modal-pre-embarque')?.addEventListener('click', () => {
      const todosEmbarquesViagem = ContatosEmbarqueService.obterEmbarquesViagem(v);
      const contatos = ContatosEmbarqueService.extrairContatos(v);
      const proximoPendente = todosEmbarquesViagem.find(emb => !contatos[emb.chave]?.feito);
      const trechoAlvo = proximoPendente ? proximoPendente.chave : 'viagem-ida';

      SendTemplateMessageModal.open({
        clienteNome: v.cliente?.nome || '',
        clienteTelefone: v.cliente?.telefone || '',
        destino: v.destino,
        localizador: v.codigo_localizador,
        dataIda: proximoPendente?.dataStr || v.data_ida,
        viagemId: v.id,
        consultorNome: this.options.consultores.find(c => c.id === v.consultor_id)?.nome || this.options.perfil?.nome || 'Consultor',
        showToast: this.options.showToast,
        initialTemplateType: 'pre_embarque',
        onMessageSent: async () => {
          const novoContatos = { ...ContatosEmbarqueService.extrairContatos(v) };
          novoContatos[trechoAlvo] = {
            feito: true,
            data_contato: new Date().toISOString(),
            consultor_id: this.options.user?.id || '',
            consultor_nome: this.options.perfil?.nome || this.options.user?.email || 'Consultor'
          };
          try {
            await ContatosEmbarqueService.salvarContatos(v.id, novoContatos);
            v.contatos_embarque = novoContatos;
            this.options.showToast('Contato pré-embarque registrado com sucesso!', 'success');
            await this.options.onUpdate(this.currentLoadedViagem);
            await this.open(v.id, 'detalhes');
          } catch (err) {
            console.error('Erro ao salvar contato pré-embarque:', err);
          }
        }
      });
    });

    // Atalho Inteligente: Abrir Histórico Digisac (quando feito)
    document.getElementById('btn-modal-historico-digisac')?.addEventListener('click', () => {
      SendTemplateMessageModal.open({
        clienteNome: v.cliente?.nome || '',
        clienteTelefone: v.cliente?.telefone || '',
        destino: v.destino,
        localizador: v.codigo_localizador,
        dataIda: v.data_ida,
        viagemId: v.id,
        consultorNome: this.options.consultores.find(c => c.id === v.consultor_id)?.nome || this.options.perfil?.nome || 'Consultor',
        showToast: this.options.showToast,
        focusChatHistory: true
      });
    });

    // Copiar NPS Link
    document.getElementById('btn-modal-copiar-nps')?.addEventListener('click', () => {
      const origin = window.location.origin + window.location.pathname;
      const linkFeedback = `${origin}#feedback?id=${v.id}`;
      navigator.clipboard.writeText(linkFeedback).then(() => {
        this.options.showToast('Link da Pesquisa NPS copiado!', 'success');
      }).catch(err => {
        console.error('Erro ao copiar link NPS:', err);
        this.options.showToast('Erro ao copiar link NPS.', 'error');
      });
    });

    // Concluir Pós-Contato Manualmente
    document.getElementById('btn-modal-concluir-pos-contato')?.addEventListener('click', async () => {
      try {
        await supabase
          .from('viagens')
          .update({
            pos_contato_concluido: true,
            status: 'concluida',
            updated_at: new Date().toISOString()
          })
          .eq('id', v.id);

        v.pos_contato_concluido = true;
        v.status = 'concluida';
        this.options.showToast('Pós-contato marcado como concluído! SLA finalizado com sucesso.', 'success');
        await this.options.onUpdate(this.currentLoadedViagem);
        await this.open(v.id);
      } catch (err: any) {
        console.error('Erro ao concluir pós-contato:', err);
        this.options.showToast('Erro ao atualizar pós-contato.', 'error');
      }
    });


    // Abrir Diagnóstico do PaxFlow Risk Score™
    const handleOpenRisk = async () => {
      const { RiskDiagnosisDrawer } = await import('../risk/RiskDiagnosisDrawer');
      RiskDiagnosisDrawer.open(v.id, this.options.user, this.options.perfil, async () => {
        await this.options.onUpdate(this.currentLoadedViagem);
        await this.open(v.id);
      });
    };
    document.getElementById('btn-modal-risk-score-header')?.addEventListener('click', handleOpenRisk);
    document.getElementById('btn-modal-risk-score-panel')?.addEventListener('click', handleOpenRisk);

    // Abrir Editor de Divisão de Viagem (Parceria)
    document.getElementById('btn-abrir-split-viagem')?.addEventListener('click', async () => {
      const { ViagemSplitEditor } = await import('../viagens/ViagemSplitEditor');
      const splitEditor = new ViagemSplitEditor({
        viagemId: v.id,
        titularId: v.consultor_id,
        consultores: this.options.consultores,
        divisoesIniciais: v.divisoes,
        bloqueadoPorConferencia: viagemProcessoConferido,
        isGestorAdmin: isAdmin,
        onSave: async (novasDivisoes) => {
          v.divisoes = novasDivisoes;
          await this.options.onUpdate(this.currentLoadedViagem);
          await this.open(v.id, activeTab);
        }
      });
      splitEditor.open();
    });

    // Toggle Processo Global (topo)
    const btnProcessoGlobal = document.getElementById('btn-processo-global');
    if (btnProcessoGlobal && isAdmin) {
      btnProcessoGlobal.addEventListener('click', async () => {
        const nextStatus = !viagemProcessoConferido;
        const confirmResult = await showCustomConfirm(
          nextStatus 
            ? 'Deseja realmente marcar esta viagem como Processo Conferido? Isso irá bloquear as alterações cadastrais (exceto status e documentos).'
            : 'Deseja realmente remover a conferência de processo desta viagem?',
          nextStatus ? 'Conferência de Processo' : 'Remover Conferência',
          nextStatus ? { confirmText: 'Conferir', cancelText: 'Cancelar' } : { isDestructive: true, confirmText: 'Remover', cancelText: 'Cancelar' }
        );

        if (confirmResult) {
          try {
            const { error } = await supabase
              .from('viagens')
              .update({ processo_conferido: nextStatus })
              .eq('id', this.tripId);
            if (error) throw error;
            v.processo_conferido = nextStatus;
            if (this.currentLoadedViagem) {
              this.currentLoadedViagem.processo_conferido = nextStatus;
              this.currentLoadedViagem.isProcessoConferido = nextStatus;
            }
            await this.options.onUpdate(this.currentLoadedViagem || v);
            
            this.options.showToast(
              nextStatus ? 'Viagem marcada como Processo Conferido!' : 'Conferência de processo da viagem removida!',
              'success'
            );
            
            // Tenta realizar a transição automática se as validações forem atendidas
            const transicaoRealizada = await this.verificarEExecutarTransicaoAutomatica();

            // Re-abre o modal para atualizar
            await this.open(this.tripId, transicaoRealizada ? 'detalhes' : activeTab);
          } catch (err: any) {
            console.error('Erro ao atualizar processo_conferido:', err);
            this.options.showToast('Erro ao atualizar conferência de processo.', 'error', err);
          }
        }
      });
    }

    // Monitora alteração no campo Status / Etapa para habilitar botões caso a viagem esteja bloqueada
    const statusSelect = document.getElementById('edit-viagem-status') as HTMLSelectElement;
    statusSelect?.addEventListener('change', () => {
      const initialStatus = v.status || '';
      const currentStatus = statusSelect.value;
      
      const btnSalvar = (document.getElementById('btn-save-edit-trip') || document.getElementById('btn-salvar-viagem')) as HTMLButtonElement;
      const btnCancelar = (document.getElementById('btn-close-edit-modal') || document.getElementById('btn-cancel-edit')) as HTMLButtonElement;
      
      if (viagemProcessoConferido) {
        if (currentStatus !== initialStatus) {
          btnSalvar?.removeAttribute('disabled');
          btnSalvar?.classList.remove('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
        } else {
          btnSalvar?.setAttribute('disabled', 'true');
          btnSalvar?.classList.add('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
        }
        // Nunca travar o botão Cancelar em viagens conferidas
        btnCancelar?.removeAttribute('disabled');
        btnCancelar?.classList.remove('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
      }

      // Se alterou para Reembolso Solicitado e não existe processo na tabela reembolsos, dispara o modal detalhado
      if (currentStatus === 'reembolso_solicitado') {
        const temReembolso = v.reembolsos && v.reembolsos.length > 0;
        if (!temReembolso) {
          SolicitarReembolsoModal.abrir({
            viagemId: v.id,
            viagemDescricao: `${v.destino || 'Viagem'} • ${v.cliente?.nome || ''}`,
            produtos: v.produtos || [],
            user: this.options.user,
            showToast: (msg, type, err) => this.options.showToast(msg, type, err),
            onSucesso: async () => {
              await this.open(v.id, 'reembolsos');
              await this.options.onUpdate(this.currentLoadedViagem);
            },
            onCancel: () => {
              statusSelect.value = initialStatus;
              if (viagemProcessoConferido) {
                btnSalvar?.setAttribute('disabled', 'true');
                btnSalvar?.classList.add('opacity-50', 'cursor-not-allowed', 'pointer-events-none');
              }
            }
          });
        }
      }
    });

    // Documentos e Vouchers da Viagem (Múltiplos Anexos com Identificador)
    const btnViagemUpload = document.getElementById('btn-viagem-upload-doc') as HTMLButtonElement;
    const inputViagemUpload = document.getElementById('input-viagem-upload-doc') as HTMLInputElement;

    btnViagemUpload?.addEventListener('click', () => inputViagemUpload.click());

    inputViagemUpload?.addEventListener('change', async () => {
      const files = inputViagemUpload.files;
      if (!files || files.length === 0) return;

      // Abre modal para categorização e rótulo identificador em lote antes do upload
      this.abrirModalIdentificacaoAnexos(Array.from(files), v.id, v.cliente_id, v.passageiro || v.cliente?.nome);
      inputViagemUpload.value = '';
    });

    // Carrega e renderiza os múltiplos anexos já salvos para a viagem e cliente
    if (podeVerConciliacaoBancaria) {
      void this.renderCardConciliacaoBancaria(v.id);
    }
    this.atualizarListaDocumentosViagem(v.id, v.cliente_id);

    // Inicializar comentários da viagem
    const commentsContainer = document.getElementById('viagem-comments-container');
    if (commentsContainer && this.options.user) {
      CommentsService.renderCommentsSection(
        commentsContainer,
        'viagem',
        v.id,
        v.id,
        this.options.user.id,
        this.options.consultores
      );
    }

    // Seletores de Abas da Viagem
    const tabDetalhesBtn = document.getElementById('tab-detalhes-btn');
    const tabProdutosBtn = document.getElementById('tab-produtos-btn');
    const tabVouchersBtn = document.getElementById('tab-vouchers-btn');
    const tabComentariosBtn = document.getElementById('tab-comentarios-btn');
    const tabReembolsosBtn = document.getElementById('tab-reembolsos-btn');
    
    const tabDetalhesContent = document.getElementById('tab-detalhes-content');
    const tabProdutosContent = document.getElementById('tab-produtos-content');
    const tabVouchersContent = document.getElementById('tab-vouchers-content');
    const tabComentariosContent = document.getElementById('tab-comentarios-content');
    const tabReembolsosContent = document.getElementById('tab-reembolsos-content');

    const setActiveTab = (tab: 'detalhes' | 'produtos' | 'vouchers' | 'comentarios' | 'reembolsos') => {
      this.currentActiveTab = tab;

      const inativoClass = 'border-b-2 border-transparent text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-bold px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer';
      const ativoClass = 'border-b-2 border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400 font-black px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition shrink-0 flex items-center gap-1.5 cursor-pointer';

      tabDetalhesBtn?.setAttribute('class', tab === 'detalhes' ? ativoClass : inativoClass);
      tabProdutosBtn?.setAttribute('class', tab === 'produtos' ? ativoClass : inativoClass);
      tabVouchersBtn?.setAttribute('class', tab === 'vouchers' ? ativoClass : inativoClass);
      tabComentariosBtn?.setAttribute('class', tab === 'comentarios' ? ativoClass : inativoClass);
      tabReembolsosBtn?.setAttribute('class', tab === 'reembolsos' ? ativoClass : inativoClass);

      tabDetalhesContent?.classList.toggle('hidden', tab !== 'detalhes');
      tabProdutosContent?.classList.toggle('hidden', tab !== 'produtos');
      tabVouchersContent?.classList.toggle('hidden', tab !== 'vouchers');
      tabComentariosContent?.classList.toggle('hidden', tab !== 'comentarios');
      tabReembolsosContent?.classList.toggle('hidden', tab !== 'reembolsos');

      if (tab === 'produtos') {
        this.atualizarPainelFinanceiroProdutos();
      }
    };

    tabDetalhesBtn?.addEventListener('click', () => setActiveTab('detalhes'));
    tabProdutosBtn?.addEventListener('click', () => setActiveTab('produtos'));
    tabVouchersBtn?.addEventListener('click', () => setActiveTab('vouchers'));
    tabComentariosBtn?.addEventListener('click', () => setActiveTab('comentarios'));
    tabReembolsosBtn?.addEventListener('click', () => setActiveTab('reembolsos'));

    const btnVerReembBanner = document.getElementById('btn-ver-reembolsos-banner');
    btnVerReembBanner?.addEventListener('click', () => {
      setActiveTab('reembolsos');
    });

    // Configura os ouvintes de eventos da Aba de Reembolsos
    this.setupReembolsosTabListeners(v);

    // Toggle do Formulário de Novo Produto na aba de Produtos
    const btnToggleNovoProd = document.getElementById('btn-toggle-novo-produto');
    const formNovoProdWrapper = document.getElementById('novo-produto-form-wrapper');
    const btnToggleNovoProdIcon = document.getElementById('btn-toggle-novo-produto-icon');
    const btnToggleNovoProdText = document.getElementById('btn-toggle-novo-produto-text');

    btnToggleNovoProd?.addEventListener('click', () => {
      if (!formNovoProdWrapper) return;
      const isHidden = formNovoProdWrapper.classList.toggle('hidden');
      if (btnToggleNovoProdIcon && btnToggleNovoProdText) {
        btnToggleNovoProdIcon.textContent = isHidden ? '➕' : '✖️';
        btnToggleNovoProdText.textContent = isHidden ? 'Novo Produto' : 'Fechar Formulário';
      }
      if (!isHidden) {
        formNovoProdWrapper.scrollIntoView({ behavior: 'smooth' });
      }
    });

    // Inicializa a validação do formulário de edição de viagem
    const editarViagemValidator = setupFormValidation('form-editar-viagem', [
      { id: 'edit-viagem-valor', type: 'currency' },
      { id: 'edit-viagem-ida', type: 'date' },
      { id: 'edit-viagem-volta', type: 'date', required: false },
      { id: 'edit-viagem-data-financeiro', type: 'date', required: true }
    ]);

    let selectedDestinoId: string | null = v.destino_id || v.destinoId || null;
    const inputDestino = document.getElementById('edit-viagem-destino') as HTMLInputElement;
    if (inputDestino) {
      this.destAutocomplete = new DestinosAutocomplete(inputDestino, (destino) => {
        selectedDestinoId = destino ? destino.id : null;
      }, selectedDestinoId);
    }

    // Sincronização em tempo real do Valor Total com o Painel da Aba Produtos
    const inputValorViagem = document.getElementById('edit-viagem-valor') as HTMLInputElement | null;
    if (inputValorViagem) {
      const sincronizarValor = () => {
        const val = parseDoubleBr(inputValorViagem.value);
        if (this.currentLoadedViagem) {
          this.currentLoadedViagem.valor_total = val;
        }
        v.valor_total = val;
        this.atualizarPainelFinanceiroProdutos();
      };
      inputValorViagem.addEventListener('input', sincronizarValor);
      inputValorViagem.addEventListener('change', sincronizarValor);
    }

    const editStatus = document.getElementById('edit-viagem-status') as HTMLSelectElement;
    const inputFinEdit = document.getElementById('edit-viagem-data-financeiro') as HTMLInputElement;
    const labelFinEdit = document.getElementById('label-edit-viagem-data-financeiro');

    const updateEditFinRequired = () => {
      if (!editStatus || !inputFinEdit) return;
      const isRequired = editStatus.value !== 'fechado';
      if (isRequired) {
        inputFinEdit.setAttribute('required', '');
        if (labelFinEdit) labelFinEdit.innerHTML = 'Data Finan. *';
      } else {
        inputFinEdit.removeAttribute('required');
        if (labelFinEdit) labelFinEdit.innerHTML = 'Data Finan.';
      }
      inputFinEdit.dispatchEvent(new Event('input'));
    };

    editStatus?.addEventListener('change', updateEditFinRequired);
    updateEditFinRequired();

    // Atalho para abrir o modal completo de cadastro do cliente
    const btnAtalhoCliente = document.getElementById('btn-atalho-cliente-modal');
    const selectCliente = document.getElementById('edit-viagem-cliente') as HTMLSelectElement;

    const updateBtnAtalhoState = () => {
      if (!btnAtalhoCliente || !selectCliente) return;
      const temCliente = !!selectCliente.value;
      if (temCliente) {
        btnAtalhoCliente.removeAttribute('disabled');
        btnAtalhoCliente.classList.remove('opacity-50', 'cursor-not-allowed');
        btnAtalhoCliente.setAttribute('title', 'Abrir cadastro completo do cliente');
      } else {
        btnAtalhoCliente.setAttribute('disabled', 'true');
        btnAtalhoCliente.classList.add('opacity-50', 'cursor-not-allowed');
        btnAtalhoCliente.setAttribute('title', 'Selecione um cliente para abrir a ficha');
      }
    };

    selectCliente?.addEventListener('change', updateBtnAtalhoState);
    updateBtnAtalhoState();

    btnAtalhoCliente?.addEventListener('click', async () => {
      const clienteId = selectCliente?.value || v.cliente_id;
      const clienteEncontrado = clientes.find(c => c.id === clienteId) || v.cliente || (v.passageiro ? { id: clienteId, nome: v.passageiro } : undefined);

      if (!clienteId && !clienteEncontrado) {
        this.options.showToast('Selecione um cliente para visualizar o cadastro.', 'error');
        return;
      }

      await ClienteDetalhesModal.abrir(clienteId, {
        showToast: (msg, type, err) => this.options.showToast(msg, type === 'error' ? 'error' : 'success', err),
        onSave: (clienteAtualizado) => {
          // Atualizar o nome do cliente no option selecionado
          const opt = selectCliente?.querySelector(`option[value="${clienteAtualizado.id}"]`) as HTMLOptionElement;
          if (opt) {
            opt.textContent = clienteAtualizado.nome;
          }
          if (this.currentLoadedViagem && (this.currentLoadedViagem.cliente_id === clienteAtualizado.id || this.currentLoadedViagem.cliente?.id === clienteAtualizado.id)) {
            this.currentLoadedViagem.cliente = {
              ...this.currentLoadedViagem.cliente,
              nome: clienteAtualizado.nome,
              email: clienteAtualizado.email,
              telefone: clienteAtualizado.telefone,
              documento: clienteAtualizado.documento
            };
          }
          const idx = clientes.findIndex(c => c.id === clienteAtualizado.id);
          if (idx !== -1) {
            clientes[idx].nome = clienteAtualizado.nome;
          }
        }
      }, clienteEncontrado);
    });

    // Submissão do Formulário de Edição da Viagem
    const formEditar = document.getElementById('form-editar-viagem') as HTMLFormElement;
    formEditar?.addEventListener('submit', async (e) => {
      e.preventDefault();

      const clienteId = (document.getElementById('edit-viagem-cliente') as HTMLSelectElement).value;
      const consultorId = (document.getElementById('edit-viagem-consultor') as HTMLSelectElement).value;
      const destino = (document.getElementById('edit-viagem-destino') as HTMLInputElement).value;
      const loc = v.codigo_localizador;
      const valorRaw = (document.getElementById('edit-viagem-valor') as HTMLInputElement).value.trim();
      const dataIdaRaw = (document.getElementById('edit-viagem-ida') as HTMLInputElement).value.trim();
      const dataVoltaRaw = (document.getElementById('edit-viagem-volta') as HTMLInputElement).value.trim();
      const dataFinanceiroRaw = (document.getElementById('edit-viagem-data-financeiro') as HTMLInputElement).value.trim();
      const status = (document.getElementById('edit-viagem-status') as HTMLSelectElement).value;
      const obs = limparObservacoesTralha((document.getElementById('edit-viagem-obs') as HTMLTextAreaElement).value);

      if (v.status === 'fechado' && status === 'pos_venda') {
        this.options.showToast('Não é possível alterar o status manualmente de Fechado para Pós-Venda. Essa alteração ocorre automaticamente quando as validações Financeira e de Processo estiverem concluídas.', 'error');
        return;
      }

      if (status === 'reembolso_solicitado') {
        const temReembolso = v.reembolsos && v.reembolsos.length > 0;
        if (!temReembolso) {
          this.options.showToast('Para salvar a viagem como "Reembolso Solicitado", abra uma solicitação detalhada na aba Reembolsos ou clique em Solicitar Reembolso no item cancelado.', 'error');
          return;
        }
      }

      if (!editarViagemValidator.validateAll()) {
        this.options.showToast('Preencha todos os campos obrigatórios com valores válidos.', 'error');
        return;
      }

      const dataIdaResult = validateDate(dataIdaRaw);
      if (!dataIdaResult.isValid) {
        this.options.showToast(`Data de Ida inválida: ${dataIdaResult.message}`, 'error');
        return;
      }
      if (dataVoltaRaw) {
        const dataVoltaResult = validateDate(dataVoltaRaw);
        if (!dataVoltaResult.isValid) {
          this.options.showToast(`Data de Volta inválida: ${dataVoltaResult.message}`, 'error');
          return;
        }
      }
      if (status !== 'fechado') {
        const dataFinResult = validateDate(dataFinanceiroRaw);
        if (!dataFinResult.isValid) {
          this.options.showToast(`Data Financeiro inválida: ${dataFinResult.message}`, 'error');
          return;
        }
      }

      const dataIda = formatBrDateToIso(dataIdaRaw)!;
      const dataVolta = formatBrDateToIso(dataVoltaRaw);
      const dataFinanceiro = dataFinanceiroRaw ? formatBrDateToIso(dataFinanceiroRaw) : null;

      if (dataIda && dataVolta) {
        const idaDate = new Date(dataIda);
        const voltaDate = new Date(dataVolta);
        if (voltaDate.getTime() < idaDate.getTime()) {
          this.options.showToast('A data de volta não pode ser anterior à data de ida.', 'error');
          return;
        }
      }

      let valor = parseDoubleBr(valorRaw);

      // Validação de alocação de produtos
      if (status !== v.status && status !== 'fechado') {
        let produtos: any[] = [];
        if (!this.options.isFallbackMode) {
          try {
            const { data, error } = await supabase
              .from('produtos_viagem')
              .select('tipo, valor_venda, tarifa, taxa, comissao, markup, rav, fornecedor, descricao')
              .eq('viagem_id', v.id);
            if (!error && data) {
              produtos = data;
            }
          } catch (e) {}
        }
        if (produtos.length === 0) {
          produtos = v.produtos || [];
        }
        // Validação de detalhamento dos produtos ao avançar para Pós-Venda
        if (status === 'pos_venda') {
          const produtoNaoDetalhado = produtos.find(p => !calcularFinanceiroProduto(p).isDetalhado);

          if (produtoNaoDetalhado) {
            const fornTxt = produtoNaoDetalhado.fornecedor ? `${produtoNaoDetalhado.fornecedor} - ` : '';
            this.options.showToast(`Não é possível alterar para Pós-Venda. O produto "${fornTxt}${produtoNaoDetalhado.descricao || 'Serviço'}" precisa estar 100% detalhado financeiramente.`, 'error');
            return;
          }
        }
      }

      const payload = {
        cliente_id: clienteId,
        consultor_id: consultorId,
        destino: destino,
        destino_id: selectedDestinoId || null,
        codigo_localizador: loc || null,
        valor_total: valor,
        data_ida: dataIda,
        data_volta: dataVolta,
        data_financeiro: dataFinanceiro,
        status: status,
        observacoes: obs || null
      };

      try {
        let { error } = await supabase
          .from('viagens')
          .update(payload)
          .eq('id', v.id);

        if (error) {
          try {
            const { error: rpcErr } = await supabase.rpc('atualizar_viagem_co_piloto', {
              p_trip_id: v.id,
              p_payload: payload
            });
            if (!rpcErr) error = null;
          } catch (e) {}
        }

        if (error) throw error;

        // Atualização em memória da viagem carregada no modal
        if (this.currentLoadedViagem) {
          this.currentLoadedViagem.cliente_id = clienteId;
          this.currentLoadedViagem.consultor_id = consultorId;
          this.currentLoadedViagem.destino = destino;
          this.currentLoadedViagem.destino_id = selectedDestinoId || null;
          this.currentLoadedViagem.codigo_localizador = loc || null;
          this.currentLoadedViagem.valor_total = valor;
          this.currentLoadedViagem.data_ida = dataIda;
          this.currentLoadedViagem.data_volta = dataVolta;
          this.currentLoadedViagem.data_financeiro = dataFinanceiro;
          this.currentLoadedViagem.status = status;
          this.currentLoadedViagem.observacoes = obs || null;
        }
        v.valor_total = valor;
        v.destino = destino;
        v.status = status;

        // Atualização local na lista geral de viagens
        const clientObj = clientes.find(c => c.id === clienteId);
        const viagemIdx = this.options.viagens.findIndex(item => item.id === v.id);
        if (viagemIdx !== -1) {
          const existing = this.options.viagens[viagemIdx];
          this.options.viagens[viagemIdx] = {
            ...existing,
            cliente_id: clienteId,
            cliente: clientObj ? { id: clientObj.id, nome: clientObj.nome } : existing.cliente,
            consultor_id: consultorId,
            destino: destino,
            destino_id: selectedDestinoId || null,
            destinoId: selectedDestinoId || null,
            codigo_localizador: loc || null,
            valor_total: valor,
            data_ida: dataIda,
            data_volta: dataVolta,
            data_financeiro: dataFinanceiro,
            status: status,
            observacoes: obs || null,
            updated_at: new Date().toISOString()
          };
        }

        // Sincroniza imediatamente o painel financeiro da aba Produtos
        this.atualizarPainelFinanceiroProdutos();

        const submitBtn = formEditar.querySelector('button[type="submit"]') as HTMLButtonElement;
        if (submitBtn) {
          const originalBtnHtml = submitBtn.innerHTML;
          submitBtn.innerHTML = `<span>✅ Salvo com Sucesso!</span>`;
          submitBtn.className = submitBtn.className.replace(/bg-indigo-600 hover:bg-indigo-700/g, 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30');
          setTimeout(() => {
            if (submitBtn) {
              submitBtn.innerHTML = originalBtnHtml;
              submitBtn.className = submitBtn.className.replace(/bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600\/30/g, 'bg-indigo-600 hover:bg-indigo-700');
            }
          }, 3000);
        }

        this.options.showToast('Viagem atualizada com sucesso!', 'success');
        await this.options.onUpdate(this.currentLoadedViagem);
      } catch (err: any) {
        console.error('Erro ao editar viagem:', err);
        this.options.showToast('Erro ao editar viagem.', 'error', err);
      }
    });

    // Atalho Ctrl+Enter / Cmd+Enter para salvar alterações da viagem
    formEditar?.addEventListener('keydown', (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        formEditar.requestSubmit();
      }
    });

    // Evento para excluir a viagem
    const btnExcluirViagem = document.getElementById('btn-excluir-viagem');
    btnExcluirViagem?.addEventListener('click', async () => {
      const confirm = await showCustomConfirm(
        'Tem certeza de que deseja excluir permanentemente esta viagem e todos os seus produtos e reembolsos associados? Esta ação não pode ser desfeita.',
        'Excluir Viagem'
      );
      if (!confirm) return;

      try {
        const { excluirViagemCascata } = await import('../../controllers/viagensController');
        const res = await excluirViagemCascata(supabase, v.id);
        if (!res.success) throw new Error(res.error || 'Erro ao excluir viagem');

        this.options.showToast('Viagem excluída com sucesso!', 'success');
        this.closeModal();
        await this.options.onUpdate(this.currentLoadedViagem);
      } catch (err: any) {
        console.error('Erro ao excluir viagem:', err);
        this.options.showToast('Erro ao excluir viagem.', 'error', err);
      }
    });

    // Evento do formulário de novo produto para exibir campos condicionais
    const prodTipoSelect = document.getElementById('prod-tipo') as HTMLSelectElement;
    const condContainer = document.getElementById('container-campos-condicionais') as HTMLElement;
    const prodFornecedorInput = document.getElementById('prod-fornecedor') as HTMLInputElement;

    prodTipoSelect?.addEventListener('change', () => {
      const selectedType = prodTipoSelect.value;
      const tipoConfig = this.options.tiposProduto.find(t => t.nome === selectedType);

      if (tipoConfig && Array.isArray(tipoConfig.campos_adicionais) && tipoConfig.campos_adicionais.length > 0) {
        condContainer.classList.remove('hidden');

        let fieldsHTML = '';
        tipoConfig.campos_adicionais.forEach((campo: any) => {
          const requiredAttr = campo.obrigatorio ? 'required' : '';
          const label = `${campo.label}${campo.obrigatorio ? ' *' : ''}`;

          if (campo.tipo === 'select') {
            const options = Array.isArray(campo.opcoes) ? campo.opcoes : [];
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <select id="prod-campo-${campo.id}" ${requiredAttr} class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm transition duration-155">
                  <option value="" disabled selected>Selecione...</option>
                  ${options.map((opt: string) => `<option value="${opt}">${opt}</option>`).join('')}
                </select>
              </div>
            `;
          } else if (campo.tipo === 'number') {
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <input type="number" id="prod-campo-${campo.id}" ${requiredAttr} placeholder="${campo.placeholder || ''}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm transition duration-155" />
              </div>
            `;
          } else {
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <input type="text" id="prod-campo-${campo.id}" ${requiredAttr} placeholder="${campo.placeholder || ''}" class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-sm transition duration-155" />
              </div>
            `;
          }
        });

        condContainer.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${fieldsHTML}</div>`;

        tipoConfig.campos_adicionais.forEach((campo: any) => {
          const inputEl = document.getElementById(`prod-campo-${campo.id}`);
          if (inputEl) {
            inputEl.addEventListener('change', (ev: any) => {
              const val = ev.target.value;
              if (campo.alvo === 'fornecedor' && val && val !== 'Outra' && val !== 'Outro') {
                prodFornecedorInput.value = val;
              }
            });
          }
        });
      } else {
        condContainer.classList.add('hidden');
        condContainer.innerHTML = '';
      }

      const containerTrechos = document.getElementById('container-trechos-aereo');
      const listaTrechos = document.getElementById('lista-trechos');
      const selectedTypeUpper = (selectedType || '').trim().toUpperCase();
      if (selectedTypeUpper === 'AÉREO OPERADORA' || selectedTypeUpper === 'AÉREO FACIAL') {
        containerTrechos?.classList.remove('hidden');
        if (listaTrechos && listaTrechos.childElementCount === 0) {
          this.addNewTrechoRow(listaTrechos, 0);
        }
      } else {
        containerTrechos?.classList.add('hidden');
        if (listaTrechos) {
          const rows = listaTrechos.querySelectorAll('.trecho-item-row');
          rows.forEach((row: any) => {
            if (row._autocompletes) {
              row._autocompletes.forEach((ac: any) => ac.destroy());
            }
          });
          listaTrechos.innerHTML = '';
        }
      }
    });

    // Inicializa a validação do formulário de novos produtos
    const novoProdutoValidator = setupFormValidation('form-novo-produto', [
      { id: 'prod-venda', type: 'currency' }
    ]);

    // Trechos adicionais dinâmicos
    const btnAddTrecho = document.getElementById('btn-add-trecho');
    btnAddTrecho?.addEventListener('click', () => {
      const listaTrechos = document.getElementById('lista-trechos');
      if (listaTrechos) {
        const nextIndex = listaTrechos.querySelectorAll('.trecho-item-row').length;
        this.addNewTrechoRow(listaTrechos, nextIndex);
      }
    });

    // Importador Rápido de Voucher / PNR / Bilhete de Emissão (Texto ou PDF)
    document.getElementById('btn-importar-pnr')?.addEventListener('click', () => {
      const pnrModalOverlay = document.createElement('div');
      pnrModalOverlay.className = 'fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fadeInCard';
      pnrModalOverlay.innerHTML = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 text-slate-800 dark:text-slate-100">
          <div class="flex items-center justify-between mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 class="text-base font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
              <span>⚡</span> Importar Voucher / PNR / Bilhete
            </h3>
            <button id="btn-close-pnr-modal" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg">✕</button>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Faça upload do PDF oficial ou cole o texto do voucher/e-mail (MSC Cruzeiros, Agaxtur Infotera, Krooze, Gol, LATAM, Azul) para preencher o formulário:
          </p>

          <div class="mb-3">
            <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-1">Carregar Arquivo Voucher (PDF ou TXT)</label>
            <input type="file" id="pnr-file-input" accept=".pdf,.txt" class="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100 dark:file:bg-amber-950/40 dark:file:text-amber-400 cursor-pointer" />
          </div>

          <div class="mb-4">
            <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-1">Ou Cole o Texto do Voucher</label>
            <textarea id="pnr-raw-text-input" rows="5" placeholder="Cole aqui o texto do e-mail de emissão ou voucher..." class="w-full p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-amber-500"></textarea>
          </div>

          <div class="flex items-center justify-end gap-3">
            <button id="btn-cancel-pnr" class="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">Cancelar</button>
            <button id="btn-process-pnr" class="px-4 py-2 text-xs font-extrabold text-white bg-amber-500 hover:bg-amber-600 rounded-xl shadow-md flex items-center gap-1.5">
              <span>⚡</span> Processar Dados
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(pnrModalOverlay);

      const fileInput = pnrModalOverlay.querySelector('#pnr-file-input') as HTMLInputElement;
      const textArea = pnrModalOverlay.querySelector('#pnr-raw-text-input') as HTMLTextAreaElement;

      fileInput?.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (file) {
          try {
            textArea.value = 'Carregando e extraindo dados do arquivo...';
            const textoExtraido = await StudioExtractionService.extrairTextoDeArquivo(file);
            textArea.value = textoExtraido;
          } catch (err: any) {
            textArea.value = '';
            this.options.showToast(`Erro ao ler arquivo: ${err?.message || 'Arquivo ilegível'}`, 'error');
          }
        }
      });

      pnrModalOverlay.querySelector('#btn-close-pnr-modal')?.addEventListener('click', () => pnrModalOverlay.remove());
      pnrModalOverlay.querySelector('#btn-cancel-pnr')?.addEventListener('click', () => pnrModalOverlay.remove());

      pnrModalOverlay.querySelector('#btn-process-pnr')?.addEventListener('click', () => {
        const textVal = textArea?.value || '';
        if (!textVal.trim() || textVal.startsWith('Carregando e extraindo')) {
          this.options.showToast('Carregue um PDF ou cole o texto da confirmação de reserva.', 'error');
          return;
        }

        const parsed = parsePnrText(textVal);

        if (parsed.localizador) {
          const locInput = document.getElementById('prod-reserva') as HTMLInputElement;
          if (locInput) locInput.value = parsed.localizador;
        }

        if (parsed.fornecedor) {
          const fornInput = document.getElementById('prod-fornecedor') as HTMLInputElement;
          if (fornInput) fornInput.value = parsed.fornecedor;
        }

        // Se houver produtos identificados no voucher
        if (parsed.produtos && parsed.produtos.length > 0) {
          const primeiroProd = parsed.produtos[0];

          const tipoSelect = document.getElementById('prod-tipo') as HTMLSelectElement;
          if (tipoSelect) {
            // Tenta achar correspondência de tipo no select
            const tipoNormalizado = primeiroProd.tipo.toUpperCase();
            let optionFound = Array.from(tipoSelect.options).find(opt => opt.value.toUpperCase() === tipoNormalizado);
            if (!optionFound) {
              if (tipoNormalizado === 'MARÍTIMO' || tipoNormalizado === 'MARITIMO') {
                optionFound = Array.from(tipoSelect.options).find(opt => /mar[ií]timo|cruzeiro/i.test(opt.value));
              } else if (tipoNormalizado === 'AÉREO OPERADORA') {
                optionFound = Array.from(tipoSelect.options).find(opt => /a[ée]reo/i.test(opt.value));
              } else if (tipoNormalizado === 'HOTEL') {
                optionFound = Array.from(tipoSelect.options).find(opt => /hotel|hospedagem/i.test(opt.value));
              } else if (tipoNormalizado === 'SEGURO') {
                optionFound = Array.from(tipoSelect.options).find(opt => /seguro/i.test(opt.value));
              }
            }

            if (optionFound) {
              tipoSelect.value = optionFound.value;
            } else if (tipoSelect.options.length > 1) {
              tipoSelect.selectedIndex = 1;
            }
            tipoSelect.dispatchEvent(new Event('change'));
          }

          if (primeiroProd.descricao) {
            const descInput = document.getElementById('prod-descricao') as HTMLInputElement;
            if (descInput) descInput.value = primeiroProd.descricao;
          }

          if (primeiroProd.dataServico) {
            const dataInput = document.getElementById('prod-data-servico') as HTMLInputElement;
            if (dataInput) {
              const [ano, mes, dia] = primeiroProd.dataServico.split('-');
              if (dia && mes && ano) {
                dataInput.value = `${dia}/${mes}/${ano}`;
              } else {
                dataInput.value = primeiroProd.dataServico;
              }
            }
          }

          if (primeiroProd.valorVenda && primeiroProd.valorVenda > 0) {
            const valorInput = document.getElementById('prod-valor-venda') as HTMLInputElement;
            if (valorInput) valorInput.value = formatMoney(primeiroProd.valorVenda);
          }

          // Se tiver múltiplos produtos no mesmo voucher (ex: Infotera com 2 hotéis ou Krooze com Marítimo + Taxa + Seguro)
          if (parsed.produtos.length > 1) {
            this.options.showToast(`Voucher multisserviço detectado! 1º item preenchido (${parsed.produtos.length} produtos encontrados).`, 'success');
          } else {
            this.options.showToast('Dados do voucher importados no formulário com sucesso!', 'success');
          }
        } else {
          const tipoSelect = document.getElementById('prod-tipo') as HTMLSelectElement;
          if (tipoSelect) {
            tipoSelect.value = 'AÉREO OPERADORA';
            tipoSelect.dispatchEvent(new Event('change'));
          }
          this.options.showToast('Dados do PNR importados no formulário com sucesso!', 'success');
        }

        pnrModalOverlay.remove();
      });
    });

    // Datas adicionais dinâmicas
    const btnAddData = document.getElementById('btn-add-data-adicional');
    btnAddData?.addEventListener('click', () => {
      const container = document.getElementById('container-datas-adicionais');
      if (!container) return;

      const rowId = `row-data-adicional-${Date.now()}`;
      const newRow = document.createElement('div');
      newRow.id = rowId;
      newRow.className = 'grid grid-cols-[1fr_1fr_auto] gap-2 items-end bg-slate-100/50 dark:bg-slate-800/30 p-2.5 rounded-lg border border-slate-200/40 dark:border-slate-800/40';
      newRow.innerHTML = `
        <div>
          <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">Rótulo (ex: Check-out)</label>
          <input type="text" placeholder="Rótulo" required class="prod-adicional-rotulo w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition duration-155" />
        </div>
        <div>
          <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">Data (DD/MM/AAAA)</label>
          <input type="text" placeholder="DD/MM/AAAA" required class="prod-adicional-data w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition duration-155" />
        </div>
        <button type="button" class="btn-remove-data-adicional p-2 hover:bg-rose-50/80 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-600 rounded-lg transition" title="Remover data">
          🗑️
        </button>
      `;
      container.appendChild(newRow);

      const dataInput = newRow.querySelector('.prod-adicional-data') as HTMLInputElement;
      dataInput.addEventListener('input', (ev) => {
        const target = ev.target as HTMLInputElement;
        let val = target.value;
        let digits = val.replace(/\D/g, '');
        if (digits.length > 8) digits = digits.slice(0, 8);
        target.value = formatDateBr(digits);
      });

      newRow.querySelector('.btn-remove-data-adicional')?.addEventListener('click', () => {
        newRow.remove();
      });
    });

    // Inclusão rápida a partir do PaxFlow Upsell Engine
    document.querySelectorAll('.btn-quick-add-upsell').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-upsell-tipo') || '';
        const desc = btn.getAttribute('data-upsell-desc') || '';
        const val = Number(btn.getAttribute('data-upsell-valor')) || 0;

        const selectTipo = document.getElementById('prod-tipo') as HTMLSelectElement | null;
        const inputDesc = document.getElementById('prod-descricao') as HTMLInputElement | null;
        const inputVenda = document.getElementById('prod-venda') as HTMLInputElement | null;
        const inputReserva = document.getElementById('prod-reserva') as HTMLInputElement | null;

        if (selectTipo) {
          const options = Array.from(selectTipo.options);
          const matched = options.find(o => {
            const txt = o.value.toLowerCase();
            if (cat === 'seguro' && txt.includes('seguro')) return true;
            if (cat === 'transfer' && (txt.includes('transfer') || txt.includes('traslado'))) return true;
            if (cat === 'passeio' && (txt.includes('passeio') || txt.includes('ingresso') || txt.includes('tour') || txt.includes('experi'))) return true;
            if (cat === 'hotel' && (txt.includes('hotel') || txt.includes('hospedagem'))) return true;
            return false;
          });
          if (matched) {
            selectTipo.value = matched.value;
            selectTipo.dispatchEvent(new Event('change'));
          }
        }

        if (inputDesc) {
          inputDesc.value = desc;
        }

        if (inputVenda) {
          inputVenda.value = formatCurrencyValue(val);
          inputVenda.dispatchEvent(new Event('input'));
        }

        if (inputReserva && !inputReserva.value) {
          inputReserva.value = (v.codigo_localizador || 'S/ LOC').toUpperCase();
        }

        const form = document.getElementById('form-novo-produto');
        if (form) {
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
          form.classList.add('ring-2', 'ring-indigo-500', 'transition-all');
          setTimeout(() => form.classList.remove('ring-2', 'ring-indigo-500'), 2000);
        }

        this.options.showToast(`Sugestão "${desc}" aplicada ao formulário!`, 'success');
      });
    });

    // Envio comercial via WhatsApp a partir do PaxFlow Upsell Engine
    document.querySelectorAll('.btn-whatsapp-upsell').forEach(btn => {
      btn.addEventListener('click', async () => {
        const rawMsg = btn.getAttribute('data-upsell-wa') || '';
        const msg = decodeURIComponent(rawMsg);
        const rawTelefone = (v.cliente?.telefone || '').replace(/\D/g, '');

        try {
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(msg);
          }
        } catch (_) {}

        let url = 'https://wa.me/?text=' + encodeURIComponent(msg);
        if (rawTelefone) {
          const numFinal = rawTelefone.startsWith('55') ? rawTelefone : `55${rawTelefone}`;
          url = `https://wa.me/${numFinal}?text=` + encodeURIComponent(msg);
        }

        window.open(url, '_blank');
        this.options.showToast('Mensagem comercial copiada e WhatsApp aberto!', 'success');
      });
    });

    // Dispensa de oportunidade no PaxFlow Upsell Engine (Persistência no Supabase - Zero localStorage)
    document.querySelectorAll('.btn-dismiss-upsell').forEach(btn => {
      btn.addEventListener('click', async () => {
        const oppId = btn.getAttribute('data-upsell-id') || '';
        const viagemId = btn.getAttribute('data-viagem-id') || v.id;

        if (!oppId || !viagemId) return;

        // Feedback visual imediato no card
        const card = document.getElementById(`upsell-card-${oppId}`);
        if (card) {
          card.style.opacity = '0.4';
          card.style.pointerEvents = 'none';
        }

        const res = await UpsellEngineService.dismissOpportunity(viagemId, oppId);

        if (res.success) {
          v.upsell_dispensados = [...(v.upsell_dispensados || []), oppId];
          if (card) {
            card.style.transition = 'all 0.3s ease';
            card.style.height = `${card.offsetHeight}px`;
            requestAnimationFrame(() => {
              card.style.opacity = '0';
              card.style.transform = 'translateY(-10px)';
              setTimeout(() => {
                card.remove();
                const containerList = document.getElementById('paxflow-upsell-cards-list');
                if (containerList && containerList.children.length === 0) {
                  const mainContainer = document.getElementById('paxflow-upsell-container');
                  if (mainContainer) mainContainer.remove();
                }
              }, 300);
            });
          }
          this.options.showToast('Oportunidade dispensada para esta viagem.', 'success');
        } else {
          if (card) {
            card.style.opacity = '1';
            card.style.pointerEvents = 'auto';
          }
          this.options.showToast(res.error || 'Erro ao dispensar oportunidade.', 'error');
        }
      });
    });

    // Submissão de Novo Produto
    const formNovoProduto = document.getElementById('form-novo-produto') as HTMLFormElement;
    formNovoProduto?.addEventListener('submit', async (e) => {
      e.preventDefault();

      const tipo = (document.getElementById('prod-tipo') as HTMLSelectElement).value;
      let fornecedor = (document.getElementById('prod-fornecedor') as HTMLInputElement).value.trim();
      let descricao = (document.getElementById('prod-descricao') as HTMLInputElement).value.trim() || 'Sem descrição';

      // Coleta campos dinâmicos
      const tipoConfig = this.options.tiposProduto.find(t => t.nome === tipo);
      const dadosAdicionais: Record<string, any> = {};

      if (tipoConfig && Array.isArray(tipoConfig.campos_adicionais)) {
        for (const campo of tipoConfig.campos_adicionais) {
          const el = document.getElementById(`prod-campo-${campo.id}`) as HTMLInputElement | HTMLSelectElement | null;
          if (el) {
            const val = el.value.trim();
            if (campo.obrigatorio && !val) {
              this.options.showToast(`O campo "${campo.label}" é obrigatório.`, 'error');
              return;
            }
            dadosAdicionais[campo.id] = val;

            if (campo.alvo === 'fornecedor' && val && val !== 'Outra' && val !== 'Outro') {
              fornecedor = val;
            } else if (campo.alvo === 'descricao' && val) {
              descricao = `[${val}] ${descricao}`;
            }
          }
        }
      }

      const reserva = (document.getElementById('prod-reserva') as HTMLInputElement).value.trim();
      const vendaRaw = (document.getElementById('prod-venda') as HTMLInputElement).value.trim();
      
      // Data do serviço e status removidos da UI: usam valores padrão (data de ida da viagem e status emitido)
      const dataServico = v.data_ida;
      const status = 'emitido';

      if (!reserva) {
        this.options.showToast('Por favor, info o Código (LOC) do serviço.', 'error');
        return;
      }
      
      const newLoc = reserva.trim().toUpperCase();
      const isLocConferido = !!this.locConferenciasMap[newLoc];
      if (isLocConferido) {
        this.options.showToast(`O LOC "${newLoc}" já está conferido pelo financeiro e encontra-se bloqueado.`, 'error');
        return;
      }

      if (reserva.length > 20) {
        this.options.showToast('O Código (LOC) deve ter no máximo 20 caracteres.', 'error');
        return;
      }
      if (/\s|[,;\/\\]/.test(reserva)) {
        this.options.showToast('Insira apenas um Código (LOC) por serviço.', 'error');
        return;
      }

      if (!novoProdutoValidator.validateAll()) {
        this.options.showToast('Preencha todos os campos obrigatórios com valores válidos.', 'error');
        return;
      }

      const venda = parseDoubleBr(vendaRaw);

      // Datas adicionais
      const datasAdicionais: { data: string; rotulo: string }[] = [];
      const rotuloInputs = formNovoProduto.querySelectorAll('.prod-adicional-rotulo') as NodeListOf<HTMLInputElement>;
      const dataInputs = formNovoProduto.querySelectorAll('.prod-adicional-data') as NodeListOf<HTMLInputElement>;
      
      let datesValid = true;
      for (let i = 0; i < rotuloInputs.length; i++) {
        const rotulo = rotuloInputs[i].value.trim();
        const dataBr = dataInputs[i].value.trim();
        if (!rotulo || !dataBr) {
          this.options.showToast('Preencha as datas adicionais.', 'error');
          datesValid = false;
          break;
        }

        const dataIso = formatBrDateToIso(dataBr);
        if (!dataIso || !validateDate(dataBr).isValid) {
          this.options.showToast(`A data "${dataBr}" para "${rotulo}" é inválida.`, 'error');
          datesValid = false;
          break;
        }

        datasAdicionais.push({ rotulo, data: dataIso });
      }

      // Coleta trechos aéreos do novo produto se aplicável
      const tipoUpper = (tipo || '').trim().toUpperCase();
      if (tipoUpper === 'AÉREO OPERADORA' || tipoUpper === 'AÉREO FACIAL') {
        const rows = formNovoProduto.querySelectorAll('.trecho-item-row');
        const trechos: any[] = [];
        let trechosValid = true;
        for (const row of Array.from(rows)) {
          const origem = (row.querySelector('.trecho-origem') as HTMLInputElement).value.trim();
          const destino = (row.querySelector('.trecho-destino') as HTMLInputElement).value.trim();
          const dataIdaRaw = (row.querySelector('.trecho-data-ida') as HTMLInputElement).value.trim();
          const dataVoltaRaw = (row.querySelector('.trecho-data-volta') as HTMLInputElement).value.trim();

          if (!origem || !destino || !dataIdaRaw) {
            this.options.showToast('Preencha os campos obrigatórios dos trechos (Origem, Destino e Data Ida).', 'error');
            trechosValid = false;
            break;
          }

          const dataIdaIso = formatBrDateToIso(dataIdaRaw);
          if (!dataIdaIso || !validateDate(dataIdaRaw).isValid) {
            this.options.showToast(`A data de ida "${dataIdaRaw}" do trecho é inválida.`, 'error');
            trechosValid = false;
            break;
          }

          let dataVoltaIso: string | null = null;
          if (dataVoltaRaw) {
            dataVoltaIso = formatBrDateToIso(dataVoltaRaw);
            if (!dataVoltaIso || !validateDate(dataVoltaRaw).isValid) {
              this.options.showToast(`A data de volta "${dataVoltaRaw}" do trecho é inválida.`, 'error');
              trechosValid = false;
              break;
            }
          }

          trechos.push({
            origem,
            destino,
            dataIda: dataIdaIso,
            dataVolta: dataVoltaIso || undefined
          });
        }

        if (!trechosValid) return;
        dadosAdicionais.trechos = trechos;
      }

      if (!datesValid) return;

      const isRav = isTipoRav(tipo);
      const isMkp = isTipoMarkup(tipo);
      const ravInicial = isRav ? venda : 0;
      const markupInicial = isMkp ? venda : 0;
      const tarifaInicial = (isRav || isMkp) ? 0 : venda;

      const payload = {
        viagem_id: v.id,
        tipo,
        fornecedor,
        descricao,
        codigo_reserva: reserva || null,
        valor_custo: 0,
        valor_venda: venda,
        tarifa: tarifaInicial,
        taxa: 0,
        comissao: 0,
        markup: markupInicial,
        rav: ravInicial,
        status,
        data_servico: dataServico,
        datas_adicionais: datasAdicionais,
        dados_adicionais: dadosAdicionais
      };

      try {
        const { data: novoProduto, error } = await supabase
          .from('produtos_viagem')
          .insert(payload)
          .select()
          .single();

        if (error) throw error;

        if (novoProduto && novoProduto.id) {
          this.selectedProductId = novoProduto.id;
        }

        this.options.showToast('Produto adicionado à viagem com sucesso!', 'success');
        formNovoProduto.reset();

        const containerDatas = document.getElementById('container-datas-adicionais');
        if (containerDatas) containerDatas.innerHTML = '';

        await this.options.onUpdate(this.currentLoadedViagem);
        await this.open(v.id, 'produtos');

        setTimeout(() => {
          const editorPane = document.getElementById('selected-product-editor-pane');
          if (editorPane) {
            editorPane.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 150);
      } catch (err: any) {
        console.error('Erro ao adicionar produto:', err);
        this.options.showToast('Erro ao adicionar produto.', 'error', err);
      }
    });

    // Inicializa o editor lateral se houver um produto selecionado
    if (selectedProduct) {
      this.setupProductEditor(selectedProduct, v);
    }

    // Inicializa os botões de copiar LOC
    this.setupCopyLocListeners();
  }

  private setupProductEditor(selectedProduct: any, v: any): void {
    this.selectedProductDirty = false;

    const closeEditor = () => {
      this.selectedProductId = null;
      this.selectedProductDirty = false;
      this.open(v.id, 'produtos');
    };
    document.getElementById('btn-close-product-editor')?.addEventListener('click', closeEditor);
    document.getElementById('edit-btn-cancelar-lateral')?.addEventListener('click', closeEditor);
    document.getElementById('btn-novo-produto-trigger-topo')?.addEventListener('click', closeEditor);

    const prod = selectedProduct;
    const prodId = prod.id;
    const formEditProd = document.getElementById(`form-editar-produto-lateral-${prodId}`) as HTMLFormElement;
    if (!formEditProd) return;

    const marcarComoDirty = () => {
      if (!this.selectedProductDirty) {
        this.selectedProductDirty = true;
        this.atualizarBotoesPagamentoLoc();
      }
    };

    formEditProd.addEventListener('input', marcarComoDirty);
    formEditProd.addEventListener('change', marcarComoDirty);

    const isLocConferido = !!this.locConferenciasMap[prod.codigo_reserva || ''];

    const editarProdutoValidator = setupFormValidation(`form-editar-produto-lateral-${prodId}`, [
      { id: `edit-prod-venda-${prodId}`, type: 'currency' },
      { id: `edit-prod-taxa-${prodId}`, type: 'currency', required: false },
      { id: `edit-prod-comissao-${prodId}`, type: 'currency', required: false },
      { id: `edit-prod-markup-${prodId}`, type: 'currency', required: false },
      { id: `edit-prod-rav-${prodId}`, type: 'currency', required: false }
    ]);

    const editTipoSelect = document.getElementById(`edit-prod-tipo-${prodId}`) as HTMLSelectElement;
    const editCondContainer = document.getElementById(`edit-container-campos-condicionais-${prodId}`) as HTMLElement;
    const editFornecedorInput = document.getElementById(`edit-prod-fornecedor-${prodId}`) as HTMLInputElement;

    const renderDynamicFields = (tipo: string, currentData: any) => {
      const tipoConfig = this.options.tiposProduto.find(t => t.nome === tipo);
      if (tipoConfig && Array.isArray(tipoConfig.campos_adicionais) && tipoConfig.campos_adicionais.length > 0) {
        editCondContainer.classList.remove('hidden');
        let fieldsHTML = '';
        tipoConfig.campos_adicionais.forEach((campo: any) => {
          const requiredAttr = campo.obrigatorio ? 'required' : '';
          const label = `${campo.label}${campo.obrigatorio ? ' *' : ''}`;
          const currentVal = currentData[campo.id] || '';

          if (campo.tipo === 'select') {
            const options = Array.isArray(campo.opcoes) ? campo.opcoes : [];
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <select id="edit-prod-campo-${campo.id}-${prodId}" ${requiredAttr} class="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition duration-155">
                  <option value="" disabled ${!currentVal ? 'selected' : ''}>Selecione...</option>
                  ${options.map((opt: string) => `<option value="${opt}" ${opt === currentVal ? 'selected' : ''}>${opt}</option>`).join('')}
                </select>
              </div>
            `;
          } else if (campo.tipo === 'number') {
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <input type="number" id="edit-prod-campo-${campo.id}-${prodId}" ${requiredAttr} value="${currentVal}" placeholder="${campo.placeholder || ''}" class="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition duration-155" />
              </div>
            `;
          } else {
            fieldsHTML += `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">${label}</label>
                <input type="text" id="edit-prod-campo-${campo.id}-${prodId}" ${requiredAttr} value="${currentVal}" placeholder="${campo.placeholder || ''}" class="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs transition duration-155" />
              </div>
            `;
          }
        });

        editCondContainer.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${fieldsHTML}</div>`;

        tipoConfig.campos_adicionais.forEach((campo: any) => {
          const inputEl = document.getElementById(`edit-prod-campo-${campo.id}-${prodId}`);
          if (inputEl) {
            inputEl.addEventListener('change', (ev: any) => {
              const val = ev.target.value;
              if (campo.alvo === 'fornecedor' && val && val !== 'Outra' && val !== 'Outro') {
                editFornecedorInput.value = val;
              }
            });
          }
        });
      } else {
        editCondContainer.classList.add('hidden');
        editCondContainer.innerHTML = '';
      }
    };

    renderDynamicFields(prod.tipo, prod.dados_adicionais || {});

    editTipoSelect?.addEventListener('change', () => {
      renderDynamicFields(editTipoSelect.value, {});

      const editSecaoTrechos = document.getElementById(`edit-secao-trechos-${prodId}`);
      const editContainerTrechos = document.getElementById(`edit-container-trechos-${prodId}`);
      const editTipoUpper = (editTipoSelect.value || '').trim().toUpperCase();
      if (editTipoUpper === 'AÉREO OPERADORA' || editTipoUpper === 'AÉREO FACIAL') {
        editSecaoTrechos?.classList.remove('hidden');
        if (editContainerTrechos && editContainerTrechos.childElementCount === 0) {
          this.addNewTrechoRow(editContainerTrechos, 0, '', '', '', '', isLocConferido);
        }
      } else {
        editSecaoTrechos?.classList.add('hidden');
        if (editContainerTrechos) {
          const rows = editContainerTrechos.querySelectorAll('.trecho-item-row');
          rows.forEach((row: any) => {
            if (row._autocompletes) {
              row._autocompletes.forEach((ac: any) => ac.destroy());
            }
          });
          editContainerTrechos.innerHTML = '';
        }
      }
    });

    // Trechos Aéreos
    const editContainerTrechos = document.getElementById(`edit-container-trechos-${prodId}`) as HTMLElement;
    if (editContainerTrechos) {
      if (prod.dados_adicionais && Array.isArray(prod.dados_adicionais.trechos)) {
        prod.dados_adicionais.trechos.forEach((t: any, idx: number) => {
          this.addNewTrechoRow(
            editContainerTrechos,
            idx,
            t.origem,
            t.destino,
            t.dataIda ? t.dataIda.split('-').reverse().join('/') : '',
            t.dataVolta ? t.dataVolta.split('-').reverse().join('/') : '',
            isLocConferido
          );
        });
      }

      document.getElementById(`edit-btn-add-trecho-${prodId}`)?.addEventListener('click', () => {
        const nextIndex = editContainerTrechos.querySelectorAll('.trecho-item-row').length;
        this.addNewTrechoRow(editContainerTrechos, nextIndex, '', '', '', '', isLocConferido);
        marcarComoDirty();
      });
    }

    // Datas adicionais
    const editContainerDatas = document.getElementById(`edit-container-datas-adicionais-${prodId}`) as HTMLElement;
    const addDateRow = (rotulo: string, dataIso: string) => {
      const dataBr = dataIso ? dataIso.split('-').reverse().join('/') : '';
      const rowId = `row-edit-data-adicional-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newRow = document.createElement('div');
      newRow.id = rowId;
      newRow.className = 'grid grid-cols-[1fr_1fr_auto] gap-2 items-end bg-slate-100/50 dark:bg-slate-800/30 p-2 rounded-lg border border-slate-200/40 dark:border-slate-800/40';
      newRow.innerHTML = `
        <div>
          <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">Rótulo</label>
          <input type="text" placeholder="Rótulo" value="${rotulo}" required class="edit-prod-adicional-rotulo w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs" />
        </div>
        <div>
          <label class="block text-[8px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-0.5">Data</label>
          <input type="text" placeholder="DD/MM/AAAA" value="${dataBr}" required class="edit-prod-adicional-data w-full px-2 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-100 font-semibold text-xs" />
        </div>
        <button type="button" class="edit-btn-remove-data-adicional p-2 hover:bg-rose-50/80 dark:hover:bg-rose-950/20 text-slate-400 hover:text-rose-600 rounded-lg transition" title="Remover data">
          🗑️
        </button>
      `;
      editContainerDatas.appendChild(newRow);

      const rotuloInput = newRow.querySelector('.edit-prod-adicional-rotulo') as HTMLInputElement;
      rotuloInput?.addEventListener('input', marcarComoDirty);

      const dataInput = newRow.querySelector('.edit-prod-adicional-data') as HTMLInputElement;
      dataInput.addEventListener('input', (ev) => {
        const target = ev.target as HTMLInputElement;
        let val = target.value;
        let digits = val.replace(/\D/g, '');
        if (digits.length > 8) digits = digits.slice(0, 8);
        target.value = formatDateBr(digits);
        marcarComoDirty();
      });

      newRow.querySelector('.edit-btn-remove-data-adicional')?.addEventListener('click', () => {
        newRow.remove();
        marcarComoDirty();
      });
    };

    if (Array.isArray(prod.datas_adicionais)) {
      prod.datas_adicionais.forEach((d: any) => {
        addDateRow(d.rotulo, d.data);
      });
    }

    document.getElementById(`edit-btn-add-data-adicional-${prodId}`)?.addEventListener('click', () => {
      addDateRow('', '');
      marcarComoDirty();
    });

    const editVendaInput = document.getElementById(`edit-prod-venda-${prodId}`) as HTMLInputElement;
    const editTaxaInput = document.getElementById(`edit-prod-taxa-${prodId}`) as HTMLInputElement;
    const editComissaoInput = document.getElementById(`edit-prod-comissao-${prodId}`) as HTMLInputElement;
    const editMarkupInput = document.getElementById(`edit-prod-markup-${prodId}`) as HTMLInputElement;
    const editRavInput = document.getElementById(`edit-prod-rav-${prodId}`) as HTMLInputElement;
    const editTarifaInput = document.getElementById(`edit-prod-tarifa-${prodId}`) as HTMLInputElement;
    const totalDistEl = document.getElementById(`edit-det-total-distribuido-${prodId}`) as HTMLElement;
    const rentabilidadeEl = document.getElementById(`edit-det-rentabilidade-${prodId}`) as HTMLElement;
    const saldoPendEl = document.getElementById(`edit-det-saldo-pendente-${prodId}`) as HTMLElement;

    const atualizarVisibilidadeCampos = (tipo: string) => {
      const isRav = isTipoRav(tipo);
      const isMkp = isTipoMarkup(tipo);
      const isOutro = !isRav && !isMkp;

      const cTaxa = document.getElementById(`container-campo-taxa-${prodId}`);
      const cComissao = document.getElementById(`container-campo-comissao-${prodId}`);
      const cMarkup = document.getElementById(`container-campo-markup-${prodId}`);
      const cRav = document.getElementById(`container-campo-rav-${prodId}`);
      const cTarifa = document.getElementById(`container-campo-tarifa-${prodId}`);

      if (cTaxa) cTaxa.className = isOutro ? '' : 'hidden';
      if (cComissao) cComissao.className = isOutro ? '' : 'hidden';
      if (cMarkup) cMarkup.className = isMkp ? '' : 'hidden';
      if (cRav) cRav.className = isRav ? '' : 'hidden';
      if (cTarifa) cTarifa.className = isOutro ? '' : 'hidden';

      if (isRav && editRavInput && editVendaInput) {
        if (!editRavInput.value || parseDoubleBr(editRavInput.value) === 0) {
          editRavInput.value = editVendaInput.value;
        }
      }
      if (isMkp && editMarkupInput && editVendaInput) {
        if (!editMarkupInput.value || parseDoubleBr(editMarkupInput.value) === 0) {
          editMarkupInput.value = editVendaInput.value;
        }
      }
    };

    const toggleFieldsState = (enabled: boolean) => {
      const fields = [editTaxaInput, editComissaoInput, editMarkupInput, editRavInput];
      fields.forEach(el => {
        if (!el) return;
        if (enabled) {
          el.removeAttribute('readonly');
          el.classList.remove('cursor-not-allowed', 'text-slate-500', 'dark:text-slate-400', 'bg-slate-50', 'dark:bg-slate-900');
          el.classList.add('bg-transparent', 'text-slate-800', 'dark:text-slate-100');
        } else {
          el.setAttribute('readonly', 'readonly');
          el.classList.remove('bg-transparent', 'text-slate-800', 'dark:text-slate-100');
          el.classList.add('cursor-not-allowed', 'text-slate-500', 'dark:text-slate-400', 'bg-slate-50', 'dark:bg-slate-900');
        }
      });
    };

    const recalcularValoresLocais = () => {
      if (!editVendaInput || !totalDistEl || !saldoPendEl || !rentabilidadeEl) return;
      const tipoAtual = editTipoSelect ? editTipoSelect.value : prod.tipo;
      const venda = parseDoubleBr(editVendaInput.value) || 0;

      let tarifa = 0;
      let taxa = 0;
      let comissao = 0;
      let markup = 0;
      let rav = 0;
      let totalDist = 0;
      let rentabilidade = 0;
      let saldoPend = 0;

      if (isTipoRav(tipoAtual)) {
        rav = editRavInput ? (parseDoubleBr(editRavInput.value) || 0) : 0;
        totalDist = rav;
        saldoPend = Math.abs(venda - rav) < 0.01 ? 0 : venda - rav;
        rentabilidade = rav * 0.88;
      } else if (isTipoMarkup(tipoAtual)) {
        markup = editMarkupInput ? (parseDoubleBr(editMarkupInput.value) || 0) : 0;
        totalDist = markup;
        saldoPend = Math.abs(venda - markup) < 0.01 ? 0 : venda - markup;
        rentabilidade = markup;
      } else {
        taxa = editTaxaInput ? (parseDoubleBr(editTaxaInput.value) || 0) : 0;
        comissao = editComissaoInput ? (parseDoubleBr(editComissaoInput.value) || 0) : 0;
        markup = editMarkupInput ? (parseDoubleBr(editMarkupInput.value) || 0) : 0;
        rav = editRavInput ? (parseDoubleBr(editRavInput.value) || 0) : 0;
        tarifa = venda - (taxa + comissao + markup + rav);
        if (Math.abs(tarifa) < 0.01) {
          tarifa = 0;
        }
        totalDist = tarifa + taxa + comissao + markup + rav;
        saldoPend = Math.abs(venda - totalDist) < 0.01 ? 0 : venda - totalDist;
        rentabilidade = comissao + markup + (rav * 0.88);
        if (editTarifaInput) {
          editTarifaInput.value = formatCurrencyValue(tarifa);
        }
      }

      const totalDistVal = isNaN(totalDist) ? 0 : totalDist;
      const saldoPendVal = isNaN(saldoPend) ? 0 : saldoPend;

      totalDistEl.textContent = `R$ ${totalDistVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      rentabilidadeEl.textContent = `R$ ${rentabilidade.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      saldoPendEl.textContent = `R$ ${saldoPendVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      if (rentabilidade >= 0) {
        rentabilidadeEl.className = 'font-black text-emerald-600 dark:text-emerald-400';
      } else {
        rentabilidadeEl.className = 'font-black text-rose-600 dark:text-rose-400';
      }

      if (Math.abs(saldoPend) > 0.01) {
        saldoPendEl.className = 'font-black text-rose-600 dark:text-rose-400';
      } else {
        saldoPendEl.className = 'font-black text-emerald-600 dark:text-emerald-400';
      }

      // Atualiza a barra de status de detalhamento visual
      const progressoPercentEl = document.getElementById(`edit-det-progresso-percent-${prodId}`);
      const progressoBarEl = document.getElementById(`edit-det-progresso-bar-${prodId}`);
      if (progressoPercentEl && progressoBarEl) {
        if (venda <= 0) {
          progressoPercentEl.textContent = 'Sem Valor de Venda';
          progressoPercentEl.className = 'text-[10px] font-bold text-slate-400';
          progressoBarEl.style.width = '0%';
          progressoBarEl.className = 'h-full bg-slate-300 dark:bg-slate-700 rounded-full transition-all duration-300';
        } else if (Math.abs(saldoPend) <= 0.01) {
          progressoPercentEl.textContent = '✅ 100% OK (Totalmente Detalhado)';
          progressoPercentEl.className = 'text-[10px] font-black text-emerald-600 dark:text-emerald-400';
          progressoBarEl.style.width = '100%';
          progressoBarEl.className = 'h-full bg-emerald-500 rounded-full transition-all duration-300';
        } else {
          const percent = Math.max(0, Math.min(100, Math.round((totalDist / venda) * 100)));
          progressoPercentEl.textContent = `⏳ ${percent}% Detalhado`;
          progressoPercentEl.className = 'text-[10px] font-black text-amber-600 dark:text-amber-400';
          progressoBarEl.style.width = `${percent}%`;
          progressoBarEl.className = 'h-full bg-amber-500 rounded-full transition-all duration-300';
        }
      }
    };

    if (editTipoSelect) {
      editTipoSelect.addEventListener('change', () => {
        atualizarVisibilidadeCampos(editTipoSelect.value);
        recalcularValoresLocais();
      });
    }

    if (editVendaInput) {
      editVendaInput.addEventListener('input', () => {
        const tipoAtual = editTipoSelect ? editTipoSelect.value : prod.tipo;
        const venda = parseDoubleBr(editVendaInput.value) || 0;
        toggleFieldsState(venda > 0);

        if (isTipoRav(tipoAtual) && editRavInput) {
          editRavInput.value = editVendaInput.value;
        } else if (isTipoMarkup(tipoAtual) && editMarkupInput) {
          editMarkupInput.value = editVendaInput.value;
        }

        recalcularValoresLocais();
      });
    }

    [editTaxaInput, editComissaoInput, editMarkupInput, editRavInput].forEach(inp => {
      inp?.addEventListener('input', recalcularValoresLocais);
    });

    if (editVendaInput) {
      const initialVenda = parseDoubleBr(editVendaInput.value) || 0;
      toggleFieldsState(initialVenda > 0);
    }
    atualizarVisibilidadeCampos(editTipoSelect ? editTipoSelect.value : prod.tipo);
    recalcularValoresLocais();

    formEditProd.addEventListener('submit', async (e) => {
      e.preventDefault();

      const editTipo = editTipoSelect.value;
      const editFornecedor = editFornecedorInput.value.trim();
      const editDescricao = (document.getElementById(`edit-prod-descricao-${prodId}`) as HTMLInputElement).value.trim() || 'Sem descrição';
      const editReserva = (document.getElementById(`edit-prod-reserva-${prodId}`) as HTMLInputElement).value.trim();
      
      // Data do serviço e status removidos da UI: usam valores padrão (data de ida da viagem e status atual/emitido)
      const editDataServico = v.data_ida;
      const editStatus = prod.status || 'emitido';

      const oldLoc = (prod.codigo_reserva || '').trim().toUpperCase();
      const newLoc = editReserva.trim().toUpperCase();
      const isOldLocConferido = !!this.locConferenciasMap[oldLoc];
      const isNewLocConferido = !!this.locConferenciasMap[newLoc];
      if (isOldLocConferido || isNewLocConferido) {
        this.options.showToast('Este LOC está conferido pelo financeiro e encontra-se bloqueado para alterações.', 'error');
        return;
      }

      if (!editReserva) {
        this.options.showToast('Por favor, informe o Código (LOC) do serviço.', 'error');
        return;
      }
      if (editReserva.length > 20) {
        this.options.showToast('O Código (LOC) deve ter no máximo 20 caracteres.', 'error');
        return;
      }
      if (/\s|[,;\/\\]/.test(editReserva)) {
        this.options.showToast('Insira apenas um Código (LOC) por serviço.', 'error');
        return;
      }

      if (!editarProdutoValidator.validateAll()) {
        this.options.showToast('Preencha todos os campos obrigatórios com valores válidos.', 'error');
        return;
      }



      const venda = parseDoubleBr(editVendaInput.value) || 0;
      let taxa = 0;
      let comissao = 0;
      let markup = 0;
      let rav = 0;
      let tarifa = 0;

      if (isTipoRav(editTipo)) {
        rav = editRavInput ? (parseDoubleBr(editRavInput.value) || venda) : venda;
        if (Math.abs(venda - rav) > 0.01) {
          this.options.showToast(`O valor da RAV deve ser igual ao Valor de Venda do produto.`, 'error');
          return;
        }
      } else if (isTipoMarkup(editTipo)) {
        markup = editMarkupInput ? (parseDoubleBr(editMarkupInput.value) || venda) : venda;
        if (Math.abs(venda - markup) > 0.01) {
          this.options.showToast(`O valor do Markup deve ser igual ao Valor de Venda do produto.`, 'error');
          return;
        }
      } else {
        taxa = editTaxaInput ? (parseDoubleBr(editTaxaInput.value) || 0) : 0;
        comissao = editComissaoInput ? (parseDoubleBr(editComissaoInput.value) || 0) : 0;
        tarifa = venda - (taxa + comissao);
        if (Math.abs(tarifa) < 0.01) tarifa = 0;

        const totalDist = tarifa + taxa + comissao;
        if (Math.abs(venda - totalDist) > 0.01) {
          this.options.showToast(`O valor total distribuído deve ser igual ao Valor de Venda do produto.`, 'error');
          return;
        }
      }

      // Dynamic fields
      const tipoConfig = this.options.tiposProduto.find(t => t.nome === editTipo);
      const editDadosAdicionais: Record<string, any> = {};
      if (tipoConfig && Array.isArray(tipoConfig.campos_adicionais)) {
        for (const campo of tipoConfig.campos_adicionais) {
          const el = document.getElementById(`edit-prod-campo-${campo.id}-${prodId}`) as HTMLInputElement | HTMLSelectElement | null;
          if (el) {
            const val = el.value.trim();
            if (campo.obrigatorio && !val) {
              this.options.showToast(`O campo "${campo.label}" é obrigatório.`, 'error');
              return;
            }
            editDadosAdicionais[campo.id] = val;
          }
        }
      }

      // Additional dates
      const editDatasAdicionais: { data: string; rotulo: string }[] = [];
      const rotuloInputs = formEditProd.querySelectorAll('.edit-prod-adicional-rotulo') as NodeListOf<HTMLInputElement>;
      const dataInputs = formEditProd.querySelectorAll('.edit-prod-adicional-data') as NodeListOf<HTMLInputElement>;
      
      let datesValid = true;
      for (let i = 0; i < rotuloInputs.length; i++) {
        const rotulo = rotuloInputs[i].value.trim();
        const dataBr = dataInputs[i].value.trim();
        if (!rotulo || !dataBr) {
          this.options.showToast('Preencha as datas adicionais.', 'error');
          datesValid = false;
          break;
        }

        const dataIso = formatBrDateToIso(dataBr);
        if (!dataIso || !validateDate(dataBr).isValid) {
          this.options.showToast(`A data "${dataBr}" para "${rotulo}" é inválida.`, 'error');
          datesValid = false;
          break;
        }

        editDatasAdicionais.push({ rotulo, data: dataIso });
      }

      // Coleta trechos aéreos do editor lateral se aplicável
      const editTipoUpper = (editTipo || '').trim().toUpperCase();
      if (editTipoUpper === 'AÉREO OPERADORA' || editTipoUpper === 'AÉREO FACIAL') {
        const rows = formEditProd.querySelectorAll('.trecho-item-row');
        const trechos: any[] = [];
        let trechosValid = true;
        for (const row of Array.from(rows)) {
          const origem = (row.querySelector('.trecho-origem') as HTMLInputElement).value.trim();
          const destino = (row.querySelector('.trecho-destino') as HTMLInputElement).value.trim();
          const dataIdaRaw = (row.querySelector('.trecho-data-ida') as HTMLInputElement).value.trim();
          const dataVoltaRaw = (row.querySelector('.trecho-data-volta') as HTMLInputElement).value.trim();

          if (!origem || !destino || !dataIdaRaw) {
            this.options.showToast('Preencha os campos obrigatórios dos trechos (Origem, Destino e Data Ida).', 'error');
            trechosValid = false;
            break;
          }

          const dataIdaIso = formatBrDateToIso(dataIdaRaw);
          if (!dataIdaIso || !validateDate(dataIdaRaw).isValid) {
            this.options.showToast(`A data de ida "${dataIdaRaw}" do trecho é inválida.`, 'error');
            trechosValid = false;
            break;
          }

          let dataVoltaIso: string | null = null;
          if (dataVoltaRaw) {
            dataVoltaIso = formatBrDateToIso(dataVoltaRaw);
            if (!dataVoltaIso || !validateDate(dataVoltaRaw).isValid) {
              this.options.showToast(`A data de volta "${dataVoltaRaw}" do trecho é inválida.`, 'error');
              trechosValid = false;
              break;
            }
          }

          trechos.push({
            origem,
            destino,
            dataIda: dataIdaIso,
            dataVolta: dataVoltaIso || undefined
          });
        }

        if (!trechosValid) return;
        editDadosAdicionais.trechos = trechos;
      }

      if (!datesValid) return;

      const payload = {
        tipo: editTipo,
        fornecedor: editFornecedor,
        descricao: editDescricao,
        codigo_reserva: editReserva || null,
        valor_custo: tarifa + taxa,
        valor_venda: venda,
        tarifa: tarifa,
        taxa: taxa,
        comissao: comissao,
        markup: markup,
        rav: rav,
        status: editStatus,
        data_servico: editDataServico,
        datas_adicionais: editDatasAdicionais,
        dados_adicionais: editDadosAdicionais
      };

      try {
        const { error } = await supabase
          .from('produtos_viagem')
          .update(payload)
          .eq('id', prodId);

        const submitBtn = formEditProd.querySelector('button[type="submit"]') as HTMLButtonElement;
        if (submitBtn) {
          submitBtn.innerHTML = `<span>✅ Salvo com Sucesso!</span>`;
          submitBtn.className = submitBtn.className.replace(/bg-indigo-600 hover:bg-indigo-700/g, 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30');
        }

        this.options.showToast('Produto atualizado com sucesso!', 'success');
        this.selectedProductId = prodId;
        this.selectedProductDirty = false;

        await this.options.onUpdate(this.currentLoadedViagem);
        
        setTimeout(async () => {
          await this.open(v.id, 'produtos');
        }, 500);
      } catch (err: any) {
        console.error('Erro ao editar produto lateral:', err);
        this.options.showToast('Erro ao editar produto.', 'error', err);
      }
    });
  }

  /**
   * Recalcula e atualiza instantaneamente no DOM todos os indicadores financeiros
   * da aba de produtos (Valor da Viagem, Total em Produtos, Alocação e Rentabilidade)
   */
  public atualizarPainelFinanceiroProdutos(): void {
    const tripId = this.tripId;
    const viagem = this.options.viagens.find(x => x.id === tripId);
    const inputValorViagem = document.getElementById('edit-viagem-valor') as HTMLInputElement | null;
    let valorTotalViagem = 0;

    if (inputValorViagem && inputValorViagem.value && inputValorViagem.value.trim() !== '') {
      valorTotalViagem = parseDoubleBr(inputValorViagem.value);
    } else if (this.currentLoadedViagem?.valor_total !== undefined && this.currentLoadedViagem?.valor_total !== null) {
      valorTotalViagem = Number(this.currentLoadedViagem.valor_total) || 0;
    } else if (viagem) {
      valorTotalViagem = Number(viagem.valor_total) || 0;
    }

    const produtos = (this.currentLoadedViagem?.produtos && Array.isArray(this.currentLoadedViagem.produtos))
      ? this.currentLoadedViagem.produtos
      : (viagem?.produtos || []);

    const totalProdutos = produtos.reduce((sum: number, p: any) => sum + (Number(p.valor_venda) || 0), 0);
    let totalRentabilidade = 0;
    let totalMarkup = 0;
    let totalRav = 0;
    produtos.forEach((p: any) => {
      const calc = calcularFinanceiroProduto(p);
      totalRentabilidade += calc.rentabilidade;
      totalMarkup += calc.markup;
      totalRav += calc.rav;
    });

    let saldoPendente = valorTotalViagem - totalProdutos;
    if (Math.abs(saldoPendente) < 0.01) {
      saldoPendente = 0;
    }

    const finValorVenda = document.getElementById('fin-valor-venda');
    const finValorProdutos = document.getElementById('fin-valor-produtos');
    const finValorPendente = document.getElementById('fin-valor-pendente');
    const finLabelPendente = document.getElementById('fin-label-pendente');
    const finValorRentabilidade = document.getElementById('fin-valor-rentabilidade');
    if (finValorVenda) {
      finValorVenda.textContent = `R$ ${valorTotalViagem.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (finValorProdutos) {
      finValorProdutos.textContent = `R$ ${totalProdutos.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (finValorPendente) {
      if (Math.abs(saldoPendente) < 0.01) {
        finValorPendente.textContent = '100% Alocado (R$ 0,00)';
        finValorPendente.className = 'text-sm font-black text-emerald-600 dark:text-emerald-400';
        if (finLabelPendente) finLabelPendente.textContent = 'Alocação de Produtos';
      } else if (saldoPendente < 0) {
        const excedente = Math.abs(saldoPendente);
        finValorPendente.textContent = `+ R$ ${excedente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        finValorPendente.className = 'text-sm font-black text-amber-600 dark:text-amber-400';
        if (finLabelPendente) finLabelPendente.textContent = 'Excedente em Produtos';
      } else {
        finValorPendente.textContent = `Faltam R$ ${saldoPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        finValorPendente.className = 'text-sm font-black text-blue-600 dark:text-blue-400';
        if (finLabelPendente) finLabelPendente.textContent = 'Aguardando Alocação';
      }
    }
    if (finValorRentabilidade) {
      finValorRentabilidade.textContent = `R$ ${totalRentabilidade.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    const finValorMkpRav = document.getElementById('fin-valor-mkp-rav');
    if (finValorMkpRav) {
      if (totalMarkup > 0 || totalRav > 0) {
        const parts: string[] = [];
        if (totalMarkup > 0) {
          parts.push(`MKP: R$ ${totalMarkup.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        }
        if (totalRav > 0) {
          parts.push(`RAV: R$ ${totalRav.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        }
        finValorMkpRav.innerHTML = parts.map(p => `<span>${p}</span>`).join('');
        finValorMkpRav.classList.remove('hidden');
      } else {
        finValorMkpRav.innerHTML = '';
        finValorMkpRav.classList.add('hidden');
      }
    }
  }

  private async loadAndRenderProdutosViagem(tripId: string): Promise<void> {
    const container = document.getElementById('lista-produtos-viagem-container');
    if (!container) return;

    let produtos: any[] = [];

    // 1. Reutiliza produtos já carregados na consulta principal da viagem se existirem
    if (this.currentLoadedViagem?.produtos && Array.isArray(this.currentLoadedViagem.produtos) && this.currentLoadedViagem.produtos.length > 0) {
      produtos = this.currentLoadedViagem.produtos;
    } else {
      // Caso contrário, busca na tabela produtos_viagem
      try {
        const { data, error } = await supabase
          .from('produtos_viagem')
          .select('*')
          .eq('viagem_id', tripId)
          .order('created_at', { ascending: true });

        if (!error && data) {
          produtos = data;
        }
      } catch (err: any) {
        console.warn('Busca direta de produtos falhou ou foi bloqueada por RLS:', err);
      }

      // Se vazio e estiver em atendimento compartilhado (Co-Piloto), chama a RPC SECURITY DEFINER
      if (produtos.length === 0) {
        try {
          const { data: rpcProds, error: rpcErr } = await supabase.rpc('obter_produtos_co_piloto', { p_trip_id: tripId });
          if (!rpcErr && rpcProds && Array.isArray(rpcProds) && rpcProds.length > 0) {
            produtos = rpcProds;
          }
        } catch (e) {
          console.warn('RPC obter_produtos_co_piloto nao disponivel:', e);
        }
      }

      // Sincroniza o estado em memória da viagem carregada com os produtos reais
      if (this.currentLoadedViagem) {
        this.currentLoadedViagem.produtos = produtos;
      }
    }

    // 2. Reutiliza formas de recebimento e loc_pagamentos já obtidos em cache
    let formasAtivas: any[] = this.cachedFormasRecebimento || [];
    let locPagamentos: any[] = this.cachedLocPagamentos || [];

    if ((formasAtivas.length === 0 || locPagamentos.length === 0) && !this.options.isFallbackMode) {
      try {
        if (formasAtivas.length === 0) {
          const { data: dataFormas } = await supabase
            .from('formas_recebimento')
            .select('*')
            .eq('ativo', true);
          if (dataFormas) formasAtivas = dataFormas;
        }

        if (locPagamentos.length === 0) {
          const { data: dataPags } = await supabase
            .from('loc_pagamentos')
            .select('*, formas_recebimento(*)')
            .eq('viagem_id', tripId);
          if (dataPags) {
            locPagamentos = dataPags;
            this.cachedLocPagamentos = dataPags;
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar pagamentos/formas do Supabase:', err);
      }
    }

    // Atualiza os cards superiores de métricas financeiras da aba de produtos
    this.atualizarPainelFinanceiroProdutos();

    if (produtos.length === 0) {
      container.innerHTML = `
        <p class="text-center text-xs text-slate-400 font-medium py-6">
          Nenhum produto cadastrado para esta viagem.
        </p>
      `;
      return;
    }

    let commentsCountMap: { [key: string]: number } = {};
    produtos.forEach(p => { commentsCountMap[p.id] = 0; });
    
    if (!this.options.isFallbackMode) {
      try {
        const productIds = produtos.map(p => p.id);
        const { data: commentsCountData } = await supabase
          .from('comentarios')
          .select('item_id')
          .eq('tipo_item', 'produto')
          .in('item_id', productIds);

        if (commentsCountData) {
          commentsCountData.forEach(c => {
            commentsCountMap[c.item_id] = (commentsCountMap[c.item_id] || 0) + 1;
          });
        }
      } catch (errComm) {
        console.warn('Erro ao carregar contagem de comentários:', errComm);
      }
    }

    const datalist = document.getElementById('existing-locs-list');
    if (datalist) {
      const uniqueLocs = Array.from(new Set(
        produtos
          .map(p => (p.codigo_reserva || '').trim().toUpperCase())
          .filter(loc => loc.length > 0)
      ));
      datalist.innerHTML = uniqueLocs.map(loc => `<option value="${loc}"></option>`).join('');
    }

    const produtosAgrupados: {
      [locKey: string]: {
        loc: string;
        produtos: any[];
        valorVendaTotal: number;
        valorTaxasTotal: number;
        valorRentabilidadeTotal: number;
        valorMarkupTotal: number;
        valorRavTotal: number;
        isGroupDetalhado: boolean;
      }
    } = {};

    produtos.forEach(p => {
      const locKey = (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase();
      if (!produtosAgrupados[locKey]) {
        produtosAgrupados[locKey] = {
          loc: locKey,
          produtos: [],
          valorVendaTotal: 0,
          valorTaxasTotal: 0,
          valorRentabilidadeTotal: 0,
          valorMarkupTotal: 0,
          valorRavTotal: 0,
          isGroupDetalhado: true
        };
      }

      const calc = calcularFinanceiroProduto(p);
      produtosAgrupados[locKey].produtos.push(p);
      produtosAgrupados[locKey].valorVendaTotal += calc.venda;
      produtosAgrupados[locKey].valorTaxasTotal += calc.taxa;
      produtosAgrupados[locKey].valorRentabilidadeTotal += calc.rentabilidade;
      produtosAgrupados[locKey].valorMarkupTotal += calc.markup;
      produtosAgrupados[locKey].valorRavTotal += calc.rav;

      if (!calc.isDetalhado) {
        produtosAgrupados[locKey].isGroupDetalhado = false;
      }
    });

    // Auto-expande o LOC do produto selecionado/em foco (caso exista)
    if (this.selectedProductId) {
      const prodSelected = produtos.find(p => p.id === this.selectedProductId);
      if (prodSelected) {
        const selLocKey = (prodSelected.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase();
        this.expandedLocKeys.add(selLocKey);
      }
    }

    container.innerHTML = Object.values(produtosAgrupados).map(grupo => {
      const locKey = grupo.loc;
      const isConferido = !!this.locConferenciasMap[locKey.toUpperCase()];
      const isGroupDetalhado = grupo.isGroupDetalhado;
      const valorVendaTotal = grupo.valorVendaTotal;
      const valorTaxasTotal = grupo.valorTaxasTotal;
      const valorRentabilidadeTotal = grupo.valorRentabilidadeTotal;
      const subProdutos = grupo.produtos;

      const innerCardsHTML = subProdutos.map(p => {
        const tipoIcon = this.getIconForType(p.tipo);
        const commentsCount = commentsCountMap[p.id] || 0;
        const isSelected = p.id === this.selectedProductId;
        const selectedBorderClass = isSelected
          ? 'border-indigo-500 dark:border-indigo-400 bg-indigo-50/10 dark:bg-indigo-950/10 ring-2 ring-indigo-500/20 shadow-md shadow-indigo-500/5'
          : 'border-slate-200/60 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100/50 dark:hover:bg-slate-800/80';

        return `
          <div class="product-card-clickable relative flex items-center justify-between gap-3 p-3 ${selectedBorderClass} border rounded-xl transition cursor-pointer" data-product-id="${p.id}">
            <div class="flex items-start gap-2.5 overflow-hidden w-full">
              <span class="text-lg p-1 bg-white dark:bg-slate-700 border border-slate-100 dark:border-slate-700 rounded-lg shadow-sm flex items-center justify-center">${tipoIcon}</span>
              <div class="overflow-hidden flex-1 self-center text-left space-y-0.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="block text-xs font-black text-slate-700 dark:text-slate-200 truncate leading-tight">
                    ${p.tipo}
                  </span>
                  ${p.status === 'reembolsado' ? `
                    <span class="inline-flex items-center gap-1 text-[9px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-200/50 dark:border-rose-900/40">
                      💸 Reembolso Solicitado
                    </span>
                  ` : ''}
                </div>
                ${p.codigo_reserva ? `
                  <button type="button" class="btn-copy-loc inline-flex items-center gap-1 text-[9px] font-mono font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-1.5 py-0.5 rounded border border-indigo-200/50 dark:border-indigo-800/40 transition cursor-pointer" data-copy-loc="${p.codigo_reserva}" title="Copiar LOC ${p.codigo_reserva}">
                    <span>LOC: ${p.codigo_reserva}</span>
                    <span class="copy-icon text-[9px]">📋</span>
                  </button>
                ` : ''}
              </div>
            </div>
            
            <div class="flex items-center gap-2 shrink-0">
              <div class="text-right">
                <span class="block text-xs font-black text-indigo-600 dark:text-indigo-400">R$ ${Number(p.valor_venda || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              <!-- Menu Dropdown de Ações (⋮) -->
              <div class="relative dropdown-product-wrapper z-30">
                <button type="button" 
                  class="btn-dropdown-prod-trigger p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 rounded-lg transition text-base font-bold flex items-center justify-center leading-none cursor-pointer"
                  title="Mais ações deste produto"
                  data-trigger-prod-id="${p.id}">
                  ⋮
                </button>
                <div id="dropdown-prod-menu-${p.id}" class="dropdown-prod-menu hidden absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200/90 dark:border-slate-700 py-1.5 z-50 font-sans">
                  <button type="button" data-edit-prod-trigger="${p.id}" class="w-full text-left px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-2 transition cursor-pointer">
                    <span>✏️</span> Editar Serviço
                  </button>
                  <button type="button" data-comments-prod-id="${p.id}" data-comments-prod-name="${p.fornecedor || p.tipo} - ${p.descricao || ''}" class="w-full text-left px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-between transition cursor-pointer">
                    <span class="flex items-center gap-2"><span>💬</span> Anotações</span>
                    <span class="text-[10px] font-black px-1.5 py-0.5 rounded-full ${commentsCount > 0 ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-400'}">${commentsCount}</span>
                  </button>
                  <button type="button" data-refund-prod-id="${p.id}" class="w-full text-left px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-2 transition cursor-pointer">
                    <span>💸</span> Solicitar Reembolso
                  </button>
                  ${!isConferido ? `
                    <div class="border-t border-slate-100 dark:border-slate-700 my-1"></div>
                    <button type="button" data-delete-prod-id="${p.id}" class="w-full text-left px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition cursor-pointer">
                      <span>🗑️</span> Excluir Produto
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const rentabilidadeColorClass = valorRentabilidadeTotal >= 0
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-rose-600 dark:text-rose-400';

      const pagamentosGrupo = locPagamentos.filter(lp => (lp.codigo_localizador || '').trim().toUpperCase() === locKey.toUpperCase());
      const totalPagoGrupo = pagamentosGrupo.reduce((sum, lp) => sum + (Number(lp.valor) || 0), 0);

      const hasNoPayment = pagamentosGrupo.length === 0;
      const isPaid = pagamentosGrupo.length > 0 && Math.abs(totalPagoGrupo - valorVendaTotal) <= 0.01;

      let btnPagamentoClass = 'bg-white hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/20 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 border-slate-200 dark:border-slate-700';
      let btnPagamentoContent = '💰 Pagamento';

      if (hasNoPayment) {
        btnPagamentoClass = 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/40';
        btnPagamentoContent = '⚠️ Pagamento';
      } else if (isPaid) {
        btnPagamentoClass = 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40';
        btnPagamentoContent = '✔️ Pago';
      }

      let statusPagamentoBadge = '';
      if (pagamentosGrupo.length === 0) {
        statusPagamentoBadge = '';
      } else if (Math.abs(totalPagoGrupo - valorVendaTotal) > 0.01) {
        statusPagamentoBadge = `<span class="px-1.5 py-0.5 text-[9px] font-black rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">⚠️ Incompleto (R$ ${totalPagoGrupo.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / R$ ${valorVendaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})</span>`;
      } else {
        statusPagamentoBadge = '';
      }

      const isAdmin = this.options.perfil?.role === 'admin';

      const isLocEmEdicao = isLocBloqueadoPorEdicao(this.selectedProductId, this.selectedProductDirty, subProdutos);
      const isExpanded = this.expandedLocKeys.has(locKey.toUpperCase());
      const chevronStyle = isExpanded ? 'transform: rotate(90deg);' : 'transform: rotate(0deg);';
      const bodyClass = isExpanded ? 'loc-body' : 'loc-body hidden';
      const qtdProdutos = subProdutos.length;
      const qtdLabel = `${qtdProdutos} ${qtdProdutos === 1 ? 'produto' : 'produtos'}`;

      return `
        <div class="loc-group border border-slate-200/80 dark:border-slate-800 rounded-xl mb-3 shadow-sm bg-white dark:bg-slate-900/40">
          <div class="loc-header flex items-center justify-between p-2.5 bg-slate-100/50 dark:bg-slate-800/40 rounded-t-xl cursor-pointer hover:bg-slate-200/50 dark:hover:bg-slate-800/80 transition select-none" data-loc-key="${locKey}">
            <div class="flex items-center flex-wrap gap-2.5">
              <span class="loc-chevron inline-block transition-transform duration-200 text-xs text-slate-400 dark:text-slate-400" style="${chevronStyle}">▶</span>
              <button type="button" class="btn-copy-loc inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-black tracking-wider rounded-lg bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 uppercase border border-indigo-200/80 dark:border-indigo-800/60 transition cursor-pointer active:scale-95 shadow-xs" data-copy-loc="${locKey}" title="Clique para copiar o LOC ${locKey}">
                <span class="loc-text">${locKey}</span>
                <span class="copy-icon text-[11px]">📋</span>
              </button>

              <span class="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-700/60 rounded-md border border-slate-300/50 dark:border-slate-600/50 select-none" title="${qtdLabel} vinculados a este LOC">
                📦 ${qtdLabel}
              </span>
              
              ${isAdmin ? `
                <button type="button" class="btn-conferir-loc px-2 py-0.5 rounded-lg border text-[9px] font-bold flex items-center justify-center gap-1 shadow-xs transition font-sans cursor-pointer active:scale-95 ${isConferido ? 'text-emerald-700 bg-emerald-100/70 hover:bg-emerald-200/80 dark:text-emerald-300 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border-emerald-300 dark:border-emerald-800' : 'text-slate-600 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'}" data-loc="${locKey}" title="${isConferido ? 'LOC conferido pelo gestor (clique para remover conferência)' : 'Marcar conferência financeira deste LOC'}">
                  ${isConferido ? '✔️ Conferido' : '⚙️ Conferir'}
                </button>
              ` : (isConferido ? `
                <span class="px-2 py-0.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:text-emerald-400 dark:bg-emerald-950/20 dark:border-emerald-900/40 text-[9px] font-bold flex items-center gap-1 shadow-xs font-sans" title="LOC conferido pelo gestor">
                  ✔️ Conferido
                </span>
              ` : '')}

              <button class="btn-formas-pagamento-loc p-1 ${btnPagamentoClass} rounded-lg border transition text-[9px] font-bold flex items-center justify-center gap-1 shadow-sm font-sans ${(isConferido || isLocEmEdicao) ? 'opacity-55 cursor-not-allowed' : ''}" data-loc="${locKey}" title="${isConferido ? 'Bloqueado Financeiramente' : (isLocEmEdicao ? 'Salve as alterações deste produto no editor lateral antes de receber.' : 'Definir Formas de Pagamento')}">
                ${btnPagamentoContent}
              </button>

              <span class="text-[10px] font-medium text-slate-400 dark:text-slate-400">
                Venda: <span class="font-extrabold text-indigo-600 dark:text-indigo-400">R$ ${valorVendaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </span>
              
              <span class="text-[10px] font-medium text-slate-400 dark:text-slate-400">
                Taxas: <span class="font-extrabold text-slate-700 dark:text-slate-200">R$ ${valorTaxasTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </span>
              
              <span class="text-[10px] font-medium text-slate-400 dark:text-slate-400">
                Rentabilidade: <span class="font-extrabold ${rentabilidadeColorClass}">R$ ${valorRentabilidadeTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </span>
              ${(grupo.valorMarkupTotal > 0 || grupo.valorRavTotal > 0) ? `
                <span class="text-[9px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  (MKP: R$ ${grupo.valorMarkupTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | RAV: R$ ${grupo.valorRavTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                </span>
              ` : ''}
              
              ${statusPagamentoBadge}
              ${!isGroupDetalhado ? `<span class="px-1.5 py-0.5 text-[9px] font-black rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 animate-pulse">⚠️ Detalhamento Pendente</span>` : ''}
            </div>
            <div class="flex items-center gap-2">
            </div>
          </div>
          
          <div class="${bodyClass} border-t border-slate-100 dark:border-slate-800/50 bg-slate-50/10 dark:bg-slate-900/5 p-2 pl-4 space-y-2 border-l-2 border-l-slate-200 dark:border-l-slate-700 rounded-b-xl">
            ${innerCardsHTML}
          </div>
        </div>
      `;
    }).join('');

    // Acordeões LOC
    container.querySelectorAll('.loc-header').forEach(header => {
      header.addEventListener('click', () => {
        const body = header.nextElementSibling as HTMLElement;
        const chevron = header.querySelector('.loc-chevron') as HTMLElement;
        const locKey = (header.getAttribute('data-loc-key') || '').trim().toUpperCase();
        if (body && chevron) {
          const isHidden = body.classList.contains('hidden');
          if (isHidden) {
            body.classList.remove('hidden');
            chevron.style.transform = 'rotate(90deg)';
            if (locKey) this.expandedLocKeys.add(locKey);
          } else {
            body.classList.add('hidden');
            chevron.style.transform = 'rotate(0deg)';
            if (locKey) this.expandedLocKeys.delete(locKey);
          }
        }
      });
    });

    // Botões globais Expandir / Recolher Todos os LOCs
    const btnExpandirTodos = document.getElementById('btn-expandir-todos-locs');
    if (btnExpandirTodos) {
      btnExpandirTodos.onclick = () => {
        Object.keys(produtosAgrupados).forEach(k => this.expandedLocKeys.add(k.toUpperCase()));
        container.querySelectorAll('.loc-group').forEach(group => {
          const body = group.querySelector('.loc-body') as HTMLElement;
          const chevron = group.querySelector('.loc-chevron') as HTMLElement;
          if (body) body.classList.remove('hidden');
          if (chevron) chevron.style.transform = 'rotate(90deg)';
        });
      };
    }

    const btnRecolherTodos = document.getElementById('btn-recolher-todos-locs');
    if (btnRecolherTodos) {
      btnRecolherTodos.onclick = () => {
        this.expandedLocKeys.clear();
        container.querySelectorAll('.loc-group').forEach(group => {
          const body = group.querySelector('.loc-body') as HTMLElement;
          const chevron = group.querySelector('.loc-chevron') as HTMLElement;
          if (body) body.classList.add('hidden');
          if (chevron) chevron.style.transform = 'rotate(0deg)';
        });
      };
    }

    // Formas de pagamento do LOC
    container.querySelectorAll('.btn-formas-pagamento-loc').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const loc = btn.getAttribute('data-loc');
        if (loc) {
          const isLocConferido = !!this.locConferenciasMap[loc.toUpperCase()];
          if (isLocConferido) {
            this.options.showToast('Este LOC está conferido pelo financeiro e encontra-se bloqueado para alterações.', 'error');
            return;
          }
          const isEmEdicao = isLocBloqueadoPorEdicao(this.selectedProductId, this.selectedProductDirty, produtosAgrupados[loc]?.produtos || []);
          if (isEmEdicao) {
            this.options.showToast('Salve as alterações deste produto no editor lateral antes de receber.', 'error');
            return;
          }
          this.abrirModalPagamentoLoc(loc, produtosAgrupados[loc]?.valorVendaTotal || 0, formasAtivas, locPagamentos);
        }
      });
    });

    // Botão individual de conferência do LOC (apenas admin pode clicar)
    container.querySelectorAll('.btn-conferir-loc').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const loc = btn.getAttribute('data-loc');
        if (!loc) return;
        
        const currentStatus = !!this.locConferenciasMap[loc.toUpperCase()];
        const nextStatus = !currentStatus;

        if (nextStatus) {
          const pagamentosGrupo = locPagamentos.filter(lp => (lp.codigo_localizador || '').trim().toUpperCase() === loc.toUpperCase());
          const totalPagoGrupo = pagamentosGrupo.reduce((sum, lp) => sum + (Number(lp.valor) || 0), 0);
          const valorVendaTotal = produtosAgrupados[loc]?.valorVendaTotal || 0;

          if (pagamentosGrupo.length === 0 || Math.abs(totalPagoGrupo - valorVendaTotal) > 0.01) {
            this.options.showToast('LOC com recebimento pendente.', 'error');
            return;
          }
        } else {
          const confirmRemover = await showCustomConfirm(
            `Deseja realmente remover a conferência do LOC "${loc}"? Isso irá desbloquear as alterações deste grupo.`,
            'Remover Conferência do LOC',
            { isDestructive: true, confirmText: 'Remover Conferência', cancelText: 'Cancelar' }
          );
          if (!confirmRemover) return;
        }

        try {
          await supabase
            .from('loc_conferencias')
            .delete()
            .eq('viagem_id', this.tripId)
            .eq('codigo_localizador', loc);

          if (nextStatus) {
            const { error } = await supabase
              .from('loc_conferencias')
              .insert({
                viagem_id: this.tripId,
                codigo_localizador: loc,
                conferido: true
              });
            if (error) throw error;
            this.locConferenciasMap[loc.toUpperCase()] = true;
          } else {
            delete this.locConferenciasMap[loc.toUpperCase()];
          }

          this.options.showToast(
            nextStatus 
              ? `LOC "${loc}" marcado como conferido!` 
              : `Conferência do LOC "${loc}" removida!`, 
            'success'
          );
          
          await this.loadAndRenderProdutosViagem(this.tripId);

          if (this.currentLoadedViagem) {
            const prods = this.currentLoadedViagem.produtos || [];
            const locKeys = Array.from(new Set<string>(
              prods.map((p: any) => (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase())
            ));
            const isFinOk = locKeys.length > 0 && locKeys.every((k: string) => !!this.locConferenciasMap[k]);
            this.currentLoadedViagem.isFinanceiroConferido = isFinOk;
            await this.options.onUpdate(this.currentLoadedViagem);
          }

          const transicaoRealizada = await this.verificarEExecutarTransicaoAutomatica();
          
          if (this.selectedProductId || transicaoRealizada) {
            await this.open(this.tripId, transicaoRealizada ? 'detalhes' : 'produtos');
          }
        } catch (err: any) {
          console.error('Erro ao atualizar status de conferência do LOC:', err);
          this.options.showToast('Erro ao atualizar conferência do LOC.', 'error', err);
        }
      });
    });

    // Atualização dinâmica do botão de Financeiro Global no topo
    const btnFinanceiroGlobal = document.getElementById('btn-financeiro-global') as HTMLButtonElement;
    if (btnFinanceiroGlobal) {
      const locKeys = Object.keys(produtosAgrupados);
      if (locKeys.length === 0) {
        btnFinanceiroGlobal.classList.add('hidden');
      } else {
        btnFinanceiroGlobal.classList.remove('hidden');
        const checkedCount = locKeys.filter(k => !!this.locConferenciasMap[k]).length;
        const totalCount = locKeys.length;
        
        // Remove classes de cor anteriores
        btnFinanceiroGlobal.className = 'px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider transition uppercase shadow-sm border font-sans';
        
        if (checkedCount === 0) {
          btnFinanceiroGlobal.classList.add('bg-slate-100', 'hover:bg-slate-200', 'text-slate-500', 'border-slate-200', 'dark:bg-slate-800', 'dark:hover:bg-slate-700', 'dark:text-slate-400', 'dark:border-slate-700');
        } else if (checkedCount === totalCount) {
          btnFinanceiroGlobal.classList.add('bg-emerald-600', 'hover:bg-emerald-700', 'text-white', 'border-emerald-700', 'dark:bg-emerald-500/20', 'dark:hover:bg-emerald-500/30', 'dark:text-emerald-400', 'dark:border-emerald-800');
        } else {
          btnFinanceiroGlobal.classList.add('bg-amber-100/50', 'hover:bg-amber-100', 'text-amber-700', 'border-amber-300', 'dark:bg-amber-950/20', 'dark:hover:bg-amber-950/40', 'dark:text-amber-400', 'dark:border-amber-900/50');
        }
        
        btnFinanceiroGlobal.innerHTML = `💸 Financeiro (${checkedCount}/${totalCount})`;

        // Clona botão para remover listeners antigos
        const newBtn = btnFinanceiroGlobal.cloneNode(true) as HTMLButtonElement;
        btnFinanceiroGlobal.parentNode?.replaceChild(newBtn, btnFinanceiroGlobal);

        const isAdmin = this.options.perfil?.role === 'admin';
        if (isAdmin) {
          newBtn.addEventListener('click', async () => {
            if (checkedCount === 0) {
              const hasPendente = locKeys.some(k => {
                const pagamentosGrupo = locPagamentos.filter(lp => (lp.codigo_localizador || '').trim().toUpperCase() === k.toUpperCase());
                const totalPagoGrupo = pagamentosGrupo.reduce((sum, lp) => sum + (Number(lp.valor) || 0), 0);
                const valorVendaTotal = produtosAgrupados[k]?.valorVendaTotal || 0;
                return pagamentosGrupo.length === 0 || Math.abs(totalPagoGrupo - valorVendaTotal) > 0.01;
              });

              if (hasPendente) {
                this.options.showToast('Não é possível conferir: existem LOCs com recebimento pendente.', 'error');
                return;
              }

              const confirmResult = await showCustomConfirm(
                `Deseja realmente marcar todos os ${totalCount} LOCs desta viagem como Conferido Financeiro? Isso irá bloquear as alterações de valores e produtos.`,
                'Conferência Financeira Global',
                { confirmText: 'Conferir Todos', cancelText: 'Cancelar' }
              );
              if (confirmResult) {
                await this.conferirTodosLocs(locKeys, true);
              }
            } else if (checkedCount === totalCount) {
              const confirmResult = await showCustomConfirm(
                `Deseja realmente remover a conferência financeira de todos os ${totalCount} LOCs desta viagem? Isso irá desbloquear as edições.`,
                'Remover Conferência Global',
                { isDestructive: true, confirmText: 'Remover Todos', cancelText: 'Cancelar' }
              );
              if (confirmResult) {
                await this.conferirTodosLocs(locKeys, false);
              }
            }
          });
        } else {
          newBtn.style.cursor = 'default';
          newBtn.classList.remove('hover:bg-slate-200', 'hover:bg-emerald-700', 'hover:bg-amber-100', 'dark:hover:bg-slate-700', 'dark:hover:bg-emerald-500/30', 'dark:hover:bg-amber-950/40');
        }
      }
    }

    // Ações de Solicitação de Reembolso no menu dropdown do produto
    container.querySelectorAll('[data-refund-prod-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prodId = btn.getAttribute('data-refund-prod-id');
        if (prodId) {
          this.abrirNovoReembolsoModal(this.currentLoadedViagem, prodId);
        }
      });
    });

    // Comentários produto
    container.querySelectorAll('[data-comments-prod-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prodId = btn.getAttribute('data-comments-prod-id');
        const prodName = btn.getAttribute('data-comments-prod-name') || 'Produto';
        if (!prodId) return;

        CommentsService.openProductCommentsModal(
          prodId,
          this.tripId,
          prodName,
          this.options.user.id,
          this.options.consultores,
          () => {
            this.loadAndRenderProdutosViagem(this.tripId);
          }
        );
      });
    });

    // Excluir produto
    container.querySelectorAll('[data-delete-prod-id]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const prodId = btn.getAttribute('data-delete-prod-id');
        if (!prodId) return;

        const confirmResult = await showCustomConfirm(
          'Deseja realmente remover este produto da viagem?',
          'Remover Produto',
          { isDestructive: true, confirmText: 'Remover', cancelText: 'Manter' }
        );
        if (confirmResult) {
          try {
            const prodParaExcluir = (produtos || []).find((p: any) => p.id === prodId);
            const locKey = (prodParaExcluir?.codigo_reserva || '').trim().toUpperCase();

            // 1. Tenta exclusão direta no Supabase
            let deleteSuccess = false;
            try {
              const { error } = await supabase
                .from('produtos_viagem')
                .delete()
                .eq('id', prodId);

              if (!error) {
                deleteSuccess = true;
              }
            } catch (errDirect) {
              console.warn('Exclusão direta de produto falhou, tentando contingência RPC:', errDirect);
            }

            // 2. Se a exclusão direta falhou ou foi bloqueada por RLS, tenta RPC SECURITY DEFINER
            if (!deleteSuccess) {
              try {
                const { data: rpcRes, error: rpcErr } = await supabase.rpc('deletar_produto_co_piloto', { p_prod_id: prodId });
                if (!rpcErr && rpcRes) {
                  deleteSuccess = true;
                }
              } catch (errRpc) {
                console.warn('RPC deletar_produto_co_piloto falhou:', errRpc);
              }
            }

            // 3. Se era o único produto deste LOC, limpa conferências e pagamentos do LOC órfão
            if (locKey) {
              const outrosComMesmoLoc = (produtos || []).filter((p: any) => p.id !== prodId && (p.codigo_reserva || '').trim().toUpperCase() === locKey);
              if (outrosComMesmoLoc.length === 0) {
                try {
                  await supabase.from('loc_conferencias').delete().eq('viagem_id', this.tripId).eq('codigo_localizador', locKey);
                  await supabase.from('loc_pagamentos').delete().eq('viagem_id', this.tripId).eq('codigo_localizador', locKey);
                  delete this.locConferenciasMap[locKey];
                } catch (eClean) {
                  console.warn('Aviso ao limpar pagamentos/conferencias do LOC órfão:', eClean);
                }
              }
            }

            // 4. Atualiza o estado em memória imediatamente
            if (this.currentLoadedViagem) {
              this.currentLoadedViagem.produtos = (this.currentLoadedViagem.produtos || []).filter((p: any) => p.id !== prodId);
            }
            if (this.selectedProductId === prodId) {
              this.selectedProductId = null;
            }

            this.options.showToast('Produto removido com sucesso!', 'success');
            await this.options.onUpdate(this.currentLoadedViagem);
            await this.open(this.tripId, 'produtos');
          } catch (err: any) {
            console.error('Erro ao remover produto:', err);
            this.options.showToast('Erro ao remover produto.', 'error', err);
          }
        }
      });
    });

    // Clicar para editar no painel lateral
    container.querySelectorAll('.product-card-clickable').forEach(card => {
      card.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button')) return;
        const prodId = card.getAttribute('data-product-id');
        const prod = produtos.find(x => x.id === prodId);
        if (prod) {
          this.selectedProductId = prod.id;
          this.open(this.tripId, 'produtos');
        }
      });

      // Suporte Drag & Drop de Vouchers diretamente sobre o Produto
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.add('border-dashed', 'border-2', 'border-indigo-500', 'bg-indigo-50', 'dark:bg-indigo-950/50', 'scale-[1.01]');
      });

      card.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('border-dashed', 'border-2', 'border-indigo-500', 'bg-indigo-50', 'dark:bg-indigo-950/50', 'scale-[1.01]');
      });

      card.addEventListener('drop', async (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('border-dashed', 'border-2', 'border-indigo-500', 'bg-indigo-50', 'dark:bg-indigo-950/50', 'scale-[1.01]');
        
        const files: File[] = Array.from(e.dataTransfer?.files || []);
        if (files.length === 0) return;

        const viagem = this.options.viagens.find(x => x.id === this.tripId);
        if (!viagem) return;

        await this.abrirModalIdentificacaoAnexos(
          files,
          viagem.id,
          viagem.cliente_id || viagem.cliente?.id,
          viagem.cliente?.nome
        );
      });
    });

    // Eventos do Menu Dropdown (⋮) de ações de cada produto
    const closeAllProdDropdowns = () => {
      container.querySelectorAll('.dropdown-prod-menu').forEach(m => m.classList.add('hidden'));
      container.querySelectorAll('.dropdown-product-wrapper').forEach(w => w.classList.remove('z-50'));
      container.querySelectorAll('.product-card-clickable').forEach(c => c.classList.remove('z-40'));
    };

    container.querySelectorAll('.btn-dropdown-prod-trigger').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prodId = btn.getAttribute('data-trigger-prod-id');
        const menu = document.getElementById(`dropdown-prod-menu-${prodId}`);
        const isHidden = menu?.classList.contains('hidden');
        const wrapper = btn.closest('.dropdown-product-wrapper');
        const card = btn.closest('.product-card-clickable');
        
        // Fecha todos os dropdowns abertos primeiro
        closeAllProdDropdowns();

        if (isHidden && menu) {
          menu.classList.remove('hidden');
          wrapper?.classList.add('z-50');
          card?.classList.add('z-40');
        }
      });
    });

    // Clique em 'Editar Serviço' dentro do dropdown (⋮)
    container.querySelectorAll('[data-edit-prod-trigger]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllProdDropdowns();
        const prodId = btn.getAttribute('data-edit-prod-trigger');
        const prod = produtos.find(x => x.id === prodId);
        if (prod) {
          this.selectedProductId = prod.id;
          this.open(this.tripId, 'produtos');
        }
      });
    });

    // Fechar dropdowns de produtos ao clicar fora
    document.addEventListener('click', (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.dropdown-product-wrapper')) {
        closeAllProdDropdowns();
      }
    });

    // Configura botões de cópia de LOC no container de produtos
    this.setupCopyLocListeners(container);
  }

  /**
   * Registra ouvintes para botões copiáveis de Localizador (LOC) com feedback visual e toast
   */
  private setupCopyLocListeners(root?: HTMLElement | Element | null): void {
    const modalContainer = document.getElementById('modal-editar-viagem');
    const context = root || modalContainer || document;
    context.querySelectorAll('.btn-copy-loc, [data-copy-loc]').forEach((btn: Element) => {
      if (btn.hasAttribute('data-copy-loc-initialized')) return;
      btn.setAttribute('data-copy-loc-initialized', 'true');

      btn.addEventListener('click', async (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        const loc = (btn.getAttribute('data-copy-loc') || (btn as HTMLElement).innerText || '').trim();
        if (!loc || loc === 'SEM LOCALIZADOR' || loc === 'Sem LOC') return;

        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(loc);
          } else {
            const textArea = document.createElement('textarea');
            textArea.value = loc;
            textArea.style.position = 'fixed';
            textArea.style.opacity = '0';
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
          }

          const copyIcon = btn.querySelector('.copy-icon');
          if (copyIcon) {
            const originalIcon = copyIcon.innerHTML;
            copyIcon.innerHTML = '✅';
            setTimeout(() => {
              copyIcon.innerHTML = originalIcon;
            }, 1200);
          }

          this.options.showToast(`Localizador "${loc}" copiado!`, 'success');
        } catch (err) {
          console.error('Erro ao copiar LOC:', err);
          this.options.showToast('Erro ao copiar localizador.', 'error');
        }
      });
    });
  }

  /**
   * Abre o modal de nova solicitação de reembolso
   */
  private abrirNovoReembolsoModal(v?: any, produtoId?: string): void {
    const viagemAtual = this.currentLoadedViagem || v || this.options.viagens.find(x => x.id === this.tripId);
    SolicitarReembolsoModal.abrir({
      viagemId: this.tripId,
      viagemDescricao: `${viagemAtual?.destino || 'Viagem'} • ${viagemAtual?.cliente?.nome || ''}`,
      produtos: viagemAtual?.produtos || [],
      produtoPreselecionadoId: produtoId,
      user: this.options.user,
      showToast: (msg, type, err) => this.options.showToast(msg, type, err),
      onSucesso: async () => {
        await this.open(this.tripId, 'reembolsos');
        await this.options.onUpdate(this.currentLoadedViagem);
      }
    });
  }

  /**
   * Configura os ouvintes de eventos da Aba de Reembolsos da viagem
   */
  private setupReembolsosTabListeners(v: any): void {
    const tabReembolsos = document.getElementById('tab-reembolsos-content');
    if (!tabReembolsos) return;

    // Botões de Nova Solicitação na aba de reembolsos
    tabReembolsos.querySelectorAll('#btn-novo-reembolso-tab, #btn-novo-reembolso-empty').forEach(btn => {
      btn.addEventListener('click', () => this.abrirNovoReembolsoModal(v));
    });

    // Edição de Tratativas e Valores do Reembolso dentro da aba da viagem
    tabReembolsos.querySelectorAll('[data-action-edit-reembolso]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const reembolsoId = btn.getAttribute('data-action-edit-reembolso');
        if (!reembolsoId) return;

        const viagemAtual = this.currentLoadedViagem || v || this.options.viagens.find(x => x.id === this.tripId);
        const reembolsoObj = (viagemAtual?.reembolsos || []).find((r: any) => r.id === reembolsoId);
        if (!reembolsoObj) return;

        EditarReembolsoModal.abrir({
          reembolso: {
            ...reembolsoObj,
            viagem: viagemAtual
          },
          showToast: (msg, type, err) => this.options.showToast(msg, type, err),
          onSucesso: async () => {
            await this.open(this.tripId, 'reembolsos');
            await this.options.onUpdate(this.currentLoadedViagem);
          }
        });
      });
    });
  }

  private getIconForType(tipo: string): string {
    switch (tipo?.toLowerCase()) {
      case 'hotel': return '🏨';
      case 'aéreo':
      case 'aereo': return '🛫';
      case 'seguro': return '🛡️';
      case 'ingresso': return '🎟️';
      case 'transfer': return '🚗';
      case 'cruzeiro': return '🚢';
      case 'aluguel':
      case 'carro': return '🚘';
      case 'pacote': return '📦';
      case 'circuito': return '🚌';
      case 'trem': return '🚊';
      case 'visto': return '🛂';
      default: return '💼';
    }
  }

  private renderModalOverlay(maxWidthClass: string = 'max-w-lg'): void {
    let overlay = document.getElementById('modal-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'modal-overlay';
      overlay.className = 'fixed inset-0 modal-overlay-blur z-50 flex items-center justify-center opacity-0 pointer-events-none';
      overlay.innerHTML = `
        <div class="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 transform scale-95 transition-all duration-300 max-h-[90vh] overflow-y-auto custom-scrollbar" id="modal-container">
          <div id="modal-content-container"></div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const container = document.getElementById('modal-container');
    if (container) {
      container.className = container.className.replace(/\bmax-w-\S+/g, '');
      const classes = maxWidthClass.split(/\s+/).filter(Boolean);
      if (classes.length > 0) {
        container.classList.add(...classes);
      }
    }
    
    setTimeout(() => {
      if (overlay) {
        overlay.classList.remove('opacity-0', 'pointer-events-none');
        overlay.classList.add('opacity-100', 'pointer-events-auto');
      }
      if (container) {
        container.classList.remove('scale-95');
        container.classList.add('scale-100');
      }
    }, 10);
  }

  private abrirModalPagamentoLoc(
    locKey: string,
    valorVendaTotal: number,
    formasAtivas: any[],
    locPagamentos: any[]
  ): void {
    // 1. Filtrar pagamentos temporários desse LOC
    const temPagamentosSalvos = locPagamentos.some(lp => (lp.codigo_localizador || '').trim().toUpperCase() === locKey.toUpperCase());
    let tempPagamentos = locPagamentos
      .filter(lp => (lp.codigo_localizador || '').trim().toUpperCase() === locKey.toUpperCase())
      .map(lp => ({
        id: lp.id || 'local_' + Math.random().toString(),
        forma_recebimento_id: lp.forma_recebimento_id,
        valor: Number(lp.valor) || 0,
        formas_recebimento: lp.formas_recebimento || formasAtivas.find(f => f.id === lp.forma_recebimento_id) || null
      }));

    // 2. Criar overlay do modal
    const overlayId = 'modal-pagamentos-loc-overlay';
    let overlay = document.getElementById(overlayId);
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = overlayId;
      overlay.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in';
      document.body.appendChild(overlay);
    }

    const recalcularBalanco = () => {
      const totalPago = tempPagamentos.reduce((sum, p) => sum + p.valor, 0);
      let pendente = valorVendaTotal - totalPago;
      if (Math.abs(pendente) < 0.01) {
        pendente = 0;
      }
      return pendente;
    };

    const renderList = () => {
      const listContainer = document.getElementById('pag-loc-adicionados-list');
      if (!listContainer) return;

      if (tempPagamentos.length === 0) {
        listContainer.innerHTML = `
          <p class="text-center text-xs text-slate-400 dark:text-slate-400 font-semibold py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Nenhuma forma de recebimento adicionada para este LOC.
          </p>
        `;
        return;
      }

      listContainer.innerHTML = tempPagamentos.map(tp => {
        const formaObj = tp.formas_recebimento || formasAtivas.find(f => f.id === tp.forma_recebimento_id);
        const nomeForma = formaObj?.nome || 'Forma Indefinida/Removida';
        const iconeForma = formaObj?.icone || '⚠️';
        return `
          <div class="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-xl">
            <div class="flex items-center gap-2">
              <span class="text-base">${iconeForma}</span>
              <span class="text-xs font-bold text-slate-700 dark:text-slate-300">${nomeForma}</span>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-xs font-black text-slate-800 dark:text-slate-100">R$ ${tp.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <button class="btn-remove-pag-loc text-slate-400 hover:text-rose-500 transition p-1" data-id="${tp.id}">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      // Bind delete buttons
      listContainer.querySelectorAll('.btn-remove-pag-loc').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          tempPagamentos = tempPagamentos.filter(p => p.id !== id);
          updateUI();
        });
      });
    };

    const updateUI = () => {
      const pendente = recalcularBalanco();
      const pendenteEl = document.getElementById('pag-loc-pendente-val');
      if (pendenteEl) {
        pendenteEl.textContent = `R$ ${pendente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        if (pendente > 0) {
          pendenteEl.className = 'text-xs font-black text-rose-600 dark:text-rose-400';
        } else {
          pendenteEl.className = 'text-xs font-black text-emerald-600 dark:text-emerald-400';
        }
      }

      // Habilita SALVAR se houver pelo menos 1 forma adicionada
      const btnSalvar = document.getElementById('btn-pag-loc-salvar') as HTMLButtonElement;
      if (btnSalvar) {
        btnSalvar.disabled = tempPagamentos.length === 0;
      }

      // Sugere o saldo pendente como valor padrão no input
      const valorInput = document.getElementById('pag-loc-valor-input') as HTMLInputElement;
      if (valorInput) {
        valorInput.value = pendente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }

      renderList();
    };

    overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl relative animate-scale-up text-slate-800 dark:text-slate-100">
        <button id="btn-close-pagamentos-loc-modal" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm">✕</button>
        
        <h3 class="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide mb-1 flex items-center gap-1.5 font-sans">
          💰 Forma de Recebimento do LOC
        </h3>
        <p class="text-xs text-slate-400 dark:text-slate-400 font-semibold mb-4 border-b border-slate-100 dark:border-slate-800 pb-2 font-sans">
          LOC: <span class="text-indigo-600 dark:text-indigo-400 font-black">${locKey}</span>
        </p>
        
        <!-- Detalhes do LOC -->
        <div class="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-3.5 rounded-2xl border border-slate-200/40 dark:border-slate-800 mb-4 font-sans">
          <div>
            <span class="block text-[9px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider leading-tight">Valor Total do LOC</span>
            <strong class="text-xs font-black text-slate-800 dark:text-slate-100">R$ ${valorVendaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          </div>
          <div>
            <span class="block text-[9px] text-slate-400 dark:text-slate-400 font-bold uppercase tracking-wider leading-tight">Pendente</span>
            <strong id="pag-loc-pendente-val" class="text-xs font-black text-rose-600 dark:text-rose-400">R$ 0,00</strong>
          </div>
        </div>
        
        <!-- Adicionar Novo Pagamento -->
        <div class="space-y-3 mb-4 p-3 bg-slate-50/40 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-800 font-sans">
          <span class="block text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wide">Vincular Recebimento</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[9px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-1">Forma *</label>
              <select id="pag-loc-forma-select" class="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100">
                ${formasAtivas.map(f => `<option value="${f.id}">${f.icone} ${f.nome}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-[9px] font-bold text-slate-400 dark:text-slate-400 uppercase mb-1">Valor (R$) *</label>
              <input id="pag-loc-valor-input" type="text" class="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100" placeholder="0,00" />
            </div>
          </div>
          <button id="btn-pag-loc-add" type="button" class="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase">
            ➕ Adicionar Forma
          </button>
        </div>
        
        <!-- Lista de Pagamentos Adicionados -->
        <div class="space-y-2 mb-6 font-sans">
          <span class="block text-[10px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wide">Formas Selecionadas</span>
          <div id="pag-loc-adicionados-list" class="space-y-2 max-h-[120px] overflow-y-auto pr-1">
            <!-- JS render -->
          </div>
        </div>
        
        <!-- Ações -->
        <div class="flex flex-wrap gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-4 font-sans">
          ${temPagamentosSalvos ? `
            <button id="btn-pag-loc-limpar" type="button" class="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase border border-rose-200 dark:border-rose-900/40 shadow-sm" title="Remover todos os pagamentos salvos deste LOC">
              🗑️ Limpar Todos
            </button>
          ` : ''}
          <button id="btn-pag-loc-salvar" type="button" disabled class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase">
            Salvar
          </button>
          <button id="btn-pag-loc-cancelar" type="button" class="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-[10px] tracking-wider rounded-lg transition uppercase">
            Cancelar
          </button>
        </div>
      </div>
    `;

    // Fechar modal handlers
    const fecharModal = () => {
      overlay.remove();
    };

    document.getElementById('btn-close-pagamentos-loc-modal')?.addEventListener('click', fecharModal);
    document.getElementById('btn-pag-loc-cancelar')?.addEventListener('click', fecharModal);

    // Botão Limpar Todos os Pagamentos do LOC
    if (temPagamentosSalvos) {
      document.getElementById('btn-pag-loc-limpar')?.addEventListener('click', async () => {
        const confirmResult = await showCustomConfirm(
          `Deseja realmente remover todos os pagamentos salvos do LOC "${locKey}"? O LOC retornará ao estado "Sem Pagamento".`,
          'Limpar Todos os Pagamentos',
          { isDestructive: true, confirmText: 'Limpar Todos', cancelText: 'Cancelar' }
        );
        if (confirmResult) {
          try {
            if (!this.options.isFallbackMode) {
              const { error } = await supabase
                .from('loc_pagamentos')
                .delete()
                .eq('viagem_id', this.tripId)
                .eq('codigo_localizador', locKey);
              if (error) throw error;
            }
            this.options.showToast(`Pagamentos do LOC "${locKey}" removidos com sucesso!`, 'success');
            this.cachedLocPagamentos = [];
            fecharModal();
            await this.loadAndRenderProdutosViagem(this.tripId);
            if (podeAcessarFinanceiro(this.options.perfil)) {
              void this.renderCardConciliacaoBancaria(this.tripId);
            }
          } catch (err: any) {
            console.error('Erro ao limpar pagamentos do LOC:', err);
            this.options.showToast('Erro ao remover pagamentos do LOC.', 'error', err);
          }
        }
      });
    }

    // Máscara monetária pro input com suporte a colar inteligente
    const valInput = document.getElementById('pag-loc-valor-input') as HTMLInputElement;
    if (valInput) {
      attachCurrencyMask(valInput);
    }

    // Evento para adicionar item
    document.getElementById('btn-pag-loc-add')?.addEventListener('click', () => {
      const select = document.getElementById('pag-loc-forma-select') as HTMLSelectElement;
      const formaId = select.value;
      const valorRaw = valInput.value;
      const valor = parseDoubleBr(valorRaw) || 0;

      if (valor <= 0) {
        this.options.showToast('Por favor, informe um valor maior que zero.', 'error');
        return;
      }

      const pendente = recalcularBalanco();
      if (valor > pendente + 0.01) {
        this.options.showToast(`O valor inserido (R$ ${valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) excede o saldo pendente do LOC (R$ ${pendente.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`, 'error');
        return;
      }

      const selectedFormaObj = formasAtivas.find(f => f.id === formaId);
      tempPagamentos.push({
        id: 'local_' + Date.now().toString(),
        forma_recebimento_id: formaId,
        valor: valor,
        formas_recebimento: selectedFormaObj
      });

      updateUI();
    });

    // Evento para salvar
    document.getElementById('btn-pag-loc-salvar')?.addEventListener('click', async () => {
      const btnSalvar = document.getElementById('btn-pag-loc-salvar') as HTMLButtonElement;
      btnSalvar.disabled = true;
      btnSalvar.textContent = 'Salvando...';

      try {
        if (!this.options.isFallbackMode) {
          // Deleta antigos
          const { error: delErr } = await supabase
            .from('loc_pagamentos')
            .delete()
            .eq('viagem_id', this.tripId)
            .eq('codigo_localizador', locKey);
          if (delErr) throw delErr;

          // Insere novos
          if (tempPagamentos.length > 0) {
            const insertPayload = tempPagamentos.map(tp => ({
              viagem_id: this.tripId,
              codigo_localizador: locKey,
              forma_recebimento_id: tp.forma_recebimento_id,
              valor: tp.valor
            }));
            const { error: insErr } = await supabase
              .from('loc_pagamentos')
              .insert(insertPayload);

            if (insErr) throw insErr;
          }
        }

        this.options.showToast('Formas de pagamento salvas com sucesso!', 'success');
        this.cachedLocPagamentos = [];
        fecharModal();
        await this.loadAndRenderProdutosViagem(this.tripId);
        if (podeAcessarFinanceiro(this.options.perfil)) {
          void this.renderCardConciliacaoBancaria(this.tripId);
        }
      } catch (err: any) {
        console.error('Erro ao salvar formas de pagamento do LOC:', err);
        this.options.showToast('Erro ao salvar formas de pagamento no banco de dados.', 'error', err);
        updateUI();
      }
    });

    // Inicializar UI
    updateUI();
  }

  private async conferirTodosLocs(locKeys: string[], conferir: boolean): Promise<void> {
    try {
      if (!this.options.isFallbackMode) {
        // Exclui os registros existentes primeiro para evitar conflitos de unique keys
        await supabase
          .from('loc_conferencias')
          .delete()
          .eq('viagem_id', this.tripId)
          .in('codigo_localizador', locKeys);

        if (conferir) {
          const insertPayload = locKeys.map(k => ({
            viagem_id: this.tripId,
            codigo_localizador: k,
            conferido: true
          }));
          const { error } = await supabase
            .from('loc_conferencias')
            .insert(insertPayload);
          if (error) throw error;
        }
      }

      if (conferir) {
        locKeys.forEach(k => {
          this.locConferenciasMap[k.toUpperCase()] = true;
        });
      } else {
        locKeys.forEach(k => {
          delete this.locConferenciasMap[k.toUpperCase()];
        });
      }

      this.options.showToast(
        conferir 
          ? 'Todos os LOCs foram conferidos e bloqueados com sucesso!' 
          : 'Todas as conferências dos LOCs foram removidas!', 
        'success'
      );
      
      await this.loadAndRenderProdutosViagem(this.tripId);

      if (this.currentLoadedViagem) {
        const prods = this.currentLoadedViagem.produtos || [];
        const locKeys = Array.from(new Set<string>(
          prods.map((p: any) => (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase())
        ));
        const isFinOk = locKeys.length > 0 && locKeys.every((k: string) => !!this.locConferenciasMap[k]);
        this.currentLoadedViagem.isFinanceiroConferido = isFinOk;
        await this.options.onUpdate(this.currentLoadedViagem);
      }

      const transicaoRealizada = await this.verificarEExecutarTransicaoAutomatica();
      
      if (this.selectedProductId || transicaoRealizada) {
        await this.open(this.tripId, transicaoRealizada ? 'detalhes' : 'produtos');
      }
    } catch (err: any) {
      console.error('Erro na conferência global de LOCs:', err);
      this.options.showToast('Erro ao realizar a operação global.', 'error', err);
    }
  }

  private async verificarEExecutarTransicaoAutomatica(): Promise<boolean> {
    let viagem: any = null;
    if (!this.options.isFallbackMode) {
      try {
        const { data } = await supabase
          .from('viagens')
          .select('*, produtos:produtos_viagem(*)')
          .eq('id', this.tripId)
          .single();
        if (data) viagem = data;
      } catch (e) {}
    }

    if (!viagem) {
      viagem = this.options.viagens.find(item => item.id === this.tripId);
    }

    if (!viagem || viagem.status !== 'fechado') return false;

    // 1. Validação de Processo
    const processoValido = !!viagem.processo_conferido;

    if (!processoValido) return false;

    // 2. Validação Financeira
    const produtos = viagem.produtos || [];
    if (produtos.length === 0) return false;

    // 2.1. Saldo pendente zerado
    const valorViagem = Number(viagem.valor_total) || 0;
    const totalProdutos = produtos.reduce((sum: number, p: any) => sum + (Number(p.valor_venda) || 0), 0);
    if (Math.abs(valorViagem - totalProdutos) > 0.01) return false;

    // 2.2. Todos os produtos detalhados
    const todosDetalhedos = produtos.every((p: any) => calcularFinanceiroProduto(p).isDetalhado);
    if (!todosDetalhedos) return false;

    // 2.3. Todos os LOCs conferidos
    let locConfs: any[] = [];
    if (!this.options.isFallbackMode) {
      try {
        const { data } = await supabase
          .from('loc_conferencias')
          .select('codigo_localizador, conferido')
          .eq('viagem_id', viagem.id);
        if (data) locConfs = data;
      } catch (err) {}
    }
    const locConfsMap: { [key: string]: boolean } = {};
    locConfs.forEach(row => {
      locConfsMap[row.codigo_localizador.trim().toUpperCase()] = row.conferido;
    });

    const locKeys = Array.from(new Set(produtos.map((p: any) => (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase())));
    const todosLocsConferidos = locKeys.length > 0 && locKeys.every((k: any) => !!locConfsMap[k]);

    if (!todosLocsConferidos) return false;

    // Executa a transição automática
    try {
      if (!this.options.isFallbackMode) {
        const { error } = await supabase
          .from('viagens')
          .update({ status: 'pos_venda' })
          .eq('id', viagem.id);
        if (error) throw error;
      }

      // Sincroniza na memória local
      const viagemIdx = this.options.viagens.findIndex(item => item.id === viagem.id);
      if (viagemIdx !== -1) {
        this.options.viagens[viagemIdx].status = 'pos_venda';
        this.options.viagens[viagemIdx].updated_at = new Date().toISOString();
      }

      this.options.showToast(
        'Venda validada com sucesso! O status foi alterado automaticamente para Pós-Venda.',
        'success'
      );

      await this.options.onUpdate(this.currentLoadedViagem);
      return true;
    } catch (err) {
      console.error('Erro na transição automática de status:', err);
      this.options.showToast('Erro ao realizar a transição automática de status da venda.', 'error');
      return false;
    }
  }

  private addNewTrechoRow(container: HTMLElement, index: number, origem = '', destino = '', dataIda = '', dataVolta = '', disabled = false): void {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = renderTrechoRowHTML(index, origem, destino, dataIda, dataVolta, disabled);
    const row = tempDiv.firstElementChild as HTMLElement;
    container.appendChild(row);

    // Adicionar escutadores para formatar datas
    const inputIda = row.querySelector('.trecho-data-ida') as HTMLInputElement;
    const inputVolta = row.querySelector('.trecho-data-volta') as HTMLInputElement;

    const applyMask = (target: HTMLInputElement) => {
      let val = target.value;
      let digits = val.replace(/\D/g, '');
      if (digits.length > 8) digits = digits.slice(0, 8);
      target.value = formatDateBr(digits);
    };

    inputIda?.addEventListener('input', (e) => applyMask(e.target as HTMLInputElement));
    inputVolta?.addEventListener('input', (e) => applyMask(e.target as HTMLInputElement));

    // Inicializar DestinosAutocomplete para Origem e Destino
    const inputOrigem = row.querySelector('.trecho-origem') as HTMLInputElement;
    const inputDest = row.querySelector('.trecho-destino') as HTMLInputElement;
    let acOrigem: any = null;
    let acDest: any = null;

    if (inputOrigem && !disabled) {
      acOrigem = new DestinosAutocomplete(inputOrigem, () => {}, null, { allowFreeText: true, trechoMode: true });
    }
    if (inputDest && !disabled) {
      acDest = new DestinosAutocomplete(inputDest, () => {}, null, { allowFreeText: true, trechoMode: true });
    }

    (row as any)._autocompletes = [acOrigem, acDest].filter(Boolean);

    // Botão de remover trecho
    row.querySelector('.btn-remove-trecho')?.addEventListener('click', () => {
      if ((row as any)._autocompletes) {
        (row as any)._autocompletes.forEach((ac: any) => ac.destroy());
      }
      row.remove();
      this.reindexTrechoRows(container);
    });
  }

  private reindexTrechoRows(container: HTMLElement): void {
    const rows = container.querySelectorAll('.trecho-item-row');
    rows.forEach((row, idx) => {
      row.setAttribute('data-index', String(idx));
    });
  }

  /**
   * Atualiza a listagem dinâmica de documentos e vouchers da viagem e cliente
   */
  /**
   * Atualiza a lista visual de documentos e vouchers anexados à viagem
   */
  private async atualizarListaDocumentosViagem(viagemId: string, clienteId?: string): Promise<void> {
    const container = document.getElementById('viagem-doc-container');
    if (!container) return;

    try {
      const { AnexosService } = await import('../../services/anexosService');
      const anexos = await AnexosService.listarAnexos(viagemId, clienteId);

      if (anexos.length === 0) {
        container.innerHTML = `
          <div class="p-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400 dark:text-slate-400 space-y-1">
            <p class="font-bold text-slate-600 dark:text-slate-300">Nenhum documento ou voucher anexado</p>
            <p class="text-[11px]">Clique em "+ Anexar Arquivos" para subir passagens, reservas ou documentos dos passageiros.</p>
          </div>
        `;
        return;
      }

      const obterIconeEBadge = (tipo: string) => {
        switch (tipo) {
          case 'PASSAPORTE': return { icon: '🛂', label: 'Passaporte', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800' };
          case 'RG': return { icon: '🪪', label: 'RG', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' };
          case 'CNH': return { icon: '🚗', label: 'CNH', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' };
          case 'VISTO': return { icon: '📄', label: 'Visto', cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800' };
          case 'VOUCHER_AEREO': return { icon: '✈️', label: 'Aéreo', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800' };
          case 'VOUCHER_HOTEL': return { icon: '🏨', label: 'Hotel', cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800' };
          case 'INGRESSO': return { icon: '🎫', label: 'Ingresso', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800' };
          case 'VOUCHER_TRANSPORTE': return { icon: '🚐', label: 'Transfer', cls: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800' };
          case 'SEGURO': return { icon: '🛡️', label: 'Seguro', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800' };
          case 'CONTRATO': return { icon: '📝', label: 'Contrato', cls: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
          case 'ROTEIRO': return { icon: '🗺️', label: 'Roteiro', cls: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800' };
          default: return { icon: '📎', label: 'Anexo', cls: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
        }
      };

      const titularNome = this.currentLoadedViagem?.cliente?.nome || this.currentLoadedViagem?.passageiro || '';
      const telefoneCliente = this.currentLoadedViagem?.cliente?.telefone || (this.currentLoadedViagem as any)?.telefone;

      container.innerHTML = anexos.map(anexo => {
        const info = obterIconeEBadge(anexo.tipo_documento);
        const nomeExibicaoPax = anexo.passageiro_nome || (anexo.cliente_id && titularNome ? titularNome : '');
        const isDocumentoViagem = !anexo.cliente_id;
        const tamanhoFormatado = AnexosService.formatarTamanho(anexo.tamanho_bytes);
        const podeExcluir = AnexosService.podeExcluirAnexo(anexo, this.options.user?.id, this.options.perfil?.role || this.options.user?.role);

        return `
          <div class="flex items-center justify-between p-3 bg-slate-50/80 hover:bg-slate-100 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 rounded-xl border border-slate-200/60 dark:border-slate-800/80 transition gap-2">
            <div class="flex items-center gap-2.5 overflow-hidden">
              <span class="text-base p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs shrink-0">
                ${info.icon}
              </span>
              <div class="overflow-hidden">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <strong class="text-xs font-bold text-slate-800 dark:text-slate-200 truncate leading-tight">
                    ${anexo.rotulo}
                  </strong>
                  <span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${info.cls}">
                    ${info.label}
                  </span>
                  ${nomeExibicaoPax ? `
                    <span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                      👤 ${nomeExibicaoPax}
                    </span>
                  ` : (isDocumentoViagem ? `
                    <span class="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80">
                      ✈️ Viagem
                    </span>
                  ` : '')}
                </div>
                <div class="flex items-center gap-2 text-[10px] text-slate-400 truncate mt-0.5">
                  ${anexo.numero_documento ? `<span>Nº <strong>${anexo.numero_documento}</strong></span> &bull;` : ''}
                  ${anexo.data_validade ? `<span>Val: <strong>${new Date(anexo.data_validade).toLocaleDateString('pt-BR')}</strong></span> &bull;` : ''}
                  <span>${anexo.nome_original} ${tamanhoFormatado ? `· ${tamanhoFormatado}` : ''}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" class="btn-ver-anexo px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] tracking-wider rounded-lg shadow-sm transition uppercase" data-path="${anexo.storage_path}" data-nome="${anexo.rotulo}" data-mime="${anexo.mime_type || 'application/pdf'}">
                Visualizar
              </button>
              ${telefoneCliente ? `
                <button type="button" class="btn-whatsapp-anexo px-2 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px] rounded-lg transition" title="Enviar documento via WhatsApp" data-id="${anexo.id}">
                  💬
                </button>
              ` : ''}
              ${podeExcluir ? `
                <button type="button" class="btn-excluir-anexo p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition text-xs" data-id="${anexo.id}" data-path="${anexo.storage_path}" title="Excluir anexo">
                  🗑️
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      // Listeners de Visualização no Lightbox
      container.querySelectorAll('.btn-ver-anexo').forEach(btn => {
        btn.addEventListener('click', async () => {
          const path = btn.getAttribute('data-path') || '';
          const nome = btn.getAttribute('data-nome') || 'Documento';
          const mime = btn.getAttribute('data-mime') || 'application/pdf';
          const { DocumentViewer } = await import('../../services/documentViewer');
          DocumentViewer.open(nome, path, mime);
        });
      });

      // Listeners de WhatsApp
      container.querySelectorAll('.btn-whatsapp-anexo').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const anexo = anexos.find(a => a.id === id);
          if (anexo && telefoneCliente) {
            const telLimpo = telefoneCliente.replace(/\D/g, '');
            const msg = AnexosService.montarMensagemWhatsApp(anexo, titularNome, this.currentLoadedViagem?.destino);
            window.open(`https://api.whatsapp.com/send?phone=55${telLimpo}&text=${msg}`, '_blank');
          }
        });
      });

      // Listeners de Exclusão com confirmação segura
      container.querySelectorAll('.btn-excluir-anexo').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const path = btn.getAttribute('data-path');
          if (!id) return;
          const confirmou = await showCustomConfirm(
            'Tem certeza de que deseja excluir este anexo? O arquivo será removido do sistema.',
            'Excluir Documento',
            { isDestructive: true, confirmText: 'Sim, Excluir' }
          );
          if (confirmou) {
            const { AnexosService } = await import('../../services/anexosService');
            await AnexosService.excluirAnexo(id, path || undefined);
            this.options.showToast('Documento removido com sucesso.', 'success');
            await this.atualizarListaDocumentosViagem(viagemId, clienteId);
            await this.options.onUpdate(this.currentLoadedViagem);
          }
        });
      });
    } catch (err: any) {
      console.error('[EditTravelModal] Erro ao carregar lista de anexos:', err);
      container.innerHTML = `<p class="text-xs text-rose-500">Erro ao carregar documentos: ${err.message}</p>`;
    }
  }

  /**
   * Abre o modal unificado de upload e categorização de anexos em lote
   */
  private async abrirModalIdentificacaoAnexos(
    files: File[],
    viagemId: string,
    clienteId?: string,
    passageiroNome?: string
  ): Promise<void> {
    const { UploadAnexoModal } = await import('../common/UploadAnexoModal');

    const listaPassageiros: { id: string; nome: string; isTitular?: boolean }[] = [];
    const titularNome = passageiroNome || this.currentLoadedViagem?.cliente?.nome || 'Passageiro Titular';

    if (clienteId) {
      listaPassageiros.push({
        id: clienteId,
        nome: titularNome,
        isTitular: true
      });
    }

    if (this.currentLoadedViagem?.cliente?.passaportes && Array.isArray(this.currentLoadedViagem.cliente.passaportes)) {
      this.currentLoadedViagem.cliente.passaportes.forEach((p: any) => {
        if (p.nome && p.nome !== titularNome && !listaPassageiros.some(x => x.nome === p.nome)) {
          listaPassageiros.push({ id: clienteId || '', nome: p.nome, isTitular: false });
        }
      });
    }

    if (this.currentLoadedViagem?.passageiros && Array.isArray(this.currentLoadedViagem.passageiros)) {
      this.currentLoadedViagem.passageiros.forEach((p: any) => {
        const nomePax = typeof p === 'string' ? p : (p?.nome || p?.name);
        if (nomePax && !listaPassageiros.some(x => x.nome === nomePax)) {
          listaPassageiros.push({ id: clienteId || '', nome: nomePax, isTitular: false });
        }
      });
    }

    const modal = new UploadAnexoModal({
      arquivos: files,
      viagemId,
      clienteId,
      passageiros: listaPassageiros,
      usuarioId: this.options.user?.id,
      showToast: (msg, tipo) => this.options.showToast(msg, tipo === 'error' ? 'error' : 'success'),
      onSuccess: async () => {
        await this.atualizarListaDocumentosViagem(viagemId, clienteId);
        await this.options.onUpdate(this.currentLoadedViagem);
      }
    });

    modal.open();
  }

  private atualizarBotoesPagamentoLoc(): void {
    const container = document.getElementById('lista-produtos-viagem-container');
    if (!container) return;

    container.querySelectorAll('.btn-formas-pagamento-loc').forEach(btn => {
      const loc = (btn.getAttribute('data-loc') || '').toUpperCase();
      const isConferido = !!this.locConferenciasMap[loc];
      const subProdutosLoc = (this.currentLoadedViagem?.produtos || []).filter(
        (p: any) => (p.codigo_reserva || 'SEM LOCALIZADOR').trim().toUpperCase() === loc
      );
      const isLocEmEdicao = isLocBloqueadoPorEdicao(this.selectedProductId, this.selectedProductDirty, subProdutosLoc);

      if (isConferido || isLocEmEdicao) {
        btn.classList.add('opacity-55', 'cursor-not-allowed');
        btn.setAttribute('title', isConferido ? 'Bloqueado Financeiramente' : 'Salve as alterações deste produto no editor lateral antes de receber.');
      } else {
        btn.classList.remove('opacity-55', 'cursor-not-allowed');
        btn.setAttribute('title', 'Definir Formas de Pagamento');
      }
    });
  }

  private registerKeyboardShortcuts(): void {
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }

    this.keydownHandler = (e: KeyboardEvent) => {
      const overlay = document.getElementById('modal-overlay');
      if (!overlay || overlay.classList.contains('pointer-events-none')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (this.currentActiveTab === 'detalhes') {
          const formEditar = document.getElementById('form-editar-viagem') as HTMLFormElement | null;
          formEditar?.requestSubmit();
        } else if (this.currentActiveTab === 'produtos' && this.selectedProductId) {
          const formProd = document.getElementById(`form-editar-produto-lateral-${this.selectedProductId}`) as HTMLFormElement | null;
          formProd?.requestSubmit();
        }
      }
    };

    window.addEventListener('keydown', this.keydownHandler);
  }

  private modalDismissCleanup: (() => void) | null = null;

  private closeModal(): void {
    this.mainFormDirty = false;
    EditTravelModal.activeStaticCleanup = null;
    if (this.modalDismissCleanup) {
      this.modalDismissCleanup();
      this.modalDismissCleanup = null;
    }
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.destAutocomplete) {
      this.destAutocomplete.destroy();
      this.destAutocomplete = null;
    }
    // Destruir autocompletes dos trechos
    const rows = document.querySelectorAll('.trecho-item-row');
    rows.forEach((row: any) => {
      if (row._autocompletes) {
        row._autocompletes.forEach((ac: any) => ac.destroy());
      }
    });

    const overlay = document.getElementById('modal-overlay');
    const container = document.getElementById('modal-container');
    if (overlay && container) {
      container.classList.remove('scale-100');
      container.classList.add('scale-95');
      overlay.classList.remove('opacity-100', 'pointer-events-auto');
      overlay.classList.add('opacity-0', 'pointer-events-none');
    }
  }

  private async renderCardConciliacaoBancaria(viagemId: string): Promise<void> {
    if (!podeAcessarFinanceiro(this.options.perfil)) return;
    const el = document.getElementById('card-conciliacao-bancaria-viagem');
    if (!el) return;

    const fmt = (val: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val) || 0);

    try {
      const { ConciliacaoService } = await import('../../services/conciliacaoService');
      const { escapeHtml } = await import('../../utils/textHelper');
      const res = await ConciliacaoService.listarVinculosPorViagem(viagemId);
      const { vinculos, medidorCliente, medidorComissao } = res;

      el.innerHTML = `
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <span>🪙</span>
              <span>Conciliação Bancária (Somente Leitura)</span>
            </h4>
            <span class="text-[10px] font-bold text-slate-400">${vinculos.length} vínculo(s) no banco</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70">
              <span class="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">Medidor 1 — Cliente (Agência)</span>
              <div class="text-xs font-black text-slate-800 dark:text-slate-100 mt-0.5">
                ${medidorCliente.status === 'nao_aplicavel' ? 'Não se aplica' : `${fmt(medidorCliente.valorLiquidado)} / ${fmt(medidorCliente.valorEsperado)}`}
              </div>
              ${medidorCliente.status !== 'nao_aplicavel' ? `<div class="text-[10px] text-slate-400">Falta: ${fmt(medidorCliente.saldoPendente)}${medidorCliente.valorTaxasRetencoes > 0 ? ` • Taxas: ${fmt(medidorCliente.valorTaxasRetencoes)}` : ''}</div>` : ''}
            </div>
            <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70">
              <span class="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">Medidor 2 — Comissão (Operadora)</span>
              <div class="text-xs font-black text-slate-800 dark:text-slate-100 mt-0.5">
                ${medidorComissao.status === 'nao_aplicavel' ? 'Não se aplica' : `${fmt(medidorComissao.valorLiquidado)} / ${fmt(medidorComissao.valorEsperado)}`}
              </div>
              ${medidorComissao.status !== 'nao_aplicavel' ? `<div class="text-[10px] text-slate-400">Falta: ${fmt(medidorComissao.saldoPendente)}${medidorComissao.valorTaxasRetencoes > 0 ? ` • Retenções: ${fmt(medidorComissao.valorTaxasRetencoes)}` : ''}</div>` : ''}
            </div>
          </div>

          ${vinculos.length > 0 ? `
            <div class="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar">
              ${vinculos.map(v => `
                <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-[11px]">
                  <div class="min-w-0">
                    <span class="font-bold text-slate-700 dark:text-slate-200">${v.transacao?.data_transacao ? new Date(v.transacao.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}</span>
                    <span class="text-slate-400 mx-1">•</span>
                    <span class="font-semibold text-slate-600 dark:text-slate-300 truncate">${escapeHtml(v.transacao?.banco_origem || 'Banco')} (${v.natureza_alocacao === 'repasse_comissao' ? 'Comissão' : 'Cliente'})</span>
                  </div>
                  <div class="font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                    ${fmt(v.valor_alocado)}${v.valor_taxa_retencao > 0 ? ` <span class="text-[10px] text-amber-600 font-bold">(+${fmt(v.valor_taxa_retencao)} taxa)</span>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="text-[11px] text-slate-400">Nenhuma entrada bancária vinculada a esta viagem até o momento.</p>`}
        </div>
      `;
    } catch (err: any) {
      const msg = String(err?.message || 'Erro ao consultar conciliação bancária desta viagem.')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      el.innerHTML = `
        <div class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 font-semibold">
          ⚠️ Não foi possível carregar o resumo de Conciliação Bancária: ${msg}
        </div>
      `;
    }
  }
}
