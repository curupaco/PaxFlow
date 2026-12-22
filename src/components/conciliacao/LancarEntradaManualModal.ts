import { ConciliacaoService, ExtratoTransacao } from '../../services/conciliacaoService';
import { FinPlanoContasService } from '../../services/finPlanoContasService';
import { FinContaBancaria, OrigemTipoEntradaBancaria } from '../../types';
import { showCustomAlert } from '../../services/dialog';
import { escapeHtml } from '../../utils/textHelper';
import { attachModalDismiss } from '../../utils/modalHelper';

export class LancarEntradaManualModal {
  private static overlay: HTMLElement | null = null;
  private static modalDismissCleanup: (() => void) | null = null;
  private static contas: FinContaBancaria[] = [];
  private static salvando: boolean = false;
  private static onSucessoCallback: ((entradaCriada?: ExtratoTransacao, abrirVinculo?: boolean) => void) | null = null;

  public static async abrir(onSucesso?: (entradaCriada?: ExtratoTransacao, abrirVinculo?: boolean) => void): Promise<void> {
    this.salvando = false;
    this.onSucessoCallback = onSucesso || null;
    try {
      this.contas = await FinPlanoContasService.listarContasBancarias(true);
    } catch {
      this.contas = [];
    }

    const hoje = new Date().toISOString().split('T')[0];

    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-lancar-entrada-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[580px] max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col overflow-hidden" id="modal-lancar-entrada-card">
        <div class="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 shrink-0"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xl border border-emerald-100 dark:border-emerald-900/40">
              ➕
            </div>
            <div>
              <h2 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight">Lançar Entrada Bancária Manual</h2>
              <p class="text-xs text-slate-400 font-medium">Registre um valor que entrou no banco para conciliar com vendas</p>
            </div>
          </div>
          <button id="btn-fechar-lancar-entrada" type="button" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1 cursor-pointer">✕</button>
        </div>

        <form id="form-lancar-entrada-manual" class="flex flex-col flex-1 min-h-0">
          <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Data da Entrada *</label>
                <input type="date" id="input-manual-data" required value="${hoje}" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Valor Líquido Recebido (R$) *</label>
                <input type="number" step="0.01" min="0.01" id="input-manual-valor" required placeholder="0.00" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-black text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Conta Bancária / Carteira *</label>
                <select id="select-manual-conta" required class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100">
                  ${this.contas.length > 0
                    ? this.contas.map(c => `<option value="${c.id}" data-nome="${escapeHtml(c.nome_banco)}">${escapeHtml(c.nome_banco)} (${escapeHtml(c.tipo)})</option>`).join('')
                    : `<option value="">Cadastre uma conta em Plano de Contas</option>`
                  }
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Tipo de Origem *</label>
                <select id="select-manual-origem-tipo" required class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100">
                  <option value="cliente_direto">👤 Cliente (PIX / TED / Depósito)</option>
                  <option value="maquininha_cartao">💳 Maquininha / Cartão (Getnet, etc.)</option>
                  <option value="operadora_comissao">🏢 Operadora / Repasse Comissão</option>
                  <option value="transferencia_interna">🔄 Transferência Interna</option>
                  <option value="outros">🏷️ Outros</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Pagador / Origem *</label>
              <input type="text" id="input-manual-pagador" required placeholder="Ex: João Silva, Orinter, Getnet..." class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Descrição / Histórico</label>
                <input type="text" id="input-manual-descricao" placeholder="Ex: PIX sinal viagem Orlando" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1.5">Documento / NSU (Opcional)</label>
                <input type="text" id="input-manual-documento" placeholder="Ex: E2E12345 ou NSU" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100" />
              </div>
            </div>
          </div>

          <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 shrink-0">
            <button id="btn-cancelar-lancar-entrada" type="button" class="h-[42px] px-4 text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer">Cancelar</button>
            <button id="btn-salvar-entrada-manual" type="submit" class="h-[42px] px-5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-black rounded-xl transition cursor-pointer">
              💾 Salvar Entrada
            </button>
            <button id="btn-salvar-vincular-manual" type="button" class="h-[42px] px-5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-md shadow-emerald-600/20 transition active:scale-95 cursor-pointer">
              🔗 Salvar e Vincular Vendas
            </button>
          </div>
        </form>
      </div>
    `;

    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    document.getElementById('modal-lancar-entrada-overlay')?.remove();
    document.body.appendChild(this.overlay);
    requestAnimationFrame(() => {
      this.overlay?.classList.remove('opacity-0');
      document.getElementById('modal-lancar-entrada-card')?.classList.remove('scale-95');
    });

    this.setupEvents();
    if (this.overlay) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: this.overlay,
        onClose: () => {
          if (this.salvando) return;
          this.fechar();
        },
        hasUnsavedChanges: () => {
          if (this.salvando) return false;
          const val = Number((document.getElementById('input-manual-valor') as HTMLInputElement | null)?.value || 0);
          const pag = (document.getElementById('input-manual-pagador') as HTMLInputElement | null)?.value?.trim();
          const desc = (document.getElementById('input-manual-descricao') as HTMLInputElement | null)?.value?.trim();
          const doc = (document.getElementById('input-manual-documento') as HTMLInputElement | null)?.value?.trim();
          return val > 0 || Boolean(pag || desc || doc);
        }
      });
    }
  }

  private static setupEvents(): void {
    document.getElementById('btn-fechar-lancar-entrada')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-lancar-entrada')?.addEventListener('click', () => this.fechar());

    const form = document.getElementById('form-lancar-entrada-manual') as HTMLFormElement;
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.salvar(false);
    });

    document.getElementById('btn-salvar-vincular-manual')?.addEventListener('click', async () => {
      await this.salvar(true);
    });
  }

  private static async salvar(abrirVinculo: boolean): Promise<void> {
    if (this.salvando) return;

    const dataTransacao = (document.getElementById('input-manual-data') as HTMLInputElement).value;
    const valor = Number((document.getElementById('input-manual-valor') as HTMLInputElement).value);
    const selectConta = document.getElementById('select-manual-conta') as HTMLSelectElement;
    const contaBancariaId = selectConta.value;
    const contaNome = selectConta.selectedOptions?.[0]?.getAttribute('data-nome') || 'Conta Bancária';
    const origemTipo = (document.getElementById('select-manual-origem-tipo') as HTMLSelectElement).value as OrigemTipoEntradaBancaria;
    const pagadorNome = (document.getElementById('input-manual-pagador') as HTMLInputElement).value.trim();
    const descricao = (document.getElementById('input-manual-descricao') as HTMLInputElement).value.trim() || pagadorNome;
    const documento = (document.getElementById('input-manual-documento') as HTMLInputElement).value.trim();

    if (!dataTransacao || !(valor > 0) || !contaBancariaId || !pagadorNome) {
      await showCustomAlert('Preencha Data, Valor maior que R$ 0,00, Conta Bancária e Pagador/Origem.', 'Campos Obrigatórios');
      return;
    }

    const btnSalvar = document.getElementById('btn-salvar-entrada-manual') as HTMLButtonElement | null;
    const btnSalvarVincular = document.getElementById('btn-salvar-vincular-manual') as HTMLButtonElement | null;
    this.salvando = true;
    if (btnSalvar) {
      btnSalvar.disabled = true;
      btnSalvar.textContent = 'Salvando...';
    }
    if (btnSalvarVincular) {
      btnSalvarVincular.disabled = true;
      btnSalvarVincular.textContent = 'Salvando...';
    }

    try {
      const criada = await ConciliacaoService.lancarEntradaManual({
        dataTransacao,
        valor,
        contaBancariaId,
        contaNome,
        origemTipo,
        pagadorNome,
        descricao,
        documento
      });

      this.fechar();
      if (this.onSucessoCallback) {
        this.onSucessoCallback(criada, abrirVinculo);
      }
    } catch (err: any) {
      this.salvando = false;
      if (btnSalvar) {
        btnSalvar.disabled = false;
        btnSalvar.textContent = '💾 Salvar Entrada';
      }
      if (btnSalvarVincular) {
        btnSalvarVincular.disabled = false;
        btnSalvarVincular.textContent = '🔗 Salvar e Vincular Vendas';
      }
      await showCustomAlert(`Não foi possível lançar a entrada:\n\n${err.message || err}`, 'Erro ao Lançar');
    }
  }

  public static fechar(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    this.salvando = false;
    const el = this.overlay;
    this.overlay = null;
    if (el) {
      el.classList.add('opacity-0');
      el.querySelector('#modal-lancar-entrada-card')?.classList.add('scale-95');
      setTimeout(() => {
        el.remove();
      }, 250);
    }
  }
}
