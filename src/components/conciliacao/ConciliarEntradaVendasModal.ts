import { ConciliacaoService, ExtratoTransacao } from '../../services/conciliacaoService';
import { NaturezaAlocacaoVenda, ResumoConciliacaoVenda } from '../../types';
import { calcularSugestoesEntradaParaVendas } from '../../utils/conciliacaoVendasHelper';
import { showCustomAlert } from '../../services/dialog';

interface AlocacaoRascunhoVenda {
  venda: ResumoConciliacaoVenda;
  naturezaAlocacao: NaturezaAlocacaoVenda;
  valorAlocado: number;
  valorTaxaRetencao: number;
  produtoViagemId: string;
  codigoLocalizador: string;
  observacoes: string;
}

interface AlocacaoRascunhoEntrada {
  entrada: ExtratoTransacao;
  valorAlocado: number;
  valorTaxaRetencao: number;
  observacoes: string;
}

export class ConciliarEntradaVendasModal {
  private static overlay: HTMLElement | null = null;
  private static modo: 'por_entrada' | 'por_venda' = 'por_entrada';
  private static transacaoAlvo: ExtratoTransacao | null = null;
  private static vendasDisponiveis: ResumoConciliacaoVenda[] = [];
  private static vendaAlvo: ResumoConciliacaoVenda | null = null;
  private static entradasDisponiveis: ExtratoTransacao[] = [];
  private static alocacoesVendas: Map<string, AlocacaoRascunhoVenda> = new Map();
  private static alocacoesEntradas: Map<string, AlocacaoRascunhoEntrada> = new Map();
  private static onSucessoCallback: (() => void) | null = null;

  private static fmtBRL(v: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
  }

  public static async abrirPorEntrada(
    transacao: ExtratoTransacao,
    vendas: ResumoConciliacaoVenda[],
    onSucesso?: () => void
  ): Promise<void> {
    this.modo = 'por_entrada';
    this.transacaoAlvo = transacao;
    this.vendasDisponiveis = vendas;
    this.alocacoesVendas.clear();
    this.onSucessoCallback = onSucesso || null;
    this.montarOverlay();
    this.renderPorEntrada();
  }

  public static async abrirPorVenda(
    venda: ResumoConciliacaoVenda,
    entradasComSaldo: ExtratoTransacao[],
    onSucesso?: () => void
  ): Promise<void> {
    this.modo = 'por_venda';
    this.vendaAlvo = venda;
    this.entradasDisponiveis = entradasComSaldo;
    this.alocacoesEntradas.clear();
    this.onSucessoCallback = onSucesso || null;
    this.montarOverlay();
    this.renderPorVenda();
  }

  private static montarOverlay(): void {
    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-conciliar-nn-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';
    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[960px] max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col overflow-hidden" id="modal-conciliar-nn-card">
        <div class="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600 shrink-0"></div>
        <div id="modal-conciliar-nn-body" class="flex flex-col flex-1 min-h-0"></div>
      </div>
    `;
    document.body.appendChild(this.overlay);
    requestAnimationFrame(() => {
      this.overlay?.classList.remove('opacity-0');
      document.getElementById('modal-conciliar-nn-card')?.classList.remove('scale-95');
    });
  }

  private static renderPorEntrada(): void {
    const root = document.getElementById('modal-conciliar-nn-body');
    const tx = this.transacaoAlvo;
    if (!root || !tx) return;

    const jaAlocado = Number(tx.total_alocado) || 0;
    const saldoLivre = Math.max(0, Math.abs(tx.valor) - jaAlocado);
    const sugestoes = calcularSugestoesEntradaParaVendas(
      {
        data_transacao: tx.data_transacao,
        descricao: tx.descricao,
        pagador_nome: tx.pagador_nome,
        saldoDisponivel: saldoLivre,
        origem_tipo: tx.origem_tipo
      },
      this.vendasDisponiveis
    );
    const sugestoesMap = new Map(sugestoes.map(s => [s.viagemId, s]));

    root.innerHTML = `
      <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h2 class="text-base font-black text-slate-800 dark:text-slate-100">🔗 Conciliar Entrada Bancária → Vendas (1:N / N:N)</h2>
          <p class="text-xs text-slate-400 font-medium">Distribua o valor desta entrada entre uma ou mais viagens (parcial ou integral)</p>
        </div>
        <button id="btn-fechar-conciliar-nn" type="button" class="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer">✕</button>
      </div>

      <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div class="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
          <div class="md:col-span-2 min-w-0">
            <span class="text-[10px] font-black uppercase text-slate-400">${tx.banco_origem || 'Conta Bancária'} • ${new Date(tx.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
            <h3 class="text-xs font-black text-slate-800 dark:text-slate-100 truncate">${tx.descricao}</h3>
            ${tx.pagador_nome ? `<p class="text-[11px] text-slate-500 font-semibold">Pagador: ${tx.pagador_nome}</p>` : ''}
          </div>
          <div>
            <span class="text-[10px] font-black uppercase text-slate-400">Valor da Entrada</span>
            <div class="text-sm font-black text-slate-800 dark:text-slate-100">${this.fmtBRL(tx.valor)}</div>
            <span class="text-[10px] text-slate-400">Já alocado: ${this.fmtBRL(jaAlocado)}</span>
          </div>
          <div class="text-right">
            <span class="text-[10px] font-black uppercase text-emerald-600">Saldo Livre</span>
            <div id="nn-saldo-livre-topo" class="text-base font-black text-emerald-600 dark:text-emerald-400">${this.fmtBRL(saldoLivre)}</div>
            <span id="nn-restante-alocar" class="text-[10px] font-bold text-slate-500">Restante após rateio: ${this.fmtBRL(saldoLivre)}</span>
          </div>
        </div>

        <div>
          <input type="text" id="input-busca-vendas-nn" placeholder="Buscar venda por VIA-XXXX, cliente, destino ou localizador..." class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100" />
        </div>

        <div class="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div class="max-h-52 overflow-y-auto custom-scrollbar">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="bg-slate-50 dark:bg-slate-950 sticky top-0 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th class="p-3 w-10 text-center">Sel.</th>
                  <th class="p-3">Venda / Cliente</th>
                  <th class="p-3">Medidor 1 (Cliente)</th>
                  <th class="p-3">Medidor 2 (Comissão)</th>
                  <th class="p-3 text-right">Sugestão</th>
                </tr>
              </thead>
              <tbody id="tbody-vendas-nn" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
            </table>
          </div>
        </div>

        <div id="container-rateio-vendas-nn" class="space-y-2.5"></div>
      </div>

      <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <button id="btn-cancelar-conciliar-nn" type="button" class="h-[42px] px-5 text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer">Cancelar</button>
        <button id="btn-confirmar-conciliar-nn" type="button" disabled class="h-[42px] px-6 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-md shadow-emerald-600/20 transition cursor-pointer">
          Concluir Conciliação
        </button>
      </div>
    `;

    document.getElementById('btn-fechar-conciliar-nn')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-conciliar-nn')?.addEventListener('click', () => this.fechar());

    const renderTabelaVendas = (termo: string = '') => {
      const tbody = document.getElementById('tbody-vendas-nn');
      if (!tbody) return;
      const q = termo.toLowerCase().trim();
      const ordenadas = [...this.vendasDisponiveis]
        .filter(v => {
          if (!q) return true;
          return (
            v.codigoRef.toLowerCase().includes(q) ||
            v.clienteNome.toLowerCase().includes(q) ||
            v.destino.toLowerCase().includes(q) ||
            v.localizadores.some(l => l.toLowerCase().includes(q))
          );
        })
        .sort((a, b) => (sugestoesMap.get(b.viagemId)?.score || 0) - (sugestoesMap.get(a.viagemId)?.score || 0));

      tbody.innerHTML = ordenadas.slice(0, 60).map(v => {
        const checked = this.alocacoesVendas.has(v.viagemId);
        const sug = sugestoesMap.get(v.viagemId);
        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer" data-viagem-id="${v.viagemId}">
            <td class="p-3 text-center"><input type="checkbox" class="chk-venda-nn w-4 h-4 accent-emerald-600" ${checked ? 'checked' : ''} /></td>
            <td class="p-3">
              <div class="font-black text-slate-800 dark:text-slate-100">${v.codigoRef} • ${v.clienteNome}</div>
              <div class="text-[10px] text-slate-400">${v.destino}${v.localizadores.length ? ` • LOCs: ${v.localizadores.join(', ')}` : ''}</div>
            </td>
            <td class="p-3 text-[11px]">
              <span class="font-bold">${this.fmtBRL(v.medidorCliente.valorLiquidado)}</span> / ${this.fmtBRL(v.medidorCliente.valorEsperado)}
              <div class="text-[10px] text-slate-400">Falta: ${this.fmtBRL(v.medidorCliente.saldoPendente)}</div>
            </td>
            <td class="p-3 text-[11px]">
              <span class="font-bold">${this.fmtBRL(v.medidorComissao.valorLiquidado)}</span> / ${this.fmtBRL(v.medidorComissao.valorEsperado)}
              <div class="text-[10px] text-slate-400">Falta: ${this.fmtBRL(v.medidorComissao.saldoPendente)}</div>
            </td>
            <td class="p-3 text-right">
              ${sug ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">${sug.score}% • ${sug.motivo}</span>` : '<span class="text-[10px] text-slate-400">-</span>'}
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('tr[data-viagem-id]').forEach(tr => {
        tr.addEventListener('click', (e) => {
          const viagemId = tr.getAttribute('data-viagem-id')!;
          const chk = tr.querySelector('.chk-venda-nn') as HTMLInputElement;
          if ((e.target as HTMLElement).tagName.toLowerCase() !== 'input') {
            chk.checked = !chk.checked;
          }
          if (chk.checked) {
            const venda = this.vendasDisponiveis.find(x => x.viagemId === viagemId);
            if (venda) {
              const sug = sugestoesMap.get(viagemId);
              const natureza: NaturezaAlocacaoVenda =
                sug?.naturezaSugerida ||
                (venda.medidorCliente.saldoPendente > 0.01 ? 'recebimento_cliente' : 'repasse_comissao');
              const restanteAtual = Math.max(0, saldoLivre - Array.from(this.alocacoesVendas.values()).reduce((a, b) => a + b.valorAlocado, 0));
              const alvo = natureza === 'recebimento_cliente' ? venda.medidorCliente.saldoPendente : venda.medidorComissao.saldoPendente;
              const sugeridoVal = Number(Math.min(restanteAtual, alvo > 0 ? alvo : restanteAtual).toFixed(2));
              const taxaOrigem = this.alocacoesVendas.size === 0 ? (Number(tx.valor_taxa_origem) || 0) : 0;

              this.alocacoesVendas.set(viagemId, {
                venda,
                naturezaAlocacao: natureza,
                valorAlocado: sugeridoVal,
                valorTaxaRetencao: taxaOrigem,
                produtoViagemId: '',
                codigoLocalizador: venda.localizadores[0] || '',
                observacoes: ''
              });
            }
          } else {
            this.alocacoesVendas.delete(viagemId);
          }
          renderRateio();
        });
      });
    };

    const renderRateio = () => {
      const container = document.getElementById('container-rateio-vendas-nn');
      const btnConfirmar = document.getElementById('btn-confirmar-conciliar-nn') as HTMLButtonElement;
      const elRestante = document.getElementById('nn-restante-alocar');
      if (!container || !btnConfirmar) return;

      const itens = Array.from(this.alocacoesVendas.values());
      const somaAlocada = itens.reduce((acc, i) => acc + (Number(i.valorAlocado) || 0), 0);
      const restante = Number((saldoLivre - somaAlocada).toFixed(2));
      const valido = itens.length > 0 && itens.every(i => i.valorAlocado > 0 && i.valorTaxaRetencao >= 0) && restante >= -0.01;

      btnConfirmar.disabled = !valido;
      if (elRestante) {
        elRestante.textContent = restante < -0.01
          ? `Excedeu o saldo em ${this.fmtBRL(Math.abs(restante))}`
          : `Restante após rateio: ${this.fmtBRL(Math.max(0, restante))}`;
        elRestante.className = `text-[10px] font-bold ${restante < -0.01 ? 'text-rose-600' : 'text-slate-500'}`;
      }

      if (itens.length === 0) {
        container.innerHTML = `<div class="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">Selecione uma ou mais vendas acima para distribuir os ${this.fmtBRL(saldoLivre)}.</div>`;
        return;
      }

      container.innerHTML = itens.map(item => `
        <div class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5" data-rateio-viagem="${item.venda.viagemId}">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-black text-slate-800 dark:text-slate-100">${item.venda.codigoRef} • ${item.venda.clienteNome}</span>
            <button type="button" class="btn-usar-restante-nn text-[10px] font-black text-emerald-600 hover:underline cursor-pointer" data-viagem-id="${item.venda.viagemId}">Usar saldo restante</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Natureza *</label>
              <select class="inp-natureza-nn w-full h-[38px] px-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-[11px] font-bold" data-viagem-id="${item.venda.viagemId}">
                <option value="recebimento_cliente" ${item.naturezaAlocacao === 'recebimento_cliente' ? 'selected' : ''}>👤 Recebimento Cliente</option>
                <option value="repasse_comissao" ${item.naturezaAlocacao === 'repasse_comissao' ? 'selected' : ''}>🏢 Repasse Comissão</option>
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Valor Alocado (R$) *</label>
              <input type="number" step="0.01" min="0.01" value="${item.valorAlocado}" class="inp-valor-nn w-full h-[38px] px-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-black text-emerald-600" data-viagem-id="${item.venda.viagemId}" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Taxa / Retenção (R$)</label>
              <input type="number" step="0.01" min="0" value="${item.valorTaxaRetencao}" class="inp-taxa-nn w-full h-[38px] px-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-amber-600" data-viagem-id="${item.venda.viagemId}" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-slate-400 mb-1">Produto / LOC (Opcional)</label>
              <select class="inp-prod-nn w-full h-[38px] px-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-[11px] font-semibold" data-viagem-id="${item.venda.viagemId}">
                <option value="">Viagem Inteira</option>
                ${item.venda.produtos.map(p => `<option value="${p.id}" ${item.produtoViagemId === p.id ? 'selected' : ''}>${p.tipo} • ${p.fornecedor}${p.codigo_reserva ? ` (${p.codigo_reserva})` : ''}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
      `).join('');

      const atualizarEstado = () => {
        const atual = Array.from(this.alocacoesVendas.values());
        const soma = atual.reduce((acc, i) => acc + (Number(i.valorAlocado) || 0), 0);
        const rest = Number((saldoLivre - soma).toFixed(2));
        btnConfirmar.disabled = !(atual.length > 0 && atual.every(i => i.valorAlocado > 0 && i.valorTaxaRetencao >= 0) && rest >= -0.01);
        if (elRestante) {
          elRestante.textContent = rest < -0.01
            ? `Excedeu o saldo em ${this.fmtBRL(Math.abs(rest))}`
            : `Restante após rateio: ${this.fmtBRL(Math.max(0, rest))}`;
          elRestante.className = `text-[10px] font-bold ${rest < -0.01 ? 'text-rose-600' : 'text-slate-500'}`;
        }
      };

      container.querySelectorAll('.inp-natureza-nn').forEach(el => {
        el.addEventListener('change', () => {
          const id = el.getAttribute('data-viagem-id')!;
          const r = this.alocacoesVendas.get(id);
          if (r) r.naturezaAlocacao = (el as HTMLSelectElement).value as NaturezaAlocacaoVenda;
        });
      });
      container.querySelectorAll('.inp-valor-nn').forEach(el => {
        el.addEventListener('input', () => {
          const id = el.getAttribute('data-viagem-id')!;
          const r = this.alocacoesVendas.get(id);
          if (r) r.valorAlocado = Number((el as HTMLInputElement).value) || 0;
          atualizarEstado();
        });
      });
      container.querySelectorAll('.inp-taxa-nn').forEach(el => {
        el.addEventListener('input', () => {
          const id = el.getAttribute('data-viagem-id')!;
          const r = this.alocacoesVendas.get(id);
          if (r) r.valorTaxaRetencao = Math.max(0, Number((el as HTMLInputElement).value) || 0);
          atualizarEstado();
        });
      });
      container.querySelectorAll('.inp-prod-nn').forEach(el => {
        el.addEventListener('change', () => {
          const id = el.getAttribute('data-viagem-id')!;
          const r = this.alocacoesVendas.get(id);
          if (r) r.produtoViagemId = (el as HTMLSelectElement).value;
        });
      });
      container.querySelectorAll('.btn-usar-restante-nn').forEach(el => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-viagem-id')!;
          const r = this.alocacoesVendas.get(id);
          if (!r) return;
          const outros = Array.from(this.alocacoesVendas.values()).filter(x => x.venda.viagemId !== id).reduce((a, b) => a + b.valorAlocado, 0);
          r.valorAlocado = Math.max(0, Number((saldoLivre - outros).toFixed(2)));
          renderRateio();
        });
      });
    };

    const inputBusca = document.getElementById('input-busca-vendas-nn') as HTMLInputElement;
    inputBusca?.addEventListener('input', () => renderTabelaVendas(inputBusca.value));

    document.getElementById('btn-confirmar-conciliar-nn')?.addEventListener('click', async () => {
      try {
        const btn = document.getElementById('btn-confirmar-conciliar-nn') as HTMLButtonElement;
        btn.disabled = true;
        btn.textContent = 'Salvando...';

        await ConciliacaoService.vincularEntradaAVendas({
          transacaoId: tx.id,
          alocacoes: Array.from(this.alocacoesVendas.values()).map(i => ({
            viagemId: i.venda.viagemId,
            produtoViagemId: i.produtoViagemId || null,
            codigoLocalizador: i.codigoLocalizador || null,
            naturezaAlocacao: i.naturezaAlocacao,
            valorAlocado: i.valorAlocado,
            valorTaxaRetencao: i.valorTaxaRetencao,
            observacoes: i.observacoes || undefined
          }))
        });

        this.fechar();
        await showCustomAlert('Vínculo N:N gravado com sucesso!', 'Conciliação Concluída');
        if (this.onSucessoCallback) this.onSucessoCallback();
      } catch (err: any) {
        await showCustomAlert(`Não foi possível concluir a conciliação:\n\n${err.message || err}`, 'Erro');
        const btn = document.getElementById('btn-confirmar-conciliar-nn') as HTMLButtonElement;
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Concluir Conciliação';
        }
      }
    });

    renderTabelaVendas();
    renderRateio();
  }

  private static renderPorVenda(): void {
    const root = document.getElementById('modal-conciliar-nn-body');
    const v = this.vendaAlvo;
    if (!root || !v) return;

    root.innerHTML = `
      <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h2 class="text-base font-black text-slate-800 dark:text-slate-100">✈️ Vincular Entradas Bancárias → ${v.codigoRef}</h2>
          <p class="text-xs text-slate-400 font-medium">${v.clienteNome} • ${v.destino}</p>
        </div>
        <button id="btn-fechar-conciliar-nn" type="button" class="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer">✕</button>
      </div>

      <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
            <span class="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">Medidor 1 — Recebimento Cliente (Agência)</span>
            <div class="text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">${this.fmtBRL(v.medidorCliente.valorLiquidado)} / ${this.fmtBRL(v.medidorCliente.valorEsperado)}</div>
            <span class="text-[10px] text-slate-500">Falta cair: <strong>${this.fmtBRL(v.medidorCliente.saldoPendente)}</strong></span>
          </div>
          <div class="p-3.5 rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20">
            <span class="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">Medidor 2 — Comissão / Repasse Operadora</span>
            <div class="text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">${this.fmtBRL(v.medidorComissao.valorLiquidado)} / ${this.fmtBRL(v.medidorComissao.valorEsperado)}</div>
            <span class="text-[10px] text-slate-500">Falta cair: <strong>${this.fmtBRL(v.medidorComissao.saldoPendente)}</strong></span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label class="block text-[10px] font-black uppercase text-slate-400 mb-1">Natureza do Recebimento *</label>
            <select id="select-venda-natureza-nn" class="w-full h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold">
              <option value="recebimento_cliente" ${v.medidorCliente.saldoPendente > 0 ? 'selected' : ''}>👤 Recebimento Cliente (Medidor 1)</option>
              <option value="repasse_comissao" ${v.medidorCliente.saldoPendente <= 0 && v.medidorComissao.saldoPendente > 0 ? 'selected' : ''}>🏢 Repasse Comissão (Medidor 2)</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-black uppercase text-slate-400 mb-1">Produto / Localizador (Opcional)</label>
            <select id="select-venda-produto-nn" class="w-full h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold">
              <option value="">Viagem Inteira</option>
              ${v.produtos.map(p => `<option value="${p.id}">${p.tipo} • ${p.fornecedor}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-black uppercase text-slate-400 mb-1">Filtrar Entradas no Banco</label>
            <input type="text" id="input-busca-entradas-nn" placeholder="Pagador, banco ou valor..." class="w-full h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-medium" />
          </div>
        </div>

        <div class="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div class="max-h-72 overflow-y-auto custom-scrollbar">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="bg-slate-50 dark:bg-slate-950 sticky top-0 text-[9px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th class="p-3 w-10 text-center">Sel.</th>
                  <th class="p-3">Data / Conta</th>
                  <th class="p-3">Descrição / Pagador</th>
                  <th class="p-3 text-right">Saldo Livre</th>
                  <th class="p-3 text-right w-32">Alocar (R$)</th>
                  <th class="p-3 text-right w-28">Taxa (R$)</th>
                </tr>
              </thead>
              <tbody id="tbody-entradas-para-venda-nn" class="divide-y divide-slate-100 dark:divide-slate-800"></tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <button id="btn-cancelar-conciliar-nn" type="button" class="h-[42px] px-5 text-xs font-bold text-slate-500 cursor-pointer">Cancelar</button>
        <button id="btn-confirmar-venda-nn" type="button" disabled class="h-[42px] px-6 bg-gradient-to-r from-emerald-600 to-teal-600 disabled:opacity-50 text-white text-xs font-black rounded-xl cursor-pointer">
          Concluir Conciliação
        </button>
      </div>
    `;

    document.getElementById('btn-fechar-conciliar-nn')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-conciliar-nn')?.addEventListener('click', () => this.fechar());

    const renderTabela = (filtro: string = '') => {
      const tbody = document.getElementById('tbody-entradas-para-venda-nn');
      const btnConfirmar = document.getElementById('btn-confirmar-venda-nn') as HTMLButtonElement;
      if (!tbody) return;
      const q = filtro.toLowerCase().trim();
      const filtradas = this.entradasDisponiveis.filter(e => {
        if (!q) return true;
        return (
          e.descricao.toLowerCase().includes(q) ||
          (e.pagador_nome || '').toLowerCase().includes(q) ||
          (e.banco_origem || '').toLowerCase().includes(q) ||
          String(e.valor).includes(q)
        );
      });

      if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-xs text-slate-400">Nenhuma entrada bancária com saldo disponível.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtradas.map(e => {
        const saldoLivre = e.saldo_disponivel ?? Math.max(0, Math.abs(e.valor) - (Number(e.total_alocado) || 0));
        const item = this.alocacoesEntradas.get(e.id);
        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40" data-tx-id="${e.id}">
            <td class="p-3 text-center"><input type="checkbox" class="chk-ent-nn w-4 h-4 accent-emerald-600 cursor-pointer" data-tx-id="${e.id}" ${item ? 'checked' : ''} /></td>
            <td class="p-3">
              <div class="font-bold">${new Date(e.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')}</div>
              <div class="text-[10px] text-slate-400">${e.banco_origem || 'Conta'}</div>
            </td>
            <td class="p-3">
              <div class="font-bold truncate max-w-[240px]">${e.descricao}</div>
              ${e.pagador_nome ? `<div class="text-[10px] text-slate-400">${e.pagador_nome}</div>` : ''}
            </td>
            <td class="p-3 text-right font-black text-emerald-600">${this.fmtBRL(saldoLivre)}</td>
            <td class="p-3 text-right">
              <input type="number" step="0.01" min="0.01" max="${saldoLivre}" value="${item ? item.valorAlocado : saldoLivre}" ${item ? '' : 'disabled'} class="inp-ent-val-nn w-28 h-[34px] px-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-right text-xs font-black" data-tx-id="${e.id}" />
            </td>
            <td class="p-3 text-right">
              <input type="number" step="0.01" min="0" value="${item ? item.valorTaxaRetencao : (Number(e.valor_taxa_origem) || 0)}" ${item ? '' : 'disabled'} class="inp-ent-taxa-nn w-24 h-[34px] px-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-right text-xs font-bold" data-tx-id="${e.id}" />
            </td>
          </tr>
        `;
      }).join('');

      const atualizarBtn = () => {
        const vals = Array.from(this.alocacoesEntradas.values());
        btnConfirmar.disabled = vals.length === 0 || vals.some(x => !(x.valorAlocado > 0));
      };

      tbody.querySelectorAll('.chk-ent-nn').forEach(chk => {
        chk.addEventListener('change', () => {
          const id = chk.getAttribute('data-tx-id')!;
          const entrada = this.entradasDisponiveis.find(x => x.id === id);
          if (!entrada) return;
          const saldoLivre = entrada.saldo_disponivel ?? Math.max(0, Math.abs(entrada.valor) - (Number(entrada.total_alocado) || 0));
          if ((chk as HTMLInputElement).checked) {
            this.alocacoesEntradas.set(id, {
              entrada,
              valorAlocado: saldoLivre,
              valorTaxaRetencao: Number(entrada.valor_taxa_origem) || 0,
              observacoes: ''
            });
          } else {
            this.alocacoesEntradas.delete(id);
          }
          renderTabela((document.getElementById('input-busca-entradas-nn') as HTMLInputElement)?.value || '');
          atualizarBtn();
        });
      });

      tbody.querySelectorAll('.inp-ent-val-nn').forEach(inp => {
        inp.addEventListener('input', () => {
          const id = inp.getAttribute('data-tx-id')!;
          const item = this.alocacoesEntradas.get(id);
          if (item) item.valorAlocado = Number((inp as HTMLInputElement).value) || 0;
          atualizarBtn();
        });
      });

      tbody.querySelectorAll('.inp-ent-taxa-nn').forEach(inp => {
        inp.addEventListener('input', () => {
          const id = inp.getAttribute('data-tx-id')!;
          const item = this.alocacoesEntradas.get(id);
          if (item) item.valorTaxaRetencao = Math.max(0, Number((inp as HTMLInputElement).value) || 0);
          atualizarBtn();
        });
      });

      atualizarBtn();
    };

    document.getElementById('input-busca-entradas-nn')?.addEventListener('input', (e) => {
      renderTabela((e.target as HTMLInputElement).value);
    });

    document.getElementById('btn-confirmar-venda-nn')?.addEventListener('click', async () => {
      try {
        const naturezaAlocacao = (document.getElementById('select-venda-natureza-nn') as HTMLSelectElement).value as NaturezaAlocacaoVenda;
        const produtoViagemId = (document.getElementById('select-venda-produto-nn') as HTMLSelectElement).value || null;
        await ConciliacaoService.vincularVendaAEntradas({
          viagemId: v.viagemId,
          produtoViagemId,
          codigoLocalizador: v.localizadores[0] || null,
          naturezaAlocacao,
          alocacoes: Array.from(this.alocacoesEntradas.values()).map(i => ({
            transacaoId: i.entrada.id,
            valorAlocado: i.valorAlocado,
            valorTaxaRetencao: i.valorTaxaRetencao
          }))
        });
        this.fechar();
        await showCustomAlert('Entradas vinculadas à venda com sucesso!', 'Conciliação Concluída');
        if (this.onSucessoCallback) this.onSucessoCallback();
      } catch (err: any) {
        await showCustomAlert(`Erro ao conciliar venda:\n\n${err.message || err}`, 'Erro');
      }
    });

    renderTabela();
  }

  public static fechar(): void {
    if (this.overlay) {
      this.overlay.classList.add('opacity-0');
      document.getElementById('modal-conciliar-nn-card')?.classList.add('scale-95');
      setTimeout(() => {
        this.overlay?.remove();
        this.overlay = null;
      }, 250);
    }
  }
}
