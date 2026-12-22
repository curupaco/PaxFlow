import { getSessaoAtual } from '../services/supabase';
import {
  ConciliacaoVendaVinculo,
  FinCategoriaEntradaConciliacao,
  FinContaBancaria,
  FinContaPagar,
  MedidorConciliacaoVenda,
  PerfilConsultor,
  ResumoConciliacaoVenda
} from '../types';
import {
  ConciliacaoService,
  ExtratoTransacao,
  LocPagamentoPendente,
  SugestaoMatch,
  ResumoConciliacao,
  FechamentoMes
} from '../services/conciliacaoService';
import { FinPlanoContasService } from '../services/finPlanoContasService';
import { UploadExtratoModal } from '../components/conciliacao/UploadExtratoModal';
import { LancarEntradaManualModal } from '../components/conciliacao/LancarEntradaManualModal';
import { ConciliarEntradaVendasModal } from '../components/conciliacao/ConciliarEntradaVendasModal';
import { CategoriasEntradaModal } from '../components/conciliacao/CategoriasEntradaModal';
import { VincularContaPagarModal } from '../components/conciliacao/VincularContaPagarModal';
import { JustificarEntradaModal } from '../components/conciliacao/JustificarEntradaModal';
import { FecharMesModal } from '../components/conciliacao/FecharMesModal';
import { showCustomAlert, showCustomConfirm, showCustomPrompt } from '../services/dialog';
import { renderHelpIcon } from '../utils/helpHelper';
import { podeAcessarFinanceiro, podeMovimentarConciliacao } from '../utils/permissaoFinanceiro';
import { escapeHtml } from '../utils/textHelper';

export class ConciliacaoPage {
  private container: HTMLElement;
  private user: any = null;
  private perfil: PerfilConsultor | null = null;
  private podeMovimentar: boolean = false;
  private transacoes: ExtratoTransacao[] = [];
  private pendentesLocs: LocPagamentoPendente[] = [];
  private contasPagar: FinContaPagar[] = [];
  private contasBancarias: FinContaBancaria[] = [];
  private categoriasEntrada: FinCategoriaEntradaConciliacao[] = [];
  private vendasConciliacao: ResumoConciliacaoVenda[] = [];
  private vinculosVendas: ConciliacaoVendaVinculo[] = [];
  private sugestoes: SugestaoMatch[] = [];
  private fechamentos: FechamentoMes[] = [];
  private resumo: ResumoConciliacao = {
    totalExtrato: 0,
    totalConciliado: 0,
    totalPendenteExtrato: 0,
    totalRecebimentosSemBanco: 0,
    qtdExtrato: 0,
    qtdConciliado: 0,
    qtdPendenteExtrato: 0,
    qtdRecebimentosSemBanco: 0,
    taxaConciliacao: 0
  };

  private activeTab: 'pendentes' | 'aguardando_venda' | 'vendas_banco' | 'conciliados' | 'saidas' | 'fechamentos' = 'pendentes';
  private filtroPeriodo: '90d' | 'mes_atual' | 'mes_anterior' | '180d' | 'ano_atual' | 'todos' = '90d';
  private filtroBusca: string = '';
  private filtroBanco: string = 'todos';
  private filtroOrigemTipo: string = 'todos';
  private filtroStatusVenda: 'todos' | 'pendentes' | 'conciliadas' | 'excedentes' = 'todos';
  private carregando: boolean = false;
  private erroCarregamento: string | null = null;
  private options?: { showHeader?: boolean };

  constructor(container: HTMLElement, options?: { showHeader?: boolean }) {
    this.container = container;
    this.options = options;
  }

  private fmtBRL(v: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
  }

  public async init(usuario?: any, perfilConsultor?: PerfilConsultor | null): Promise<void> {
    try {
      if (usuario && perfilConsultor) {
        this.user = usuario;
        this.perfil = perfilConsultor;
      } else {
        const { user, perfil, error } = await getSessaoAtual();
        if (error || !user) {
          this.renderAuthError('Usuário não autenticado. Faça login para acessar.');
          return;
        }
        this.user = user;
        this.perfil = perfil;
      }

      const podeAcessar = podeAcessarFinanceiro(this.perfil);
      if (!podeAcessar) {
        this.renderAuthError('Acesso Restrito: Apenas a Equipe Financeira ou Administradores autorizados possuem permissão para acessar a Conciliação Bancária.');
        return;
      }

      this.podeMovimentar = podeMovimentarConciliacao(this.perfil);
      await this.carregarDados();
    } catch (e: any) {
      console.error('Erro ao inicializar ConciliacaoPage:', e);
      this.renderAuthError('Erro ao carregar módulo de conciliação bancária.');
    }
  }

  private obterIntervaloPeriodo(): { dataInicio?: string; dataFim?: string } {
    const hoje = new Date();
    const fmt = (d: Date) => {
      const ano = d.getFullYear();
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const dia = String(d.getDate()).padStart(2, '0');
      return `${ano}-${mes}-${dia}`;
    };

    if (this.filtroPeriodo === 'mes_atual') {
      const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      return { dataInicio: fmt(ini), dataFim: fmt(fim) };
    }
    if (this.filtroPeriodo === 'mes_anterior') {
      const ini = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
      const fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
      return { dataInicio: fmt(ini), dataFim: fmt(fim) };
    }
    if (this.filtroPeriodo === '90d') {
      const ini = new Date(hoje.getTime() - 90 * 24 * 60 * 60 * 1000);
      return { dataInicio: fmt(ini) };
    }
    if (this.filtroPeriodo === '180d') {
      const ini = new Date(hoje.getTime() - 180 * 24 * 60 * 60 * 1000);
      return { dataInicio: fmt(ini) };
    }
    if (this.filtroPeriodo === 'ano_atual') {
      return { dataInicio: `${hoje.getFullYear()}-01-01` };
    }
    return {};
  }

  public async carregarDados(): Promise<void> {
    this.carregando = true;
    this.erroCarregamento = null;
    this.render();

    try {
      const intervalo = this.obterIntervaloPeriodo();
      const transacoes = await ConciliacaoService.listarTransacoesExtrato(intervalo);

      let dataInicio: string | undefined;
      let dataFim: string | undefined;
      const datasTransacoes = transacoes.map(t => t.data_transacao).filter(Boolean).sort();
      if (datasTransacoes.length > 0) {
        const primeiraData = new Date(datasTransacoes[0] + 'T00:00:00');
        const ultimaData = new Date(datasTransacoes[datasTransacoes.length - 1] + 'T23:59:59');
        dataInicio = new Date(primeiraData.getTime() - 45 * 24 * 60 * 60 * 1000).toISOString();
        dataFim = new Date(ultimaData.getTime() + 45 * 24 * 60 * 60 * 1000).toISOString();
      }

      const txIds = transacoes.map(t => t.id);

      const settled = await Promise.allSettled([
        ConciliacaoService.listarRecebimentosPendentes({ dataInicio, dataFim }),
        ConciliacaoService.listarFechamentos(),
        ConciliacaoService.listarContasPagarConciliacao({
          dataInicio: dataInicio ? dataInicio.split('T')[0] : undefined,
          dataFim: dataFim ? dataFim.split('T')[0] : undefined
        }),
        FinPlanoContasService.listarContasBancarias(true),
        ConciliacaoService.listarCategoriasEntrada(false),
        ConciliacaoService.listarVendasParaConciliacao(),
        txIds.length > 0 ? ConciliacaoService.listarVinculosVendas({ transacaoIds: txIds }) : Promise.resolve([])
      ]);

      const erros: string[] = [];
      const pick = <T>(res: PromiseSettledResult<T>, fallback: T, label: string): T => {
        if (res.status === 'fulfilled') return res.value;
        const msg = (res.reason as any)?.message || String(res.reason || 'Erro desconhecido');
        erros.push(`${label}: ${msg}`);
        return fallback;
      };

      const pendentesLocs = pick(settled[0], [], 'Recebimentos');
      const fechamentos = pick(settled[1], [], 'Fechamentos');
      const contasPagar = pick(settled[2], [], 'Contas a Pagar');
      const contasBancarias = pick(settled[3], [], 'Contas Bancárias');
      const categoriasEntrada = pick(settled[4], [], 'Categorias de Entrada');
      const vendasConciliacao = pick(settled[5], [], 'Vendas × Banco');
      const vinculosVendas = pick(settled[6], [], 'Vínculos N:N');

      if (erros.length > 0) {
        this.erroCarregamento = erros.join(' | ');
      }

      // Enriquecer cada transação com total_alocado, saldo_disponivel e lista de vínculos N:N
      const vinculosPorTx = new Map<string, ConciliacaoVendaVinculo[]>();
      for (const v of vinculosVendas) {
        const lista = vinculosPorTx.get(v.extrato_transacao_id) || [];
        lista.push(v);
        vinculosPorTx.set(v.extrato_transacao_id, lista);
      }

      for (const t of transacoes) {
        const vincs = vinculosPorTx.get(t.id) || [];
        const totalAlocado = vincs.reduce((acc, v) => acc + (Number(v.valor_alocado) || 0), 0);
        t.vinculos_vendas = vincs;
        t.total_alocado = Number(totalAlocado.toFixed(2));
        t.saldo_disponivel = Math.max(0, Number((Math.abs(t.valor) - totalAlocado).toFixed(2)));
      }

      this.transacoes = transacoes;
      this.pendentesLocs = pendentesLocs;
      this.fechamentos = fechamentos;
      this.contasPagar = contasPagar;
      this.contasBancarias = contasBancarias;
      this.categoriasEntrada = categoriasEntrada;
      this.vendasConciliacao = vendasConciliacao;
      this.vinculosVendas = vinculosVendas;
      this.resumo = ConciliacaoService.calcularResumo(transacoes, pendentesLocs);
      this.sugestoes = ConciliacaoService.calcularSmartMatches(transacoes, pendentesLocs, contasPagar);
    } catch (e: any) {
      console.error('Erro ao buscar dados de conciliação:', e);
      this.erroCarregamento = e?.message || 'Não foi possível carregar os dados completos da conciliação.';
    } finally {
      this.carregando = false;
      this.render();
    }
  }

  private getEntradasAguardandoVenda(): ExtratoTransacao[] {
    const idsAguardando = new Set(this.categoriasEntrada.filter(c => c.aguardando_venda).map(c => c.id));
    return this.transacoes.filter(t => {
      if (t.status !== 'justificado') return false;
      if (t.categoria_entrada_id && idsAguardando.has(t.categoria_entrada_id)) return true;
      return String(t.categoria_nao_venda || '').toLowerCase().includes('não liberada') ||
        String(t.categoria_nao_venda || '').toLowerCase().includes('nao liberada');
    });
  }

  private getEntradasCreditoPendentes(): ExtratoTransacao[] {
    return this.transacoes.filter(t => {
      const isDebito = t.tipo === 'DEBITO' || t.tipo === 'DEBIT';
      return !isDebito && (t.status === 'pendente' || t.status === 'parcial');
    });
  }

  private getSaidasDebito(): ExtratoTransacao[] {
    return this.transacoes.filter(t => t.tipo === 'DEBITO' || t.tipo === 'DEBIT');
  }

  private getTransacoesConciliadas(): ExtratoTransacao[] {
    const aguardandoIds = new Set(this.getEntradasAguardandoVenda().map(t => t.id));
    return this.transacoes.filter(t => {
      if (t.status === 'conciliado') return true;
      if (t.status === 'justificado' && !aguardandoIds.has(t.id)) return true;
      return false;
    });
  }

  public render(): void {
    if (this.carregando) {
      this.container.innerHTML = `
        <div class="flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <div class="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p class="text-xs font-bold text-slate-500 animate-pulse">Carregando dados da Conciliação Bancária...</p>
        </div>
      `;
      return;
    }

    const nomesContasCadastradas = new Set(this.contasBancarias.map(c => c.nome_banco));
    const nomesLegados = Array.from(
      new Set(
        this.transacoes
          .filter(t => !t.conta_bancaria_id && t.banco_origem && !nomesContasCadastradas.has(t.banco_origem))
          .map(t => t.banco_origem as string)
      )
    );

    const entradasPendentesCount = this.getEntradasCreditoPendentes().length;
    const aguardandoVendaCount = this.getEntradasAguardandoVenda().length;
    const saidasPendentesCount = this.getSaidasDebito().filter(t => t.status === 'pendente').length;
    const conciliadosCount = this.getTransacoesConciliadas().length;

    const showHeader = this.options?.showHeader !== false;

    this.container.innerHTML = `
      <div class="space-y-6 pb-12 animate-fade-in">
        ${this.erroCarregamento ? `
          <div class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <span>⚠️</span>
            <span>Falha ao carregar parte dos dados (verifique se a migration SQL foi executada no Supabase): ${escapeHtml(this.erroCarregamento)}</span>
          </div>
        ` : ''}
        ${!this.podeMovimentar ? `
          <div class="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <span>🔒</span>
            <span>Modo Somente Leitura — Movimentações (importação, lançamentos, vínculos, estornos e fechamento/reabertura de mês) estão restritas aos usuários autorizados.</span>
          </div>
        ` : ''}

        ${showHeader ? `
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div>
            <div class="flex items-center gap-2">
              <span class="p-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-black text-xl border border-emerald-100 dark:border-emerald-900/40">🪙</span>
              <h1 class="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                Conciliação Bancária
                <span class="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">FinRecon™ N:N</span>
                ${renderHelpIcon('conciliacao-bancaria')}
              </h1>
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
              Conciliação N:N de entradas bancárias com vendas (Cliente & Comissão) e contas a pagar.
            </p>
          </div>
        </div>
        ` : ''}

        <!-- Barra de Ações Rápidas (sempre visível mesmo dentro de Financeiro) -->
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 px-5 py-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div class="text-xs font-bold text-slate-500 dark:text-slate-400">
            Fontes: <span class="text-slate-800 dark:text-slate-200 font-black">Santander (.xlsx)</span> • <span class="text-slate-800 dark:text-slate-200 font-black">XP (.csv)</span> • <span class="text-slate-800 dark:text-slate-200 font-black">Getnet (.csv)</span> • <span class="text-slate-800 dark:text-slate-200 font-black">Lançamento Manual</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${this.podeMovimentar ? `
              <button id="btn-abrir-lancar-manual" class="h-[42px] px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs shadow-md shadow-indigo-600/15 transition active:scale-95 flex items-center gap-1.5 cursor-pointer">
                ➕ Lançar Entrada Manual
              </button>
              <button id="btn-abrir-upload-extrato" class="h-[42px] px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-black text-xs shadow-md shadow-emerald-500/20 transition active:scale-95 flex items-center gap-1.5 cursor-pointer">
                📁 Importar Extrato
              </button>
              <button id="btn-gerenciar-categorias-entrada" class="h-[42px] px-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5 border border-slate-200/60 dark:border-slate-700 cursor-pointer">
                🏷️ Categorias
              </button>
              <button id="btn-fechar-mes-modal" class="h-[42px] px-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5 border border-slate-200/60 dark:border-slate-700 cursor-pointer">
                🔒 Fechar Mês
              </button>
            ` : ''}
            <button id="btn-exportar-conciliacao" class="h-[42px] px-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition flex items-center gap-1.5 border border-slate-200/60 dark:border-slate-700 cursor-pointer">
              📥 Exportar CSV
            </button>
          </div>
        </div>

        <!-- KPI Scorecards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
            <div class="absolute top-0 left-0 right-0 h-1 bg-blue-500"></div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-black uppercase tracking-wider text-slate-400">Total Movimentado</span>
              <span class="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs">🏦</span>
            </div>
            <div class="text-xl font-black text-slate-900 dark:text-slate-100 mt-2">${this.fmtBRL(this.resumo.totalExtrato)}</div>
            <p class="text-[11px] text-slate-500 font-medium mt-1">${this.resumo.qtdExtrato} lançamentos bancários</p>
          </div>

          <div class="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
            <div class="absolute top-0 left-0 right-0 h-1 bg-emerald-500"></div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-black uppercase tracking-wider text-slate-400">Conciliado</span>
              <span class="p-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs">🎯</span>
            </div>
            <div class="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-2">${this.fmtBRL(this.resumo.totalConciliado)}</div>
            <div class="flex items-center gap-1.5 mt-1">
              <span class="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                ${this.resumo.taxaConciliacao.toFixed(1)}% resolvido
              </span>
            </div>
            <div class="mt-2.5">
              <div class="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-500" style="width: ${Math.min(100, Math.max(0, this.resumo.taxaConciliacao))}%"></div>
              </div>
            </div>
          </div>

          <div class="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
            <div class="absolute top-0 left-0 right-0 h-1 bg-amber-500"></div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-black uppercase tracking-wider text-slate-400">Saldo Livre no Banco</span>
              <span class="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 text-xs">⏳</span>
            </div>
            <div class="text-xl font-black text-amber-600 dark:text-amber-400 mt-2">${this.fmtBRL(this.resumo.totalPendenteEntradas ?? 0)}</div>
            <p class="text-[11px] text-slate-500 font-medium mt-1">${entradasPendentesCount} entrada(s) a alocar</p>
          </div>

          <div class="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
            <div class="absolute top-0 left-0 right-0 h-1 bg-purple-500"></div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-black uppercase tracking-wider text-slate-400">Aguardando Venda</span>
              <span class="p-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 text-xs">🕒</span>
            </div>
            <div class="text-xl font-black text-purple-600 dark:text-purple-400 mt-2">${aguardandoVendaCount}</div>
            <p class="text-[11px] text-slate-500 font-medium mt-1">Entradas aguardando liberação de venda</p>
          </div>
        </div>

        <!-- Workspace com Abas e Tabela -->
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div class="p-4 md:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div class="h-[42px] flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-fit max-w-full overflow-x-auto custom-scrollbar">
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'pendentes' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="pendentes">
                ⏳ Entradas a Conciliar (${entradasPendentesCount})
              </button>
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'vendas_banco' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="vendas_banco">
                ✈️ Vendas × Banco (${this.vendasConciliacao.length})
              </button>
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'aguardando_venda' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="aguardando_venda">
                🕒 Aguardando Venda (${aguardandoVendaCount})
              </button>
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'conciliados' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="conciliados">
                ✅ Conciliados (${conciliadosCount})
              </button>
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'saidas' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="saidas">
                💸 Saídas (${saidasPendentesCount})
              </button>
              <button class="tab-conciliacao h-full px-3.5 rounded-lg text-xs font-bold transition flex items-center whitespace-nowrap cursor-pointer ${this.activeTab === 'fechamentos' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-800'}" data-tab="fechamentos">
                🔒 Fechamentos (${this.fechamentos.length})
              </button>
            </div>

            ${this.activeTab !== 'fechamentos' ? `
            <div class="flex flex-wrap items-center gap-2">
              <select id="select-filtro-periodo" class="h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <option value="mes_atual" ${this.filtroPeriodo === 'mes_atual' ? 'selected' : ''}>Mês Atual</option>
                <option value="mes_anterior" ${this.filtroPeriodo === 'mes_anterior' ? 'selected' : ''}>Mês Anterior</option>
                <option value="90d" ${this.filtroPeriodo === '90d' ? 'selected' : ''}>Últimos 90 dias</option>
                <option value="180d" ${this.filtroPeriodo === '180d' ? 'selected' : ''}>Últimos 180 dias</option>
                <option value="ano_atual" ${this.filtroPeriodo === 'ano_atual' ? 'selected' : ''}>Ano Atual</option>
                <option value="todos" ${this.filtroPeriodo === 'todos' ? 'selected' : ''}>Todo o Histórico</option>
              </select>

              <select id="select-filtro-banco" class="h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <option value="todos">Todas as Contas</option>
                ${this.contasBancarias.map(c => {
                  const val = `id:${c.id}`;
                  return `<option value="${escapeHtml(val)}" ${this.filtroBanco === val ? 'selected' : ''}>${escapeHtml(c.nome_banco)}</option>`;
                }).join('')}
                ${nomesLegados.map(b => {
                  const val = `nome:${b}`;
                  return `<option value="${escapeHtml(val)}" ${this.filtroBanco === val ? 'selected' : ''}>${escapeHtml(b)} (Legado)</option>`;
                }).join('')}
              </select>

              ${this.activeTab === 'vendas_banco' ? `
                <select id="select-filtro-status-venda" class="h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <option value="todos" ${this.filtroStatusVenda === 'todos' ? 'selected' : ''}>Todas as Vendas</option>
                  <option value="pendentes" ${this.filtroStatusVenda === 'pendentes' ? 'selected' : ''}>Com Pendência no Banco</option>
                  <option value="conciliadas" ${this.filtroStatusVenda === 'conciliadas' ? 'selected' : ''}>100% Conciliadas</option>
                  <option value="excedentes" ${this.filtroStatusVenda === 'excedentes' ? 'selected' : ''}>Com Excedente</option>
                </select>
              ` : this.activeTab !== 'saidas' ? `
                <select id="select-filtro-origem-tipo" class="h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <option value="todos" ${this.filtroOrigemTipo === 'todos' ? 'selected' : ''}>Todas as Origens</option>
                  <option value="cliente_direto" ${this.filtroOrigemTipo === 'cliente_direto' ? 'selected' : ''}>👤 Cliente PIX/TED</option>
                  <option value="maquininha_cartao" ${this.filtroOrigemTipo === 'maquininha_cartao' ? 'selected' : ''}>💳 Maquininha / Cartão</option>
                  <option value="operadora_comissao" ${this.filtroOrigemTipo === 'operadora_comissao' ? 'selected' : ''}>🏢 Operadora / Comissão</option>
                  <option value="transferencia_interna" ${this.filtroOrigemTipo === 'transferencia_interna' ? 'selected' : ''}>🔄 Transferência Interna</option>
                  <option value="outros" ${this.filtroOrigemTipo === 'outros' ? 'selected' : ''}>🏷️ Outros</option>
                </select>
              ` : ''}

              <div class="relative">
                <input type="text" id="input-busca-conciliacao" value="${escapeHtml(this.filtroBusca)}" placeholder="Filtrar por texto, VIA, cliente ou valor..." class="h-[42px] pl-8 pr-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 w-52 sm:w-64" />
                <span class="absolute left-2.5 top-3.5 text-slate-400 text-xs">🔍</span>
              </div>
            </div>
            ` : ''}
          </div>

          <div id="conciliacao-tabela-wrapper" class="overflow-x-auto overflow-y-auto max-h-[calc(100vh-280px)] custom-scrollbar scroll-indicator-fade relative">
            ${this.renderTabelaPorAba()}
          </div>
        </div>
      </div>
    `;

    this.setupEventListeners();
  }

  private renderMedidorBadge(m: MedidorConciliacaoVenda): string {
    const mapa: Record<string, { cls: string; txt: string }> = {
      nao_aplicavel: { cls: 'bg-slate-100 dark:bg-slate-800 text-slate-400', txt: 'N/A' },
      sem_entrada: { cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300', txt: 'Sem Entrada' },
      parcial: { cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300', txt: `${m.percentual.toFixed(0)}% Parcial` },
      conciliado: { cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300', txt: 'Conciliado' },
      excedente: { cls: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300', txt: 'Excedente' }
    };
    const cfg = mapa[m.status] || mapa.sem_entrada;
    if (m.status === 'nao_aplicavel') {
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${cfg.cls}">Não se aplica</span>`;
    }
    return `
      <div class="space-y-0.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-black text-slate-800 dark:text-slate-100">${this.fmtBRL(m.valorLiquidado)}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[10px] font-black ${cfg.cls}">${cfg.txt}</span>
        </div>
        <div class="text-[10px] text-slate-400">
          Esperado: ${this.fmtBRL(m.valorEsperado)}${m.valorTaxasRetencoes > 0 ? ` • Taxas: ${this.fmtBRL(m.valorTaxasRetencoes)}` : ''}
        </div>
        ${m.saldoPendente > 0.01 ? `<div class="text-[10px] font-bold text-amber-600">Falta: ${this.fmtBRL(m.saldoPendente)}</div>` : ''}
      </div>
    `;
  }

  private filtrarTransacoes(lista: ExtratoTransacao[], ignorarOrigem: boolean = false): ExtratoTransacao[] {
    const termo = this.filtroBusca.toLowerCase().trim();
    return lista.filter(t => {
      if (this.filtroBanco !== 'todos') {
        if (this.filtroBanco.startsWith('id:')) {
          const idConta = this.filtroBanco.slice(3);
          const contaObj = this.contasBancarias.find(c => c.id === idConta);
          const bateId = t.conta_bancaria_id === idConta;
          const bateNomeSemId = !t.conta_bancaria_id && contaObj && t.banco_origem === contaObj.nome_banco;
          if (!bateId && !bateNomeSemId) return false;
        } else if (this.filtroBanco.startsWith('nome:')) {
          const nome = this.filtroBanco.slice(5);
          if (t.banco_origem !== nome) return false;
        } else if (t.banco_origem !== this.filtroBanco) {
          return false;
        }
      }
      if (!ignorarOrigem && this.filtroOrigemTipo !== 'todos' && t.origem_tipo !== this.filtroOrigemTipo) return false;
      if (!termo) return true;
      return (
        t.descricao.toLowerCase().includes(termo) ||
        (t.pagador_nome || '').toLowerCase().includes(termo) ||
        (t.documento || '').toLowerCase().includes(termo) ||
        (t.categoria_nao_venda || '').toLowerCase().includes(termo) ||
        String(t.valor).includes(termo)
      );
    });
  }

  private renderTabelaPorAba(): string {
    if (this.activeTab === 'pendentes') {
      const lista = this.filtrarTransacoes(this.getEntradasCreditoPendentes());
      if (lista.length === 0) {
        return `
          <div class="p-12 text-center">
            <span class="text-4xl">🎉</span>
            <h3 class="text-sm font-bold text-slate-700 dark:text-slate-200 mt-2">Nenhuma entrada pendente ou parcial</h3>
            <p class="text-xs text-slate-400 mt-1">Importe um extrato ou lance uma entrada manual para conciliar com as vendas.</p>
          </div>
        `;
      }

      return `
        <table class="w-full text-left text-xs border-collapse min-w-[860px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Data / Conta</th>
              <th class="p-4">Descrição / Pagador</th>
              <th class="p-4 text-right">Total Entrada</th>
              <th class="p-4 text-right">Saldo Livre</th>
              <th class="p-4 text-center w-56">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
            ${lista.map(t => {
              const alocado = Number(t.total_alocado) || 0;
              const saldoLivre = t.saldo_disponivel ?? Math.max(0, Math.abs(t.valor) - alocado);
              return `
                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                  <td class="p-4 align-middle">
                    <div class="font-bold text-slate-800 dark:text-slate-100">${new Date(t.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                    <div class="text-[10px] text-slate-400 font-semibold">${escapeHtml(t.banco_origem || 'Conta')} ${t.origem_lancamento === 'manual' ? '• ✍️ Manual' : ''}</div>
                  </td>
                  <td class="p-4 align-middle">
                    <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(t.descricao)}</div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1">
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${t.status === 'parcial' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'}">
                        ${t.status === 'parcial' ? 'Parcialmente Alocada' : 'Pendente'}
                      </span>
                      ${t.pagador_nome ? `<span class="text-[10px] text-slate-500 font-semibold">${escapeHtml(t.pagador_nome)}</span>` : ''}
                      ${t.alerta_repasse_getnet ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-black">💳 Possível Repasse Getnet</span>` : ''}
                    </div>
                    ${t.vinculos_vendas && t.vinculos_vendas.length > 0 ? `
                      <div class="flex flex-wrap gap-1.5 mt-1.5">
                        ${t.vinculos_vendas.map(v => `
                          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/50 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                            ${escapeHtml(v.viagem?.codigo_ref || 'VIA')} • ${this.fmtBRL(v.valor_alocado)} (${v.natureza_alocacao === 'repasse_comissao' ? 'Comissão' : 'Cliente'})
                            ${this.podeMovimentar ? `<button type="button" class="btn-remover-vinculo-nn ml-1 text-rose-500 hover:text-rose-700 font-black cursor-pointer" data-vinculo-id="${v.id}" title="Estornar este vínculo">&times;</button>` : ''}
                          </span>
                        `).join('')}
                      </div>
                    ` : ''}
                  </td>
                  <td class="p-4 align-middle text-right font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">${this.fmtBRL(t.valor)}</td>
                  <td class="p-4 align-middle text-right font-black text-emerald-600 dark:text-emerald-400 text-sm whitespace-nowrap">
                    ${this.fmtBRL(saldoLivre)}
                    ${alocado > 0 ? `<div class="text-[10px] text-slate-400 font-semibold">Já alocado: ${this.fmtBRL(alocado)}</div>` : ''}
                  </td>
                  <td class="p-4 align-middle text-center">
                    ${this.podeMovimentar ? `
                      <div class="flex items-center justify-center gap-1.5">
                        <button class="btn-abrir-vincular-nn px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-[11px] font-black transition cursor-pointer" data-id="${t.id}">
                          🔗 Vincular Vendas
                        </button>
                        ${alocado === 0 ? `
                          <button class="btn-abrir-justificar px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 rounded-xl text-[11px] font-bold transition cursor-pointer" data-id="${t.id}" title="Classificar / Não-Venda">
                            🏷️
                          </button>
                        ` : ''}
                        ${t.origem_lancamento === 'manual' && alocado === 0 ? `
                          <button class="btn-excluir-entrada-manual px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 rounded-xl text-[11px] font-bold transition cursor-pointer" data-id="${t.id}" title="Excluir lançamento manual">
                            🗑️
                          </button>
                        ` : ''}
                      </div>
                    ` : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    if (this.activeTab === 'vendas_banco') {
      const q = this.filtroBusca.toLowerCase().trim();
      const lista = this.vendasConciliacao.filter(v => {
        if (this.filtroStatusVenda === 'pendentes') {
          const pendCli = v.medidorCliente.status === 'sem_entrada' || v.medidorCliente.status === 'parcial';
          const pendCom = v.medidorComissao.status === 'sem_entrada' || v.medidorComissao.status === 'parcial';
          if (!pendCli && !pendCom) return false;
        } else if (this.filtroStatusVenda === 'conciliadas') {
          const okCli = v.medidorCliente.status === 'conciliado' || v.medidorCliente.status === 'nao_aplicavel';
          const okCom = v.medidorComissao.status === 'conciliado' || v.medidorComissao.status === 'nao_aplicavel';
          if (!okCli || !okCom || (v.medidorCliente.status === 'nao_aplicavel' && v.medidorComissao.status === 'nao_aplicavel')) return false;
        } else if (this.filtroStatusVenda === 'excedentes') {
          if (v.medidorCliente.status !== 'excedente' && v.medidorComissao.status !== 'excedente') return false;
        }
        if (!q) return true;
        return (
          v.codigoRef.toLowerCase().includes(q) ||
          v.clienteNome.toLowerCase().includes(q) ||
          v.destino.toLowerCase().includes(q) ||
          v.localizadores.some(l => l.toLowerCase().includes(q))
        );
      });

      if (lista.length === 0) {
        return `<div class="p-12 text-center text-xs text-slate-400">Nenhuma venda encontrada para os filtros selecionados.</div>`;
      }

      return `
        <table class="w-full text-left text-xs border-collapse min-w-[920px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Venda / Cliente</th>
              <th class="p-4">Medidor 1 — Cliente (Agência)</th>
              <th class="p-4">Medidor 2 — Comissão (Operadora)</th>
              <th class="p-4 text-center w-40">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
            ${lista.map(v => `
              <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                <td class="p-4 align-middle">
                  <div class="font-black text-slate-800 dark:text-slate-100">${escapeHtml(v.codigoRef)} • ${escapeHtml(v.clienteNome)}</div>
                  <div class="text-[10px] text-slate-400">${escapeHtml(v.destino)}${v.dataIda ? ` • Ida: ${new Date(v.dataIda + 'T12:00:00').toLocaleDateString('pt-BR')}` : ''}</div>
                </td>
                <td class="p-4 align-middle">${this.renderMedidorBadge(v.medidorCliente)}</td>
                <td class="p-4 align-middle">${this.renderMedidorBadge(v.medidorComissao)}</td>
                <td class="p-4 align-middle text-center">
                  ${this.podeMovimentar ? `
                    <button class="btn-vincular-por-venda px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-black transition cursor-pointer" data-viagem-id="${v.viagemId}">
                      🔗 Vincular Entradas
                    </button>
                  ` : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (this.activeTab === 'aguardando_venda') {
      const lista = this.filtrarTransacoes(this.getEntradasAguardandoVenda());
      if (lista.length === 0) {
        return `<div class="p-12 text-center text-xs text-slate-400">Nenhuma entrada aguardando liberação de venda no momento.</div>`;
      }

      return `
        <table class="w-full text-left text-xs border-collapse min-w-[780px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Data / Conta</th>
              <th class="p-4">Descrição / Observação</th>
              <th class="p-4 text-right">Valor</th>
              <th class="p-4 text-center w-48">Ação</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            ${lista.map(t => `
              <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                <td class="p-4">
                  <div class="font-bold">${new Date(t.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                  <div class="text-[10px] text-slate-400">${escapeHtml(t.banco_origem || 'Conta')}</div>
                </td>
                <td class="p-4">
                  <div class="font-bold">${escapeHtml(t.descricao)}</div>
                  ${t.observacao_justificativa ? `<div class="text-[11px] text-slate-500">${escapeHtml(t.observacao_justificativa)}</div>` : ''}
                </td>
                <td class="p-4 text-right font-black text-emerald-600">${this.fmtBRL(t.valor)}</td>
                <td class="p-4 text-center">
                  ${this.podeMovimentar ? `
                    <button class="btn-abrir-vincular-nn px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-black cursor-pointer" data-id="${t.id}">
                      🔗 Vincular Venda Agora
                    </button>
                  ` : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (this.activeTab === 'conciliados') {
      const lista = this.filtrarTransacoes(this.getTransacoesConciliadas());
      if (lista.length === 0) {
        return `<div class="p-12 text-center text-xs text-slate-400">Nenhum lançamento conciliado ou justificado encontrado.</div>`;
      }

      return `
        <table class="w-full text-left text-xs border-collapse min-w-[820px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Data / Conta</th>
              <th class="p-4">Descrição / Vínculos N:N</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-right">Valor</th>
              <th class="p-4 text-center w-36">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
            ${lista.map(t => `
              <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                <td class="p-4 align-middle">
                  <div class="font-bold text-slate-800 dark:text-slate-100">${new Date(t.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
                  <div class="text-[10px] text-slate-400 font-semibold">${escapeHtml(t.banco_origem || 'Extrato')}</div>
                </td>
                <td class="p-4 align-middle">
                  <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(t.descricao)}</div>
                  ${t.vinculos_vendas && t.vinculos_vendas.length > 0 ? `
                    <div class="flex flex-wrap gap-1.5 mt-1.5">
                      ${t.vinculos_vendas.map(v => `
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/50 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                          ${escapeHtml(v.viagem?.codigo_ref || 'VIA')} • ${this.fmtBRL(v.valor_alocado)} (${v.natureza_alocacao === 'repasse_comissao' ? 'Comissão' : 'Cliente'})
                          ${this.podeMovimentar ? `<button type="button" class="btn-remover-vinculo-nn ml-1 text-rose-500 hover:text-rose-700 font-black cursor-pointer" data-vinculo-id="${v.id}" title="Estornar apenas este vínculo">&times;</button>` : ''}
                        </span>
                      `).join('')}
                    </div>
                  ` : t.observacao_justificativa ? `<div class="text-[10px] text-slate-400 truncate max-w-xs">${escapeHtml(t.observacao_justificativa)}</div>` : ''}
                </td>
                <td class="p-4 align-middle">
                  ${t.status === 'conciliado' ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">✅ Conciliado</span>`
                    : t.status === 'parcial' ? `<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black">🌓 Parcial</span>`
                    : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">🏷️ ${escapeHtml(t.categoria_nao_venda || 'Justificado')}</span>`}
                </td>
                <td class="p-4 align-middle text-right font-black text-slate-800 dark:text-slate-100 text-sm">${this.fmtBRL(t.valor)}</td>
                <td class="p-4 align-middle text-center">
                  ${this.podeMovimentar ? `
                    <button class="btn-reverter-conciliacao px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 rounded-xl text-[11px] font-bold transition border border-rose-200/60 cursor-pointer" data-id="${t.id}">
                      ↩️ Desfazer Tudo
                    </button>
                  ` : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (this.activeTab === 'saidas') {
      const lista = this.filtrarTransacoes(this.getSaidasDebito(), true);
      if (lista.length === 0) {
        return `<div class="p-12 text-center text-xs text-slate-400">Nenhuma saída (débito) encontrada nos extratos importados.</div>`;
      }
      return `
        <table class="w-full text-left text-xs border-collapse min-w-[760px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Data / Conta</th>
              <th class="p-4">Descrição</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-right">Valor Saída</th>
              <th class="p-4 text-center w-44">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            ${lista.map(t => `
              <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                <td class="p-4"><div class="font-bold">${new Date(t.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</div><div class="text-[10px] text-slate-400">${escapeHtml(t.banco_origem || 'Conta')}</div></td>
                <td class="p-4 font-bold">${escapeHtml(t.descricao)}</td>
                <td class="p-4"><span class="px-2 py-0.5 rounded-full text-[10px] font-black ${t.status === 'pendente' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${t.status}</span></td>
                <td class="p-4 text-right font-black text-rose-600">-${this.fmtBRL(Math.abs(t.valor))}</td>
                <td class="p-4 text-center">
                  ${this.podeMovimentar ? (t.status === 'pendente' ? `
                    <button class="btn-abrir-vincular-conta-pagar px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-[11px] font-black cursor-pointer" data-id="${t.id}">💰 Vincular Conta</button>
                  ` : `
                    <button class="btn-reverter-conciliacao px-2.5 py-1.5 bg-rose-50 text-rose-600 rounded-xl text-[11px] font-bold cursor-pointer" data-id="${t.id}">↩️ Desfazer</button>
                  `) : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (this.activeTab === 'fechamentos') {
      if (this.fechamentos.length === 0) {
        return `
          <div class="p-12 text-center">
            <span class="text-4xl">🔒</span>
            <h3 class="text-sm font-bold text-slate-700 dark:text-slate-200 mt-2">Nenhum mês fechado até o momento</h3>
            <p class="text-xs text-slate-400 mt-1">Utilize o botão "Fechar Mês" acima para consolidar uma competência contábil.</p>
          </div>
        `;
      }

      return `
        <table class="w-full text-left text-xs border-collapse min-w-[780px]">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="p-4">Competência</th>
              <th class="p-4">Data / Auditoria</th>
              <th class="p-4">Observações</th>
              <th class="p-4">Status</th>
              <th class="p-4 text-center w-40">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
            ${this.fechamentos.map(f => {
              const fechado = (f.status || 'fechado') === 'fechado';
              return `
                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                  <td class="p-4 align-middle font-black text-slate-800 dark:text-slate-100 text-sm">${f.ano_mes}</td>
                  <td class="p-4 align-middle text-slate-600 dark:text-slate-300">
                    <div>${new Date(f.data_fechamento).toLocaleString('pt-BR')}</div>
                    ${f.reaberto_em ? `<div class="text-[10px] text-amber-600 font-semibold">Reaberto em ${new Date(f.reaberto_em).toLocaleString('pt-BR')}</div>` : ''}
                  </td>
                  <td class="p-4 align-middle text-xs text-slate-500">
                    ${f.motivo_reabertura ? `<div>Motivo reabertura: ${escapeHtml(f.motivo_reabertura)}</div>` : ''}
                    ${f.observacoes ? `<div>${escapeHtml(f.observacoes)}</div>` : '-'}
                  </td>
                  <td class="p-4 align-middle">
                    <span class="px-2.5 py-1 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${fechado ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'}">
                      ${fechado ? '🔒 Fechado' : '🔓 Reaberto'}
                    </span>
                  </td>
                  <td class="p-4 align-middle text-center">
                    ${this.podeMovimentar ? (fechado ? `
                      <button class="btn-reabrir-competencia px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-[11px] font-black border border-amber-200 cursor-pointer" data-ano-mes="${f.ano_mes}">
                        🔓 Reabrir Mês
                      </button>
                    ` : `
                      <button class="btn-refechar-competencia px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-xl text-[11px] font-black border border-rose-200 cursor-pointer" data-ano-mes="${f.ano_mes}">
                        🔒 Fechar Novamente
                      </button>
                    `) : `<span class="text-[10px] text-slate-400 italic">Somente leitura</span>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
    }

    return '';
  }

  private setupEventListeners(): void {
    this.container.querySelectorAll('.tab-conciliacao').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab') as any;
        if (tab) {
          this.activeTab = tab;
          this.render();
        }
      });
    });

    const atualizarTabela = () => {
      const wrapper = this.container.querySelector('#conciliacao-tabela-wrapper');
      if (wrapper) {
        wrapper.innerHTML = this.renderTabelaPorAba();
        this.setupTabelaActions();
      }
    };

    const inputBusca = this.container.querySelector('#input-busca-conciliacao') as HTMLInputElement;
    inputBusca?.addEventListener('input', () => {
      this.filtroBusca = inputBusca.value;
      atualizarTabela();
    });

    const selectPeriodo = this.container.querySelector('#select-filtro-periodo') as HTMLSelectElement;
    selectPeriodo?.addEventListener('change', () => {
      this.filtroPeriodo = selectPeriodo.value as any;
      void this.carregarDados();
    });

    const selectBanco = this.container.querySelector('#select-filtro-banco') as HTMLSelectElement;
    selectBanco?.addEventListener('change', () => {
      this.filtroBanco = selectBanco.value;
      atualizarTabela();
    });

    const selectOrigem = this.container.querySelector('#select-filtro-origem-tipo') as HTMLSelectElement;
    selectOrigem?.addEventListener('change', () => {
      this.filtroOrigemTipo = selectOrigem.value;
      atualizarTabela();
    });

    const selectStatusVenda = this.container.querySelector('#select-filtro-status-venda') as HTMLSelectElement;
    selectStatusVenda?.addEventListener('change', () => {
      this.filtroStatusVenda = selectStatusVenda.value as any;
      atualizarTabela();
    });

    this.container.querySelector('#btn-abrir-lancar-manual')?.addEventListener('click', () => {
      LancarEntradaManualModal.abrir(async (entradaCriada, abrirVinculo) => {
        await this.carregarDados();
        if (abrirVinculo && entradaCriada) {
          const atualizada = this.transacoes.find(t => t.id === entradaCriada.id) || entradaCriada;
          ConciliarEntradaVendasModal.abrirPorEntrada(atualizada, this.vendasConciliacao, () => this.carregarDados());
        }
      });
    });

    this.container.querySelector('#btn-abrir-upload-extrato')?.addEventListener('click', () => {
      this.abrirUploadExtrato();
    });

    this.container.querySelector('#btn-gerenciar-categorias-entrada')?.addEventListener('click', () => {
      CategoriasEntradaModal.abrir(() => this.carregarDados());
    });

    this.container.querySelector('#btn-fechar-mes-modal')?.addEventListener('click', () => {
      this.abrirFecharMes();
    });

    this.container.querySelector('#btn-exportar-conciliacao')?.addEventListener('click', () => {
      this.exportarCSV();
    });

    this.setupTabelaActions();
  }

  public abrirUploadExtrato(): void {
    if (!this.podeMovimentar) {
      showCustomAlert('Permissão negada: movimentação restrita a usuários autorizados.', 'warning');
      return;
    }
    UploadExtratoModal.abrir(() => this.carregarDados());
  }

  public abrirFecharMes(): void {
    if (!this.podeMovimentar) {
      showCustomAlert('Apenas usuários autorizados na Conciliação podem fechar ou reabrir competências.', 'warning');
      return;
    }
    FecharMesModal.abrir(() => this.carregarDados(), this.transacoes);
  }

  public exportarCSV(): void {
    ConciliacaoService.exportarRelatorioCSV(this.transacoes);
  }

  private setupTabelaActions(): void {
    this.container.querySelectorAll('.btn-abrir-vincular-nn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const transacao = this.transacoes.find(t => t.id === id);
        if (transacao) {
          ConciliarEntradaVendasModal.abrirPorEntrada(transacao, this.vendasConciliacao, () => this.carregarDados());
        }
      });
    });

    this.container.querySelectorAll('.btn-vincular-por-venda').forEach(btn => {
      btn.addEventListener('click', () => {
        const viagemId = btn.getAttribute('data-viagem-id');
        const venda = this.vendasConciliacao.find(v => v.viagemId === viagemId);
        if (venda) {
          const entradasLivres = this.getEntradasCreditoPendentes();
          ConciliarEntradaVendasModal.abrirPorVenda(venda, entradasLivres, () => this.carregarDados());
        }
      });
    });

    this.container.querySelectorAll('.btn-abrir-vincular-conta-pagar').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const transacao = this.transacoes.find(t => t.id === id);
        if (transacao) {
          VincularContaPagarModal.abrir(transacao, () => this.carregarDados());
        }
      });
    });

    this.container.querySelectorAll('.btn-abrir-justificar').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const transacao = this.transacoes.find(t => t.id === id);
        if (transacao) {
          JustificarEntradaModal.abrir(transacao, () => this.carregarDados());
        }
      });
    });

    this.container.querySelectorAll('.btn-excluir-entrada-manual').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;
        const ok = await showCustomConfirm(
          'Deseja excluir este lançamento manual? Esta ação não poderá ser desfeita.',
          'Excluir Entrada Manual',
          { isDestructive: true, confirmText: 'Sim, Excluir' }
        );
        if (!ok) return;
        try {
          await ConciliacaoService.excluirEntradaManual(id);
          showCustomAlert('Entrada manual excluída com sucesso.', 'success');
          await this.carregarDados();
        } catch (e: any) {
          showCustomAlert(`Falha ao excluir entrada: ${e.message || e}`, 'error');
        }
      });
    });

    this.container.querySelectorAll('.btn-remover-vinculo-nn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const vinculoId = btn.getAttribute('data-vinculo-id');
        if (!vinculoId) return;
        const ok = await showCustomConfirm(
          'Deseja estornar apenas este vínculo? O valor voltará para o saldo livre da entrada bancária.',
          'Estornar Vínculo',
          { isDestructive: true, confirmText: 'Sim, Estornar' }
        );
        if (!ok) return;
        try {
          await ConciliacaoService.removerVinculoVenda(vinculoId);
          showCustomAlert('Vínculo estornado com sucesso!', 'success');
          await this.carregarDados();
        } catch (e: any) {
          showCustomAlert(`Falha ao estornar vínculo: ${e.message || e}`, 'error');
        }
      });
    });

    this.container.querySelectorAll('.btn-reverter-conciliacao').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (!id) return;

        const confirmou = await showCustomConfirm(
          'Deseja realmente desfazer toda a conciliação deste lançamento?',
          'Desfazer Conciliação',
          { isDestructive: true, confirmText: 'Sim, Desfazer' }
        );
        if (!confirmou) return;

        try {
          await ConciliacaoService.reverterConciliacao(id);
          showCustomAlert('Conciliação revertida com sucesso.', 'success');
          await this.carregarDados();
        } catch (e: any) {
          showCustomAlert(`Falha ao reverter: ${e.message || 'Erro inesperado'}`, 'error');
        }
      });
    });

    this.container.querySelectorAll('.btn-reabrir-competencia').forEach(btn => {
      btn.addEventListener('click', async () => {
        const anoMes = btn.getAttribute('data-ano-mes');
        if (!anoMes) return;
        const motivo = await showCustomPrompt(
          `Informe o motivo para reabrir a competência ${anoMes}:`,
          'Reabrir Competência',
          'Ajuste de conciliação'
        );
        if (!motivo) return;
        try {
          await ConciliacaoService.reabrirCompetencia(anoMes, motivo);
          showCustomAlert(`Competência ${anoMes} reaberta para ajustes!`, 'success');
          await this.carregarDados();
        } catch (e: any) {
          showCustomAlert(`Falha ao reabrir mês: ${e.message || e}`, 'error');
        }
      });
    });

    this.container.querySelectorAll('.btn-refechar-competencia').forEach(btn => {
      btn.addEventListener('click', async () => {
        const anoMes = btn.getAttribute('data-ano-mes');
        if (!anoMes) return;
        try {
          await ConciliacaoService.fecharCompetencia(anoMes, 'Competência fechada novamente após ajustes');
          showCustomAlert(`Competência ${anoMes} fechada novamente!`, 'success');
          await this.carregarDados();
        } catch (e: any) {
          showCustomAlert(`Falha ao fechar mês: ${e.message || e}`, 'error');
        }
      });
    });
  }

  /**
   * Atualiza o estado da conciliação em memória após vincular ou aceitar Smart Match
   */
  public aplicarConciliacaoEmMemoria(transacaoId: string, locPagamentoIds?: string[], contaPagarId?: string): void {
    const transacao = this.transacoes.find(t => t.id === transacaoId);
    if (transacao) {
      transacao.status = 'conciliado';
      if (locPagamentoIds && locPagamentoIds.length > 0) {
        (transacao as any).loc_pagamento_id = locPagamentoIds[0];
      }
      if (contaPagarId) {
        (transacao as any).conta_pagar_id = contaPagarId;
      }
    }

    if (locPagamentoIds && locPagamentoIds.length > 0) {
      const idsSet = new Set(locPagamentoIds);
      this.pendentesLocs = this.pendentesLocs.filter(p => !idsSet.has(p.id));
    }

    if (contaPagarId) {
      this.contasPagar = this.contasPagar.filter(c => c.id !== contaPagarId);
    }

    this.sugestoes = this.sugestoes.filter(s => s.transacaoExtratoId !== transacaoId);
    this.resumo = ConciliacaoService.calcularResumo(this.transacoes, this.pendentesLocs);
    this.render();
  }

  private renderAuthError(msg: string): void {
    this.container.innerHTML = `
      <div class="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
        <span class="text-4xl mb-3">🔒</span>
        <h2 class="text-base font-black text-slate-800 dark:text-slate-100">Acesso Restrito</h2>
        <p class="text-xs text-slate-500 max-w-md mt-1 mb-4">${msg}</p>
        <button onclick="window.location.hash='#dashboard'" class="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition">
          Voltar ao Início
        </button>
      </div>
    `;
  }
}
