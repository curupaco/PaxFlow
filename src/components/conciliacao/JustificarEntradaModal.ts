import { ExtratoTransacao, ConciliacaoService } from '../../services/conciliacaoService';
import { FinCategoriaEntradaConciliacao } from '../../types';
import { showCustomAlert } from '../../services/dialog';
import { escapeHtml } from '../../utils/textHelper';
import { attachModalDismiss } from '../../utils/modalHelper';

export class JustificarEntradaModal {
  private static overlay: HTMLElement | null = null;
  private static modalDismissCleanup: (() => void) | null = null;
  private static transacao: ExtratoTransacao | null = null;
  private static categorias: FinCategoriaEntradaConciliacao[] = [];
  private static onSucessoCallback: (() => void) | null = null;

  public static async abrir(transacao: ExtratoTransacao, onSucesso?: () => void): Promise<void> {
    this.transacao = transacao;
    this.onSucessoCallback = onSucesso || null;

    try {
      this.categorias = await ConciliacaoService.listarCategoriasEntrada(true);
    } catch {
      this.categorias = [];
    }

    const ehRepasseGetnet = Boolean(transacao.alerta_repasse_getnet);

    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-justificar-entrada-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[540px] max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col overflow-hidden" id="modal-justificar-entrada-card">
        <div class="h-1.5 bg-gradient-to-r from-amber-500 to-orange-600 shrink-0"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold flex items-center justify-center text-xl border border-amber-100 dark:border-amber-900/40">
              🏷️
            </div>
            <div>
              <h2 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight">Classificar / Justificar Lançamento</h2>
              <p class="text-xs text-slate-400 font-medium">Categorize entradas sem venda ou pendentes de liberação</p>
            </div>
          </div>
          <button id="btn-fechar-justificar" type="button" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1 cursor-pointer">✕</button>
        </div>

        <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          <div class="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-xs font-black text-slate-800 dark:text-slate-100 truncate">${escapeHtml(transacao.descricao)}</h3>
              <p class="text-[11px] text-slate-500 font-medium">${new Date(transacao.data_transacao + 'T12:00:00').toLocaleDateString('pt-BR')} ${transacao.banco_origem ? `• ${escapeHtml(transacao.banco_origem)}` : ''}</p>
            </div>
            <div class="text-right shrink-0">
              <span class="text-sm font-black text-emerald-600 dark:text-emerald-400">
                ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(transacao.valor)}
              </span>
            </div>
          </div>

          ${ehRepasseGetnet ? `
            <div class="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl text-[11px] text-indigo-800 dark:text-indigo-200 font-semibold">
              💡 Detectamos referência à <strong>Getnet</strong> neste depósito. Se você já concilia as vendas individuais na carteira Getnet, classifique como <strong>Repasse / Transferência Getnet</strong> para evitar duplicidade.
            </div>
          ` : ''}

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Categoria da Movimentação *</label>
            <select id="select-tipo-justificativa" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 font-bold text-xs">
              ${this.categorias.length > 0
                ? this.categorias.map(cat => {
                    const selected = ehRepasseGetnet && cat.nome.toLowerCase().includes('getnet') ? 'selected' : '';
                    return `<option value="${cat.id}" data-nome="${escapeHtml(cat.nome)}" ${selected}>${cat.aguardando_venda ? '🕒 ' : '🏷️ '}${escapeHtml(cat.nome)}</option>`;
                  }).join('')
                : `
                  <option value="" data-nome="Venda recebida ainda não liberada no PaxFlow">🕒 Venda recebida ainda não liberada no PaxFlow</option>
                  <option value="" data-nome="Repasse / Transferência Getnet" ${ehRepasseGetnet ? 'selected' : ''}>🏷️ Repasse / Transferência Getnet</option>
                  <option value="" data-nome="Reembolso / Estorno de Fornecedor ou Cia Aérea">🏷️ Reembolso / Estorno de Fornecedor ou Cia Aérea</option>
                  <option value="" data-nome="Compra Coletiva de Vouchers">🏷️ Compra Coletiva de Vouchers</option>
                  <option value="" data-nome="Transferência Entre Contas da Agência">🏷️ Transferência Entre Contas da Agência</option>
                `
              }
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Observação / Detalhamento *</label>
            <textarea id="textarea-obs-justificativa" rows="3" placeholder="Ex: Cliente pagou sinal mas a venda será lançada após emissão na operadora..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-100 text-xs font-medium">${ehRepasseGetnet ? 'Repasse consolidado Getnet (vendas conciliadas na carteira Getnet).' : ''}</textarea>
          </div>
        </div>

        <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <button id="btn-cancelar-justificar" type="button" class="h-[42px] px-5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer">Cancelar</button>
          <button id="btn-salvar-justificativa" type="button" class="h-[42px] px-6 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-xs font-black rounded-xl shadow-md shadow-amber-500/20 transition active:scale-95 cursor-pointer">
            Salvar Classificação
          </button>
        </div>
      </div>
    `;

    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    document.getElementById('modal-justificar-entrada-overlay')?.remove();
    document.body.appendChild(this.overlay);

    requestAnimationFrame(() => {
      this.overlay?.classList.remove('opacity-0');
      document.getElementById('modal-justificar-entrada-card')?.classList.remove('scale-95');
    });

    this.setupEvents();
    if (this.overlay) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: this.overlay,
        onClose: () => this.fechar(),
        hasUnsavedChanges: () => {
          const obs = (document.getElementById('input-justificar-obs') as HTMLTextAreaElement | null)?.value?.trim();
          const cat = (document.getElementById('select-justificar-cat') as HTMLSelectElement | null)?.value;
          return Boolean(obs || cat);
        }
      });
    }
  }

  private static setupEvents(): void {
    document.getElementById('btn-fechar-justificar')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-justificar')?.addEventListener('click', () => this.fechar());

    document.getElementById('btn-salvar-justificativa')?.addEventListener('click', async () => {
      if (!this.transacao) return;

      const select = document.getElementById('select-tipo-justificativa') as HTMLSelectElement;
      const categoriaId = select.value || null;
      const categoriaNome = select.selectedOptions?.[0]?.getAttribute('data-nome') || select.selectedOptions?.[0]?.textContent || 'Justificado';
      const obs = (document.getElementById('textarea-obs-justificativa') as HTMLTextAreaElement).value.trim();

      if (!obs) {
        showCustomAlert('Por favor, descreva uma breve observação justificando o lançamento.', 'warning');
        return;
      }

      try {
        const btn = document.getElementById('btn-salvar-justificativa') as HTMLButtonElement;
        btn.disabled = true;
        btn.textContent = 'Salvando...';

        await ConciliacaoService.justificarEntradaComCategoria({
          transacaoId: this.transacao.id,
          categoriaId,
          categoriaNome,
          observacao: obs
        });
        showCustomAlert('Lançamento classificado com sucesso!', 'success');
        this.fechar();
        if (this.onSucessoCallback) {
          this.onSucessoCallback();
        }
      } catch (e: any) {
        showCustomAlert(`Falha ao justificar: ${e.message || 'Erro inesperado'}`, 'error');
        const btn = document.getElementById('btn-salvar-justificativa') as HTMLButtonElement;
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Salvar Classificação';
        }
      }
    });
  }

  public static fechar(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    const el = this.overlay;
    this.overlay = null;
    if (el) {
      el.classList.add('opacity-0');
      el.querySelector('#modal-justificar-entrada-card')?.classList.add('scale-95');
      setTimeout(() => {
        el.remove();
      }, 250);
    }
  }
}
