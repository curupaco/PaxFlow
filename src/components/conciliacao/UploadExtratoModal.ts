import { parseOFX, TransacaoOFX } from '../../services/ofxParser';
import { parseCSVExtrato } from '../../services/csvExtratoParser';
import { parsePDFExtrato } from '../../services/pdfExtratoParser';
import { parseXLSXExtrato } from '../../services/xlsxExtratoParser';
import { ConciliacaoService } from '../../services/conciliacaoService';
import { FinPlanoContasService } from '../../services/finPlanoContasService';
import { FinContaBancaria } from '../../types';
import { showCustomAlert } from '../../services/dialog';
import { escapeHtml } from '../../utils/textHelper';
import { attachModalDismiss } from '../../utils/modalHelper';

export class UploadExtratoModal {
  private static overlay: HTMLElement | null = null;
  private static modalDismissCleanup: (() => void) | null = null;
  private static transacoesParseadas: TransacaoOFX[] = [];
  private static arquivoSelecionado: File | null = null;
  private static contasBancarias: FinContaBancaria[] = [];
  private static onSucessoCallback: (() => void) | null = null;

  public static async abrir(onSucesso?: () => void): Promise<void> {
    this.onSucessoCallback = onSucesso || null;
    this.transacoesParseadas = [];
    this.arquivoSelecionado = null;

    try {
      this.contasBancarias = await FinPlanoContasService.listarContasBancarias(true);
    } catch {
      this.contasBancarias = [];
    }

    this.overlay = document.createElement('div');
    this.overlay.id = 'modal-upload-extrato-overlay';
    this.overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all duration-300 opacity-0';

    this.overlay.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-[650px] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 transform scale-95 transition-all duration-300 flex flex-col max-h-[90vh] overflow-hidden" id="modal-upload-extrato-card">
        
        <div class="h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600"></div>

        <div class="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xl border border-emerald-100 dark:border-emerald-900/40">
              📁
            </div>
            <div>
              <h2 class="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight">Importar Extrato Bancário</h2>
              <p class="text-xs text-slate-400 font-medium">Santander (.xlsx), XP (.csv), Getnet (.csv), OFX ou PDF</p>
            </div>
          </div>
          <button id="btn-fechar-upload-extrato" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1">✕</button>
        </div>

        <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Conta Bancária / Carteira *</label>
              <select id="select-banco-origem" class="w-full h-[42px] px-3.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 font-bold text-xs">
                ${this.contasBancarias.length > 0
                  ? this.contasBancarias.map(c => `<option value="${c.id}" data-nome="${escapeHtml(c.nome_banco)}">${escapeHtml(c.nome_banco)} (${escapeHtml(c.tipo)})</option>`).join('')
                  : `<option value="">Cadastre uma conta em Financeiro → Plano de Contas</option>`
                }
              </select>
              ${this.contasBancarias.length === 0 ? `<p class="text-[10px] text-rose-600 mt-1 font-bold">Obrigatório: cadastre uma conta real em Financeiro &rarr; Plano de Contas antes de importar.</p>` : ''}
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">Formatos Suportados</label>
              <div class="h-[42px] px-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 rounded-xl text-xs font-semibold text-slate-500 flex items-center gap-1.5 flex-wrap">
                <span class="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black rounded">.XLSX</span>
                <span class="px-1.5 py-0.5 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 text-[10px] font-black rounded">.CSV</span>
                <span class="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[10px] font-black rounded">.OFX</span>
                <span class="px-1.5 py-0.5 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 text-[10px] font-black rounded">.PDF</span>
              </div>
            </div>
          </div>

          <!-- Dropzone -->
          <div id="dropzone-extrato" class="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50/50 dark:bg-slate-800/30">
            <input type="file" id="input-file-extrato" accept=".xlsx,.ofx,.csv,.txt,.pdf" class="hidden" />
            <div class="flex flex-col items-center">
              <span class="text-3xl mb-2">📥</span>
              <p class="text-xs font-bold text-slate-700 dark:text-slate-200">Arraste e solte o arquivo do extrato aqui</p>
              <p class="text-[11px] text-slate-400 mt-1">Santander (.xlsx), XP (.csv), Getnet (.csv), OFX ou PDF</p>
            </div>
          </div>

          <!-- Preview da Importação -->
          <div id="container-preview-extrato" class="hidden space-y-3">
            <div class="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-xl flex items-center justify-between">
              <div>
                <span class="block text-xs font-black text-slate-800 dark:text-slate-100" id="preview-nome-arquivo">extrato.csv</span>
                <span class="block text-[10px] text-slate-400 font-semibold" id="preview-resumo-linhas">0 transações identificadas</span>
              </div>
              <div class="flex items-center gap-4 text-right">
                <div>
                  <span class="block text-[9px] text-slate-400 uppercase font-black">Entradas (+)</span>
                  <span class="block text-xs font-black text-emerald-600 dark:text-emerald-400" id="preview-total-creditos">R$ 0,00</span>
                </div>
                <div>
                  <span class="block text-[9px] text-slate-400 uppercase font-black">Saídas (-)</span>
                  <span class="block text-xs font-black text-rose-600 dark:text-rose-400" id="preview-total-debitos">R$ 0,00</span>
                </div>
              </div>
            </div>


            <div class="max-h-48 overflow-y-auto custom-scrollbar border border-slate-200 dark:border-slate-800 rounded-xl">
              <table class="w-full text-left text-[11px] border-collapse">
                <thead class="bg-slate-50 dark:bg-slate-800/80 text-[9px] text-slate-400 font-black uppercase sticky top-0">
                  <tr>
                    <th class="p-2.5">Data</th>
                    <th class="p-2.5">Descrição</th>
                    <th class="p-2.5 text-center">Tipo</th>
                    <th class="p-2.5 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody id="tbody-preview-linhas" class="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button id="btn-cancelar-upload-extrato" class="px-4 py-2 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 font-bold text-xs rounded-xl border border-slate-200 dark:border-slate-700 transition">
            Cancelar
          </button>
          <button id="btn-confirmar-upload-extrato" disabled class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-lg shadow-emerald-600/20 flex items-center gap-1.5">
            <span>⚡ Confirmar e Importar</span>
          </button>
        </div>
      </div>
    `;

    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    document.getElementById('modal-upload-extrato-overlay')?.remove();
    document.body.appendChild(this.overlay);

    setTimeout(() => {
      this.overlay?.classList.add('opacity-100');
      document.getElementById('modal-upload-extrato-card')?.classList.remove('scale-95');
      document.getElementById('modal-upload-extrato-card')?.classList.add('scale-100');
    }, 10);

    this.setupListeners();
    if (this.overlay) {
      this.modalDismissCleanup = attachModalDismiss({
        overlay: this.overlay,
        onClose: () => this.fechar(),
        hasUnsavedChanges: () => Boolean(this.transacoesParseadas?.length > 0 || this.arquivoSelecionado)
      });
    }
  }

  private static fechar(): void {
    this.modalDismissCleanup?.();
    this.modalDismissCleanup = null;
    this.transacoesParseadas = [];
    this.arquivoSelecionado = null;
    const el = this.overlay;
    this.overlay = null;
    if (el) {
      const card = el.querySelector('#modal-upload-extrato-card');
      if (card) {
        card.classList.remove('scale-100');
        card.classList.add('scale-95');
      }
      el.classList.remove('opacity-100');
      el.classList.add('opacity-0');
      setTimeout(() => el.remove(), 300);
    }
  }

  private static setupListeners(): void {
    document.getElementById('btn-fechar-upload-extrato')?.addEventListener('click', () => this.fechar());
    document.getElementById('btn-cancelar-upload-extrato')?.addEventListener('click', () => this.fechar());

    const dropzone = document.getElementById('dropzone-extrato');
    const fileInput = document.getElementById('input-file-extrato') as HTMLInputElement;

    dropzone?.addEventListener('click', () => fileInput?.click());

    dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('border-emerald-500', 'bg-emerald-50/20');
    });

    dropzone?.addEventListener('dragleave', () => {
      dropzone.classList.remove('border-emerald-500', 'bg-emerald-50/20');
    });

    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-emerald-500', 'bg-emerald-50/20');
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        this.processarArquivo(e.dataTransfer.files[0]);
      }
    });

    fileInput?.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length > 0) {
        this.processarArquivo(fileInput.files[0]);
      }
    });

    document.getElementById('btn-confirmar-upload-extrato')?.addEventListener('click', async () => {
      await this.salvarLote();
    });
  }

  private static async processarArquivo(file: File): Promise<void> {
    this.arquivoSelecionado = file;
    const nome = file.name.toLowerCase();

    try {
      if (nome.endsWith('.xlsx')) {
        const res = await parseXLSXExtrato(file);
        this.transacoesParseadas = res.transacoes;
      } else if (nome.endsWith('.pdf')) {
        const res = await parsePDFExtrato(file);
        this.transacoesParseadas = res.transacoes;
      } else if (nome.endsWith('.ofx')) {
        const texto = await file.text();
        const res = parseOFX(texto);
        this.transacoesParseadas = res.transacoes;
      } else {
        const texto = await file.text();
        const res = parseCSVExtrato(texto);
        this.transacoesParseadas = res.transacoes;
      }

      this.renderizarPreview(file.name);
    } catch (err: any) {
      console.error('[UploadExtratoModal] Erro ao processar arquivo:', err);
      showCustomAlert(`Não foi possível processar o arquivo:\n\n${err.message || 'Formato incompatível'}`, 'Erro no Arquivo');
    }
  }

  private static renderizarPreview(nomeArquivo: string): void {
    const container = document.getElementById('container-preview-extrato');
    const submitBtn = document.getElementById('btn-confirmar-upload-extrato') as HTMLButtonElement;
    const tbody = document.getElementById('tbody-preview-linhas');

    if (!container || !tbody || !submitBtn) return;

    if (this.transacoesParseadas.length === 0) {
      showCustomAlert('Não foi possível identificar nenhuma transação válida no arquivo. Verifique o formato.', 'Arquivo Vazio');
      return;
    }

    container.classList.remove('hidden');
    submitBtn.disabled = false;

    const creditos = this.transacoesParseadas.filter(t => t.tipo === 'CREDITO');
    const debitos = this.transacoesParseadas.filter(t => t.tipo === 'DEBITO');

    const totalCreditos = creditos.reduce((acc, t) => acc + t.valor, 0);
    const totalDebitos = debitos.reduce((acc, t) => acc + t.valor, 0);

    const nomeEl = document.getElementById('preview-nome-arquivo');
    const resumoEl = document.getElementById('preview-resumo-linhas');
    const creditosEl = document.getElementById('preview-total-creditos');
    const debitosEl = document.getElementById('preview-total-debitos');

    if (nomeEl) nomeEl.textContent = nomeArquivo;
    if (resumoEl) resumoEl.textContent = `${this.transacoesParseadas.length} transações (${creditos.length} entradas, ${debitos.length} saídas)`;
    if (creditosEl) creditosEl.textContent = `R$ ${totalCreditos.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (debitosEl) debitosEl.textContent = `R$ ${totalDebitos.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    tbody.innerHTML = this.transacoesParseadas.slice(0, 50).map(t => {
      const dataFmt = t.data.split('-').reverse().join('/');
      const isCredito = t.tipo === 'CREDITO';
      return `
        <tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
          <td class="p-2.5 font-bold whitespace-nowrap">${dataFmt}</td>
          <td class="p-2.5 font-medium truncate max-w-[200px]" title="${escapeHtml(t.descricao)}">${escapeHtml(t.descricao)}</td>
          <td class="p-2.5 text-center">
            <span class="px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${isCredito ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'}">
              ${t.tipo}
            </span>
          </td>
          <td class="p-2.5 text-right font-black whitespace-nowrap ${isCredito ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">
            ${isCredito ? '' : '-'}&nbsp;R$ ${t.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </td>
        </tr>
      `;
    }).join('');

  }

  private static async salvarLote(): Promise<void> {
    const submitBtn = document.getElementById('btn-confirmar-upload-extrato') as HTMLButtonElement;
    const bancoSelect = document.getElementById('select-banco-origem') as HTMLSelectElement;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block mr-1"></span> Gravando...`;
    }

    try {
      const selectedOpt = bancoSelect?.selectedOptions?.[0];
      const contaBancariaId = bancoSelect?.value || '';
      if (!contaBancariaId) {
        throw new Error('Selecione uma conta bancária real cadastrada em Financeiro → Plano de Contas antes de importar.');
      }
      const bancoNome = selectedOpt?.getAttribute('data-nome') || selectedOpt?.textContent || 'Banco Principal';
      const nomeArquivo = this.arquivoSelecionado?.name || 'extrato_bancario.xlsx';

      const res = await ConciliacaoService.importarLoteExtrato(
        nomeArquivo,
        bancoNome,
        this.transacoesParseadas,
        this.arquivoSelecionado || undefined,
        { contaBancariaId, contaNome: bancoNome }
      );

      if (!res.sucesso) {
        throw new Error(res.erro || 'Falha ao salvar lote');
      }

      this.fechar();
      const dupMsg = res.totalDuplicadasIgnoradas && res.totalDuplicadasIgnoradas > 0
        ? `\n\n🛡️ Antiduplicidade: ${res.totalDuplicadasIgnoradas} lançamento(s) já existente(s) foram ignorados automaticamente.`
        : '';
      await showCustomAlert(
        `${res.totalInserido} novo(s) lançamento(s) importado(s) em ${bancoNome}.${dupMsg}`,
        'Importação Concluída'
      );
      if (this.onSucessoCallback) {
        this.onSucessoCallback();
      }
    } catch (err: any) {
      console.error('Erro no salvamento:', err);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '⚡ Confirmar e Importar';
      }
      await showCustomAlert(`Não foi possível concluir a importação:\n\n${err.message}`, 'Erro de Importação');
    }
  }
}
