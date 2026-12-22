import { ConciliacaoService, ExtratoTransacao } from '../../services/conciliacaoService';
import { showCustomAlert } from '../../services/dialog';
import { attachModalDismiss } from '../../utils/modalHelper';

export class FecharMesModal {
  private static overlay: HTMLElement | null = null;
  private static modalDismissCleanup: (() => void) | null = null;
  private static onSucessoCallback: (() => void) | null = null;
  private static transacoesCache: ExtratoTransacao[] | null = null;

  public static abrir(onSucesso?: () => void, transacoes?: ExtratoTransacao[]): void {
    this.onSucessoCallback = onSucesso || null;
    this.transacoesCache = Array.isArray(transacoes) ? transacoes : null;

    const dataAtual = new Date();
    // Default to previous month or current month (YYYY-MM)
    const ano = dataAtual.getFullYear();
    const mes = String(dataAtual.getMonth() + 1).padStart(2, '0');
    const valorPadraoAnoMes = `${ano}-${mes}`;

    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-fechar-mes-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[500px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col overflow-hidden" id="modal-fechar-mes-card">
        
        <div class="h-1.5 bg-gradient-to-r from-rose-500 via-indigo-500 to-purple-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold flex items-center justify-center text-xl border border-rose-100 dark:border-rose-900/40">
              🔒
            </div>
            <div>
              <h2 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight">Fechar Competência Contábil</h2>
              <p class="text-xs text-slate-400 font-medium">Tranque o mês conciliado para evitar alterações e auditoria</p>
            </div>
          </div>
          <button id="btn-fechar-fechamento" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1">✕</button>
        </div>

        <div class="p-6 space-y-4">
          <div class="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 rounded-2xl flex items-start gap-2.5">
            <span class="text-base">⚠️</span>
            <p class="text-[11px] text-amber-800 dark:text-amber-300 font-medium leading-relaxed">
              O fechamento de competência consolida os saldos conciliados e bloqueia desvinculações indevidas no período.
            </p>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Mês de Competência *</label>
            <input type="month" id="input-ano-mes-fechamento" value="${valorPadraoAnoMes}" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-800 dark:text-slate-100 font-bold text-xs" />
          </div>

          <div id="resumo-competencia-fechamento" class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300">
            Calculando resumo da competência...
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Observações da Auditoria Contábil</label>
            <textarea id="textarea-obs-fechamento" rows="3" placeholder="Ex: Fechamento validado com os extratos Santander, XP e Getnet..." class="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-800 dark:text-slate-100 text-xs font-medium"></textarea>
          </div>
        </div>

        <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <button id="btn-cancelar-fechamento" type="button" class="h-[42px] px-5 text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer">Cancelar</button>
          <button id="btn-confirmar-fechamento" type="button" class="h-[42px] px-6 bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white text-xs font-black rounded-xl shadow-lg shadow-rose-500/20 transition transform active:scale-95 cursor-pointer">
            Trancar Competência
          </button>
        </div>

      </div>
    `;

    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    document.getElementById('modal-fechar-mes-overlay')?.remove();
    document.body.appendChild(this.overlay);

    requestAnimationFrame(() => {
      this.overlay?.classList.remove('opacity-0');
      document.getElementById('modal-fechar-mes-card')?.classList.remove('scale-95');
    });

    this.setupEvents();
    if (this.overlay) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: this.overlay,
        onClose: () => this.fechar(),
        hasUnsavedChanges: () => {
          const obs = (document.getElementById('input-fechar-obs') as HTMLTextAreaElement | null)?.value?.trim();
          return Boolean(obs);
        }
      });
    }
  }

  private static async atualizarResumoCompetencia(anoMes: string): Promise<void> {
    const el = document.getElementById('resumo-competencia-fechamento');
    if (!el || !anoMes) return;

    const fmt = (v: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);

    try {
      let totalConciliado = 0;
      let qtdEntradasPendentes = 0;
      let qtdSaidasPendentes = 0;

      if (this.transacoesCache) {
        const doMes = this.transacoesCache.filter(t => String(t.data_transacao || '').startsWith(anoMes));
        for (const t of doMes) {
          const isDebito = t.tipo === 'DEBITO' || t.tipo === 'DEBIT';
          if (t.status === 'conciliado' || t.status === 'justificado') {
            totalConciliado += Math.abs(Number(t.valor) || 0);
          } else if (t.status === 'parcial') {
            totalConciliado += Number(t.total_alocado) || 0;
          }
          if (t.status === 'pendente' || t.status === 'parcial') {
            if (isDebito) {
              if (t.status === 'pendente') qtdSaidasPendentes += 1;
            } else {
              qtdEntradasPendentes += 1;
            }
          }
        }
      } else {
        const res = await ConciliacaoService.calcularResumoCompetencia(anoMes);
        totalConciliado = res.totalConciliado;
        qtdEntradasPendentes = res.qtdEntradasPendentes;
        qtdSaidasPendentes = res.qtdSaidasPendentes;
      }

      const temPendencias = qtdEntradasPendentes > 0 || qtdSaidasPendentes > 0;
      el.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-slate-500 uppercase text-[10px]">Total Conciliado no Mês</span>
          <strong class="text-sm font-black text-emerald-600 dark:text-emerald-400">${fmt(totalConciliado)}</strong>
        </div>
        ${temPendencias ? `
          <div class="mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-[11px] font-bold text-amber-800 dark:text-amber-300">
            ⚠️ Atenção: há ${qtdEntradasPendentes} entrada(s) e ${qtdSaidasPendentes} saída(s) ainda pendente(s) em ${anoMes.split('-').reverse().join('/')}. Você ainda poderá reabrir o mês depois se precisar ajustar.
          </div>
        ` : `
          <div class="mt-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            ✅ Nenhuma pendência em aberto nesta competência.
          </div>
        `}
      `;
    } catch {
      el.textContent = 'Resumo indisponível no momento. O cálculo será feito ao confirmar o fechamento.';
    }
  }

  private static setupEvents(): void {
    document.getElementById('btn-fechar-fechamento')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-fechamento')?.addEventListener('click', () => this.fechar());

    const inputAnoMes = document.getElementById('input-ano-mes-fechamento') as HTMLInputElement;
    if (inputAnoMes) {
      void this.atualizarResumoCompetencia(inputAnoMes.value);
      inputAnoMes.addEventListener('change', () => {
        void this.atualizarResumoCompetencia(inputAnoMes.value);
      });
    }

    document.getElementById('btn-confirmar-fechamento')?.addEventListener('click', async () => {
      const anoMes = (document.getElementById('input-ano-mes-fechamento') as HTMLInputElement).value;
      const obs = (document.getElementById('textarea-obs-fechamento') as HTMLTextAreaElement).value.trim();

      if (!anoMes) {
        showCustomAlert('Por favor, selecione o mês da competência.', 'warning');
        return;
      }

      try {
        const btn = document.getElementById('btn-confirmar-fechamento') as HTMLButtonElement;
        btn.disabled = true;
        btn.textContent = 'Trancando...';

        await ConciliacaoService.fecharCompetencia(anoMes, obs);
        showCustomAlert(`Competência ${anoMes} fechada com sucesso!`, 'success');
        this.fechar();
        if (this.onSucessoCallback) {
          this.onSucessoCallback();
        }
      } catch (e: any) {
        showCustomAlert(`Falha ao fechar competência: ${e.message || 'Erro inesperado'}`, 'error');
        const btn = document.getElementById('btn-confirmar-fechamento') as HTMLButtonElement;
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Trancar Competência';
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
      el.querySelector('#modal-fechar-mes-card')?.classList.add('scale-95');
      setTimeout(() => {
        el.remove();
      }, 250);
    }
  }
}
