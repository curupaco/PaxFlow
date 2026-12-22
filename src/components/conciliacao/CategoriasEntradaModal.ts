import { ConciliacaoService } from '../../services/conciliacaoService';
import { FinCategoriaEntradaConciliacao } from '../../types';
import { showCustomAlert } from '../../services/dialog';
import { escapeHtml } from '../../utils/textHelper';
import { attachModalDismiss } from '../../utils/modalHelper';

export class CategoriasEntradaModal {
  private static overlay: HTMLElement | null = null;
  private static modalDismissCleanup: (() => void) | null = null;
  private static categorias: FinCategoriaEntradaConciliacao[] = [];
  private static onAlteradoCallback: (() => void) | null = null;

  public static async abrir(onAlterado?: () => void): Promise<void> {
    this.onAlteradoCallback = onAlterado || null;

    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    document.getElementById('modal-categorias-entrada-overlay')?.remove();

    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-categorias-entrada-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[640px] max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col overflow-hidden" id="modal-categorias-entrada-card">
        <div class="h-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 shrink-0"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 class="text-base font-black text-slate-800 dark:text-slate-100">⚙️ Categorias de Entrada Não-Venda</h2>
            <p class="text-xs text-slate-400 font-medium">Gerencie motivos como reembolso, compra coletiva de vouchers ou venda não liberada</p>
          </div>
          <button id="btn-fechar-cat-entrada" type="button" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1 cursor-pointer">✕</button>
        </div>

        <div class="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          <form id="form-nova-categoria-entrada" class="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label class="block text-[10px] font-black uppercase text-slate-400 mb-1">Nome da Categoria *</label>
                <input type="text" id="input-cat-entrada-nome" required placeholder="Ex: Compra Coletiva de Vouchers" class="w-full h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-[10px] font-black uppercase text-slate-400 mb-1">Descrição (Opcional)</label>
                <input type="text" id="input-cat-entrada-desc" placeholder="Quando usar esta categoria" class="w-full h-[42px] px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100" />
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" id="input-cat-aguardando-venda" class="w-4 h-4 accent-indigo-600 rounded" />
                <span>🕒 Marcar como "Aguardando liberação de venda" (exibir na fila Aguardando Venda)</span>
              </label>
              <button type="submit" class="h-[42px] px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition cursor-pointer">
                ➕ Adicionar Categoria
              </button>
            </div>
          </form>

          <div id="lista-categorias-entrada" class="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div class="p-6 text-center text-xs text-slate-400">Carregando categorias...</div>
          </div>
        </div>

        <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0">
          <button id="btn-concluir-cat-entrada" type="button" class="h-[42px] px-5 bg-slate-800 dark:bg-slate-700 text-white text-xs font-black rounded-xl cursor-pointer">
            Fechar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(this.overlay);
    this.modalDismissCleanup = attachModalDismiss({
      overlay: this.overlay,
      onClose: () => this.fechar(),
      hasUnsavedChanges: () => {
        const nome = (document.getElementById('input-nova-cat-nome') as HTMLInputElement | null)?.value?.trim();
        return Boolean(nome);
      }
    });
    requestAnimationFrame(() => {
      this.overlay?.classList.remove('opacity-0');
      document.getElementById('modal-categorias-entrada-card')?.classList.remove('scale-95');
    });

    this.setupEvents();
    await this.carregarLista();
  }

  private static setupEvents(): void {
    document.getElementById('btn-fechar-cat-entrada')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-concluir-cat-entrada')?.addEventListener('click', () => this.fechar());

    const form = document.getElementById('form-nova-categoria-entrada') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = (document.getElementById('input-cat-entrada-nome') as HTMLInputElement).value.trim();
      const descricao = (document.getElementById('input-cat-entrada-desc') as HTMLInputElement).value.trim();
      const aguardando_venda = (document.getElementById('input-cat-aguardando-venda') as HTMLInputElement).checked;
      if (!nome) return;

      try {
        await ConciliacaoService.salvarCategoriaEntrada({ nome, descricao, aguardando_venda, ativo: true });
        (document.getElementById('input-cat-entrada-nome') as HTMLInputElement).value = '';
        (document.getElementById('input-cat-entrada-desc') as HTMLInputElement).value = '';
        (document.getElementById('input-cat-aguardando-venda') as HTMLInputElement).checked = false;
        await this.carregarLista();
        if (this.onAlteradoCallback) this.onAlteradoCallback();
      } catch (err: any) {
        await showCustomAlert(`Erro ao salvar categoria: ${err.message || err}`, 'Erro');
      }
    });
  }

  private static async carregarLista(): Promise<void> {
    const container = document.getElementById('lista-categorias-entrada');
    if (!container) return;

    try {
      this.categorias = await ConciliacaoService.listarCategoriasEntrada(false);
      if (this.categorias.length === 0) {
        container.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Nenhuma categoria cadastrada.</div>`;
        return;
      }

      container.innerHTML = this.categorias.map(cat => `
        <div class="p-3.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-black text-slate-800 dark:text-slate-100">${escapeHtml(cat.nome)}</span>
              ${cat.aguardando_venda ? `<span class="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">🕒 Aguardando Venda</span>` : ''}
              ${!cat.ativo ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-black">Inativa</span>` : ''}
            </div>
            ${cat.descricao ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(cat.descricao)}</p>` : ''}
          </div>
          <button type="button" class="btn-toggle-cat-entrada h-8 px-3 rounded-lg text-[11px] font-bold cursor-pointer ${cat.ativo ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}" data-id="${cat.id}" data-ativo="${cat.ativo}">
            ${cat.ativo ? 'Desativar' : 'Ativar'}
          </button>
        </div>
      `).join('');

      container.querySelectorAll('.btn-toggle-cat-entrada').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const ativoAtual = btn.getAttribute('data-ativo') === 'true';
          const cat = this.categorias.find(c => c.id === id);
          if (!cat) return;
          try {
            await ConciliacaoService.salvarCategoriaEntrada({
              id: cat.id,
              nome: cat.nome,
              descricao: cat.descricao || undefined,
              aguardando_venda: cat.aguardando_venda,
              ativo: !ativoAtual
            });
            await this.carregarLista();
            if (this.onAlteradoCallback) this.onAlteradoCallback();
          } catch (err: any) {
            await showCustomAlert(`Erro ao atualizar categoria: ${err.message || err}`, 'Erro');
          }
        });
      });
    } catch (err: any) {
      container.innerHTML = `<div class="p-6 text-center text-xs text-rose-500 font-bold">Erro ao carregar categorias: ${err.message || err}</div>`;
    }
  }

  public static fechar(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    const el = this.overlay;
    this.overlay = null;
    if (el) {
      el.classList.add('opacity-0');
      el.querySelector('#modal-categorias-entrada-card')?.classList.add('scale-95');
      setTimeout(() => {
        el.remove();
      }, 250);
    }
  }
}
