import { supabase, getSessaoAtual } from './supabase';
import { TransacaoOFX } from './ofxParser';
import {
  ConciliacaoVendaVinculo,
  FinCategoriaEntradaConciliacao,
  FinContaPagar,
  NaturezaAlocacaoVenda,
  OrigemLancamentoBancario,
  OrigemTipoEntradaBancaria,
  ResumoConciliacaoVenda
} from '../types';
import {
  calcularResumoMedidoresViagem,
  calcularStatusEntrada,
  gerarHashesDeduplicacaoLote,
  inferirOrigemEPagador,
  validarAlocacoesEntrada
} from '../utils/conciliacaoVendasHelper';
import { podeMovimentarConciliacao } from '../utils/permissaoFinanceiro';

export interface ExtratoTransacao {
  id: string;
  lote_id?: string;
  conta_bancaria_id?: string | null;
  banco_origem?: string;
  data_transacao: string; // YYYY-MM-DD
  descricao: string;
  documento?: string;
  fitid?: string;
  valor: number;
  valor_taxa_origem?: number;
  tipo: 'CREDITO' | 'DEBITO' | 'CREDIT' | 'DEBIT';
  origem_lancamento?: OrigemLancamentoBancario;
  origem_tipo?: OrigemTipoEntradaBancaria | null;
  pagador_nome?: string | null;
  categoria_entrada_id?: string | null;
  hash_deduplicacao?: string | null;
  status: 'pendente' | 'parcial' | 'conciliado' | 'justificado' | 'ignorado';
  categoria_nao_venda?: string;
  observacao_justificativa?: string;
  data_conciliacao?: string;
  conciliado_por?: string;
  total_alocado?: number;
  saldo_disponivel?: number;
  vinculos_vendas?: ConciliacaoVendaVinculo[];
  alerta_repasse_getnet?: boolean;
}

export interface LocPagamentoPendente {
  id: string;
  viagem_id?: string;
  loc_codigo: string;
  cliente_nome: string;
  data_vencimento: string; // YYYY-MM-DD
  valor: number;
  forma_pagamento: string;
  parcela_numero?: number;
  observacoes?: string;
  conciliado?: boolean;
}

export interface SugestaoMatch {
  transacaoExtratoId: string;
  locPagamentoId?: string;
  contaPagarId?: string;
  tipoMatch?: 'recebimento' | 'conta_pagar';
  favorecidoOuDescricao?: string;
  score: number; // 0 a 100
  motivo: string;
}

export interface ResumoConciliacao {
  totalExtrato: number;
  totalConciliado: number;
  totalPendenteExtrato: number;
  totalPendenteEntradas?: number;
  totalRecebimentosSemBanco: number;
  qtdExtrato: number;
  qtdConciliado: number;
  qtdPendenteExtrato: number;
  qtdPendenteEntradas?: number;
  qtdRecebimentosSemBanco: number;
  taxaConciliacao: number;
}

export interface FechamentoMes {
  id: string;
  ano_mes: string;
  status?: 'fechado' | 'reaberto';
  total_conciliado: number;
  total_diferenca?: number;
  data_fechamento: string;
  fechado_por?: string;
  reaberto_por?: string;
  reaberto_em?: string;
  motivo_reabertura?: string;
  observacoes?: string;
}

// Aliases para compatibilidade de tipos
export type ExtratoItem = ExtratoTransacao;
export type RecebimentoSistema = LocPagamentoPendente;

export class ConciliacaoService {
  private static chunkArray<T>(lista: T[], tamanho: number = 45): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < lista.length; i += tamanho) {
      chunks.push(lista.slice(i, i + tamanho));
    }
    return chunks;
  }

  /**
   * Importa um lote de transações bancárias no banco de dados e arquiva o arquivo no Supabase Storage
   */
  public static async importarLoteExtrato(
    nomeArquivo: string,
    bancoNome: string,
    transacoes: TransacaoOFX[],
    arquivoBlob?: Blob,
    opcoes?: { contaBancariaId?: string; contaNome?: string }
  ): Promise<{ sucesso: boolean; loteId?: string; totalInserido: number; totalDuplicadasIgnoradas?: number; erro?: string }> {
    try {
      const { user, perfil } = await getSessaoAtual();
      if (!podeMovimentarConciliacao(perfil)) {
        return {
          sucesso: false,
          totalInserido: 0,
          erro: 'Permissão negada: apenas usuários autorizados podem importar extratos na Conciliação.'
        };
      }

      const contaBancariaId = opcoes?.contaBancariaId || undefined;
      const nomeBancoFinal = opcoes?.contaNome || bancoNome;

      // Verifica se alguma competência do lote está fechada
      const competenciasLote = Array.from(new Set(transacoes.map(t => String(t.data || '').slice(0, 7)).filter(Boolean)));
      for (const comp of competenciasLote) {
        await this.verificarCompetenciaAberta(comp);
      }

      // Antiduplicidade determinística por conta bancária com fatiamento (evita HTTP 414 em lotes grandes)
      const hashes = gerarHashesDeduplicacaoLote(contaBancariaId || nomeBancoFinal, transacoes);
      const hashesExistentes = new Set<string>();
      if (hashes.length > 0) {
        const txQueryBuilder = supabase.from('extratos_bancarios_transacoes') as any;
        if (txQueryBuilder && typeof txQueryBuilder.select === 'function') {
          for (const chunk of this.chunkArray(hashes, 40)) {
            const { data: existentesData, error: dupErr } = await txQueryBuilder
              .select('hash_deduplicacao')
              .in('hash_deduplicacao', chunk);
            if (dupErr) {
              throw new Error(`Falha ao verificar duplicatas do extrato: ${dupErr.message || dupErr}`);
            }
            if (Array.isArray(existentesData)) {
              for (const r of existentesData) {
                if (r.hash_deduplicacao) hashesExistentes.add(r.hash_deduplicacao);
              }
            }
          }
        }
      }

      const transacoesComHash = transacoes
        .map((t, idx) => ({ t, hash: hashes[idx] }))
        .filter(item => !hashesExistentes.has(item.hash));

      const duplicadasIgnoradas = transacoes.length - transacoesComHash.length;
      if (transacoesComHash.length === 0) {
        return {
          sucesso: true,
          totalInserido: 0,
          totalDuplicadasIgnoradas: duplicadasIgnoradas
        };
      }

      const creditos = transacoesComHash
        .filter(({ t }) => t.tipo === 'CREDITO' || t.tipo === 'CREDIT')
        .reduce((acc, { t }) => acc + t.valor, 0);
      const debitos = transacoesComHash
        .filter(({ t }) => t.tipo === 'DEBITO' || t.tipo === 'DEBIT')
        .reduce((acc, { t }) => acc + t.valor, 0);

      const datas = transacoesComHash.map(({ t }) => t.data).filter(Boolean).sort();
      const dataInicio = datas[0];
      const dataFim = datas[datas.length - 1];

      let storagePath: string | undefined = undefined;

      // 1. Upload seguro do arquivo original para o Storage se fornecido
      if (arquivoBlob) {
        try {
          const timestamp = Date.now();
          const cleanName = nomeArquivo.replace(/[^a-zA-Z0-9._-]/g, '_');
          const path = `${timestamp}_${cleanName}`;
          
          const { error: storageErr } = await supabase.storage
            .from('extratos-bancarios')
            .upload(path, arquivoBlob, {
              upsert: true,
              contentType: 'application/octet-stream'
            });

          if (!storageErr) {
            storagePath = path;
          }
        } catch (errStorage) {
          console.warn('[Storage Aviso] Não foi possível salvar arquivo no bucket extratos-bancarios:', errStorage);
        }
      }

      // 2. Cria registro do lote vinculado à conta bancária oficial
      const lotePayload: any = {
        nome_arquivo: nomeArquivo,
        banco_nome: nomeBancoFinal,
        banco_origem: nomeBancoFinal,
        ...(contaBancariaId ? { conta_bancaria_id: contaBancariaId } : {}),
        arquivo_storage_path: storagePath,
        data_inicio_extrato: dataInicio,
        data_fim_extrato: dataFim,
        total_registros: transacoesComHash.length,
        total_creditos: creditos,
        total_debitos: debitos,
        criado_por: user?.id
      };

      const { data: loteData, error: loteErr } = await supabase
        .from('extratos_bancarios_lotes')
        .insert(lotePayload)
        .select()
        .single();

      if (loteErr) {
        throw new Error(`Falha ao gravar lote de extrato: ${loteErr.message || loteErr}`);
      }

      const loteId = loteData?.id;

      // 3. Insere os itens do extrato com origem inferida, taxa de origem e hash de deduplicação
      const itensPayload = transacoesComHash.map(({ t, hash }) => {
        const inferencia = inferirOrigemEPagador(t.descricao, nomeBancoFinal);
        return {
          lote_id: loteId,
          ...(contaBancariaId ? { conta_bancaria_id: contaBancariaId } : {}),
          banco_nome: nomeBancoFinal,
          banco_origem: nomeBancoFinal,
          data_transacao: t.data,
          descricao: t.descricao,
          documento: t.documento || t.documentoRef || null,
          fitid: t.fitid || null,
          tipo: t.tipo.startsWith('CRED') ? 'CREDITO' : 'DEBITO',
          valor: t.valor,
          valor_taxa_origem: t.valorTaxaOrigem || 0,
          origem_lancamento: 'extrato_importado',
          origem_tipo: (t.origemTipo as OrigemTipoEntradaBancaria) || inferencia.origemTipo,
          pagador_nome: t.pagadorNome || inferencia.pagadorNome || null,
          hash_deduplicacao: hash,
          status: 'pendente'
        };
      });

      const { error: itensErr } = await supabase
        .from('extratos_bancarios_transacoes')
        .insert(itensPayload);

      if (itensErr) {
        throw new Error(`Falha ao gravar transações do extrato: ${itensErr.message || itensErr}`);
      }

      return {
        sucesso: true,
        loteId: loteId || undefined,
        totalInserido: transacoesComHash.length,
        totalDuplicadasIgnoradas: duplicadasIgnoradas
      };

    } catch (err: any) {
      console.error('Erro ao importar lote de extrato:', err);
      return {
        sucesso: false,
        totalInserido: 0,
        erro: err.message || 'Erro inesperado na gravação dos dados'
      };
    }
  }

  /**
   * Lista todas as transações do extrato bancário
   */
  public static async listarTransacoesExtrato(filtros: {
    status?: string;
    banco?: string;
    dataInicio?: string;
    dataFim?: string;
    contaBancariaId?: string;
  } = {}): Promise<ExtratoTransacao[]> {
    try {
      const construirQuery = () => {
        let query = supabase
          .from('extratos_bancarios_transacoes')
          .select('*')
          .order('data_transacao', { ascending: false });

        if (filtros.status && filtros.status !== 'todos') {
          query = query.eq('status', filtros.status);
        }

        if (filtros.banco && filtros.banco !== 'todos') {
          query = query.eq('banco_origem', filtros.banco);
        }

        if (filtros.contaBancariaId) {
          query = query.eq('conta_bancaria_id', filtros.contaBancariaId);
        }

        if (filtros.dataInicio) {
          query = query.gte('data_transacao', filtros.dataInicio);
        }

        if (filtros.dataFim) {
          query = query.lte('data_transacao', filtros.dataFim);
        }

        return query;
      };

      const primeiraQuery = construirQuery() as any;
      let data: any[] = [];
      let error: any = null;

      if (typeof primeiraQuery?.range === 'function') {
        const pageSize = 1000;
        const maxRows = 5000;
        for (let offset = 0; offset < maxRows; offset += pageSize) {
          const qPage = construirQuery() as any;
          const res = await qPage.range(offset, offset + pageSize - 1);
          if (res?.error) {
            error = res.error;
            break;
          }
          const lote = Array.isArray(res?.data) ? res.data : [];
          data = data.concat(lote);
          if (lote.length < pageSize) break;
        }
      } else {
        const res = await primeiraQuery;
        data = Array.isArray(res?.data) ? res.data : [];
        error = res?.error || null;
      }

      if (error) {
        if (error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('does not exist') || error.message?.includes('schema cache')) {
          console.warn('[Conciliação] Tabela ou coluna de transações não encontrada no Supabase. Retornando lista vazia.');
          return [];
        }
        console.error('[Conciliação] Falha ao consultar extratos_bancarios_transacoes:', error);
        return [];
      }

      return (data || []).map((t: any) => {
        const valorNum = Number(t.valor) || 0;
        const bancoOrigem = t.banco_origem || t.banco_nome || t.banco || 'Banco Principal';
        const inferencia = inferirOrigemEPagador(t.descricao || '', bancoOrigem);
        return {
          id: t.id,
          lote_id: t.lote_id,
          conta_bancaria_id: t.conta_bancaria_id || null,
          banco_origem: bancoOrigem,
          data_transacao: t.data_transacao || t.data_movimento || new Date().toISOString().split('T')[0],
          descricao: t.descricao || t.descricao_original || 'Sem descrição',
          documento: t.documento || t.documento_ref,
          fitid: t.fitid,
          valor: valorNum,
          valor_taxa_origem: Number(t.valor_taxa_origem) || 0,
          tipo: t.tipo || t.tipo_movimento || 'CREDITO',
          origem_lancamento: t.origem_lancamento || 'extrato_importado',
          origem_tipo: t.origem_tipo || inferencia.origemTipo,
          pagador_nome: t.pagador_nome || inferencia.pagadorNome || null,
          categoria_entrada_id: t.categoria_entrada_id || null,
          hash_deduplicacao: t.hash_deduplicacao || null,
          status: (t.status || 'pendente').toLowerCase(),
          categoria_nao_venda: t.categoria_nao_venda || t.justificativa_categoria,
          observacao_justificativa: t.observacao_justificativa || t.justificativa_obs,
          data_conciliacao: t.data_conciliacao,
          conciliado_por: t.conciliado_por,
          total_alocado: 0,
          saldo_disponivel: Math.abs(valorNum),
          vinculos_vendas: [],
          alerta_repasse_getnet: inferencia.alertaRepasseGetnet
        };
      });
    } catch (err) {
      console.error('[Conciliação] Erro inesperado em listarTransacoesExtrato:', err);
      return [];
    }
  }

  /**
   * Alias de compatibilidade
   */
  public static async carregarItensExtrato(filtros?: any): Promise<ExtratoTransacao[]> {
    return this.listarTransacoesExtrato(filtros);
  }

  /**
   * Lista recebimentos de clientes/viagens pendentes de conciliação
   */
  public static async listarRecebimentosPendentes(options?: { dataInicio?: string; dataFim?: string }): Promise<LocPagamentoPendente[]> {
    try {
      let query = supabase
        .from('loc_pagamentos')
        .select(`
          id,
          viagem_id,
          codigo_localizador,
          valor,
          conciliado,
          created_at,
          viagens:viagem_id(
            id,
            codigo_ref,
            data_ida,
            cliente:cliente_id(nome)
          )
        `)
        .order('created_at', { ascending: false });

      // Filtra apenas registros pendentes de conciliação
      if (typeof (query as any).or === 'function') {
        query = query.or('conciliado.is.null,conciliado.eq.false');
      }

      // Aplica delimitação temporal
      if (options?.dataInicio) {
        if (typeof (query as any).gte === 'function') query = query.gte('created_at', options.dataInicio);
      } else {
        // Padrão: últimos 90 dias caso nenhuma janela seja informada
        const cutOff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
        if (typeof (query as any).gte === 'function') query = query.gte('created_at', cutOff);
      }

      if (options?.dataFim && typeof (query as any).lte === 'function') {
        query = query.lte('created_at', options.dataFim);
      }

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map((p: any) => this.normalizarLocPagamento(p));
    } catch (err: any) {
      console.error('[Conciliação] Falha ao consultar loc_pagamentos pendentes:', err.message || err);
      return [];
    }
  }

  /**
   * Alias de compatibilidade
   */
  public static async carregarRecebimentosSistema(options?: { dataInicio?: string; dataFim?: string }): Promise<LocPagamentoPendente[]> {
    return this.listarRecebimentosPendentes(options);
  }

  private static normalizarLocPagamento(p: any): LocPagamentoPendente {
    const viagem = p.viagens || p.viagem || {};
    const clienteNome = viagem.cliente?.nome || 'Cliente não identificado';
    const dataVenc = p.data_vencimento || viagem.data_inicio || new Date().toISOString().split('T')[0];

    return {
      id: p.id,
      viagem_id: p.viagem_id,
      loc_codigo: p.codigo_localizador || viagem.codigo_referencia || 'S/LOC',
      cliente_nome: clienteNome,
      data_vencimento: String(dataVenc).split('T')[0],
      valor: Number(p.valor) || 0,
      forma_pagamento: p.forma_pagamento || 'Recebimento',
      parcela_numero: p.parcela_numero,
      observacoes: p.observacoes,
      conciliado: p.conciliado === true
    };
  }

  /**
   * Lista contas a pagar ativas para conciliação bancária de débitos/saídas
   */
  public static async listarContasPagarConciliacao(options?: { dataInicio?: string; dataFim?: string }): Promise<FinContaPagar[]> {
    try {
      let query = supabase
        .from('fin_contas_pagar')
        .select(`
          *,
          categoria:fin_categorias(id, nome),
          conta_bancaria:fin_contas_bancarias(id, nome_banco)
        `)
        .in('status', ['pendente', 'pago', 'atrasado'])
        .order('data_vencimento', { ascending: false });

      if (options?.dataInicio) {
        if (typeof (query as any).gte === 'function') query = query.gte('data_vencimento', options.dataInicio);
      } else {
        const cutOff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        if (typeof (query as any).gte === 'function') query = query.gte('data_vencimento', cutOff);
      }

      if (options?.dataFim && typeof (query as any).lte === 'function') {
        query = query.lte('data_vencimento', options.dataFim);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    } catch (err: any) {
      console.warn('[Conciliação] Erro ao listar contas a pagar para conciliação:', err.message || err);
      return [];
    }
  }

  /**
   * Algoritmo de Smart Matching Otimizado (Indexado por Buckets de Valor O(1))
   */
  public static calcularSmartMatches(
    transacoes: ExtratoTransacao[],
    pendentes: LocPagamentoPendente[],
    contasPagar: FinContaPagar[] = []
  ): SugestaoMatch[] {
    const sugestoes: SugestaoMatch[] = [];
    const pendentesNaoConciliados = pendentes.filter(p => !p.conciliado);

    // Indexação prévia de recebimentos pendentes por bucket de valor arredondado
    const mapaPendentesPorValor = new Map<number, LocPagamentoPendente[]>();
    for (const p of pendentesNaoConciliados) {
      const bucket = Math.round(p.valor);
      const list = mapaPendentesPorValor.get(bucket) || [];
      list.push(p);
      mapaPendentesPorValor.set(bucket, list);
    }

    // Indexação prévia de contas a pagar por bucket de valor arredondado
    const mapaContasPorValor = new Map<number, FinContaPagar[]>();
    for (const c of contasPagar) {
      const valorConta = c.status === 'pago' && c.valor_pago ? c.valor_pago : c.valor_nominal;
      const bucket = Math.round(valorConta);
      const list = mapaContasPorValor.get(bucket) || [];
      list.push(c);
      mapaContasPorValor.set(bucket, list);
    }

    for (const t of transacoes) {
      if (t.status !== 'pendente') continue;

      const isDebito = t.tipo === 'DEBITO' || t.tipo === 'DEBIT';

      if (!isDebito) {
        // --- 1. TRANSAÇÃO DE CRÉDITO: MATCH COM LOCS / RECEBIMENTOS ---
        let melhorMatch: LocPagamentoPendente | null = null;
        let melhorScore = 0;
        let motivos: string[] = [];

        // Coleta candidatos apenas nos buckets com tolerância de até 6%
        const minBucket = Math.floor(t.valor * 0.94);
        const maxBucket = Math.ceil(t.valor * 1.06);
        const candidatos: LocPagamentoPendente[] = [];
        for (let b = minBucket; b <= maxBucket; b++) {
          const bucketList = mapaPendentesPorValor.get(b);
          if (bucketList) {
            candidatos.push(...bucketList);
          }
        }

        for (const p of candidatos) {
          let score = 0;
          const currentMotivos: string[] = [];

          // 1. Proximidade de Valor
          const diffValor = Math.abs(t.valor - p.valor);
          if (diffValor < 0.01) {
            score += 60;
            currentMotivos.push('Valor exato');
          } else if (p.valor > t.valor && (p.valor - t.valor) <= p.valor * 0.05) {
            score += 40;
            currentMotivos.push('Diferença de taxa de gateway');
          }

          // 2. Proximidade de Data
          if (t.data_transacao && p.data_vencimento) {
            const dtT = new Date(t.data_transacao + 'T12:00:00').getTime();
            const dtP = new Date(p.data_vencimento + 'T12:00:00').getTime();
            const diffDias = Math.abs(dtT - dtP) / (1000 * 60 * 60 * 24);

            if (diffDias === 0) {
              score += 30;
              currentMotivos.push('Mesmo dia');
            } else if (diffDias <= 1) {
              score += 25;
              currentMotivos.push('Data ±1 dia');
            } else if (diffDias <= 3) {
              score += 15;
              currentMotivos.push('Data ±3 dias');
            }
          }

          // 3. Proximidade de Texto
          const descUpper = t.descricao.toUpperCase();
          if (p.loc_codigo && p.loc_codigo !== 'S/LOC' && descUpper.includes(p.loc_codigo.toUpperCase())) {
            score += 25;
            currentMotivos.push('LOC coincide');
          }

          if (p.cliente_nome) {
            const primeiroNome = p.cliente_nome.split(' ')[0].toUpperCase();
            if (primeiroNome.length > 3 && descUpper.includes(primeiroNome)) {
              score += 15;
              currentMotivos.push('Nome/LOC coincide');
            }
          }

          if (score > melhorScore && score >= 50) {
            melhorScore = score;
            melhorMatch = p;
            motivos = currentMotivos;
          }
        }

        if (melhorMatch && melhorScore >= 50) {
          sugestoes.push({
            transacaoExtratoId: t.id,
            locPagamentoId: melhorMatch.id,
            tipoMatch: 'recebimento',
            favorecidoOuDescricao: melhorMatch.cliente_nome || melhorMatch.loc_codigo,
            score: Math.min(100, melhorScore),
            motivo: motivos.join(' + ')
          });
        }
      } else {
        // --- 2. TRANSAÇÃO DE DÉBITO: MATCH COM CONTAS A PAGAR ---
        let melhorConta: FinContaPagar | null = null;
        let melhorScore = 0;
        let motivos: string[] = [];
        const valorDebitoAbs = Math.abs(t.valor);

        // Coleta candidatos apenas nos buckets com tolerância de até 4%
        const minBucket = Math.floor(valorDebitoAbs * 0.96);
        const maxBucket = Math.ceil(valorDebitoAbs * 1.04);
        const candidatosConta: FinContaPagar[] = [];
        for (let b = minBucket; b <= maxBucket; b++) {
          const bucketList = mapaContasPorValor.get(b);
          if (bucketList) {
            candidatosConta.push(...bucketList);
          }
        }

        for (const c of candidatosConta) {
          let score = 0;
          const currentMotivos: string[] = [];

          // 1. Proximidade de Valor
          const valorConta = c.status === 'pago' && c.valor_pago ? c.valor_pago : c.valor_nominal;
          const diffValor = Math.abs(valorDebitoAbs - valorConta);

          if (diffValor < 0.01) {
            score += 60;
            currentMotivos.push('Valor exato da conta');
          } else if (diffValor <= valorConta * 0.03) {
            score += 40;
            currentMotivos.push('Diferença de juros/desconto residual');
          }

          // 2. Proximidade de Data
          const dataAlvoConta = c.data_pagamento || c.data_vencimento_operacional || c.data_vencimento;
          if (t.data_transacao && dataAlvoConta) {
            const dtT = new Date(t.data_transacao + 'T12:00:00').getTime();
            const dtC = new Date(dataAlvoConta + 'T12:00:00').getTime();
            const diffDias = Math.abs(dtT - dtC) / (1000 * 60 * 60 * 24);

            if (diffDias === 0) {
              score += 30;
              currentMotivos.push('Mesmo dia');
            } else if (diffDias <= 1) {
              score += 25;
              currentMotivos.push('Data ±1 dia');
            } else if (diffDias <= 3) {
              score += 15;
              currentMotivos.push('Data ±3 dias');
            }
          }

          // 3. Proximidade Textual (Favorecido ou Categoria)
          const descUpper = t.descricao.toUpperCase();
          if (c.favorecido) {
            const palavrasFavorecido = c.favorecido.toUpperCase().split(/\s+/).filter(w => w.length > 3);
            const matchPalavra = palavrasFavorecido.some(w => descUpper.includes(w));
            if (matchPalavra) {
              score += 25;
              currentMotivos.push('Favorecido coincide');
            }
          }

          if (c.categoria?.nome) {
            const catUpper = c.categoria.nome.toUpperCase();
            if (catUpper.length > 3 && descUpper.includes(catUpper)) {
              score += 15;
              currentMotivos.push('Categoria coincide');
            }
          }

          if (score > melhorScore && score >= 50) {
            melhorScore = score;
            melhorConta = c;
            motivos = currentMotivos;
          }
        }

        if (melhorConta && melhorScore >= 50) {
          sugestoes.push({
            transacaoExtratoId: t.id,
            contaPagarId: melhorConta.id,
            tipoMatch: 'conta_pagar',
            favorecidoOuDescricao: melhorConta.favorecido,
            score: Math.min(100, melhorScore),
            motivo: motivos.join(' + ')
          });
        }
      }
    }

    return sugestoes;
  }

  /**
   * Calcula resumo financeiro da conciliação
   */
  public static calcularResumo(
    transacoes: ExtratoTransacao[],
    pendentesLocs: LocPagamentoPendente[]
  ): ResumoConciliacao {
    const totalExtrato = transacoes.reduce((acc, t) => acc + Math.abs(t.valor), 0);
    const transacoesConciliadas = transacoes.filter(t => t.status === 'conciliado' || t.status === 'justificado');
    const totalConciliado = transacoes.reduce((acc, t) => {
      if (t.status === 'conciliado' || t.status === 'justificado') {
        return acc + Math.abs(t.valor);
      }
      if (t.status === 'parcial') {
        return acc + (Number(t.total_alocado) || 0);
      }
      return acc;
    }, 0);

    const transacoesPendentes = transacoes.filter(t => t.status === 'pendente' || t.status === 'parcial');
    const totalPendenteExtrato = transacoesPendentes.reduce((acc, t) => {
      if (t.status === 'parcial') {
        return acc + Math.max(0, Math.abs(t.valor) - (Number(t.total_alocado) || 0));
      }
      return acc + Math.abs(t.valor);
    }, 0);

    const entradasPendentes = transacoesPendentes.filter(t => t.tipo !== 'DEBITO' && t.tipo !== 'DEBIT');
    const totalPendenteEntradas = entradasPendentes.reduce((acc, t) => {
      if (t.status === 'parcial') {
        return acc + Math.max(0, Math.abs(t.valor) - (Number(t.total_alocado) || 0));
      }
      return acc + Math.abs(t.valor);
    }, 0);

    const locsSemBanco = pendentesLocs.filter(p => !p.conciliado);
    const totalRecebimentosSemBanco = locsSemBanco.reduce((acc, p) => acc + p.valor, 0);

    const taxaConciliacao = totalExtrato > 0 ? (totalConciliado / totalExtrato) * 100 : 0;

    return {
      totalExtrato,
      totalConciliado,
      totalPendenteExtrato,
      totalPendenteEntradas,
      totalRecebimentosSemBanco,
      qtdExtrato: transacoes.length,
      qtdConciliado: transacoesConciliadas.length,
      qtdPendenteExtrato: transacoesPendentes.length,
      qtdPendenteEntradas: entradasPendentes.length,
      qtdRecebimentosSemBanco: locsSemBanco.length,
      taxaConciliacao
    };
  }

  /**
   * Concilia uma transação bancária com 1 ou mais pagamentos
   */
  public static async conciliarTransacao(params: {
    transacaoId: string;
    locPagamentoIds: string[];
    taxaDesconto?: number;
  }): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem conciliar lançamentos.');
    }

    const txBuilder = supabase.from('extratos_bancarios_transacoes') as any;
    if (txBuilder && typeof txBuilder.select === 'function') {
      const { data: txData, error: txErr } = await txBuilder
        .select('id, data_transacao')
        .eq('id', params.transacaoId)
        .maybeSingle();
      if (txErr) throw txErr;
      if (txData?.data_transacao) {
        await this.verificarCompetenciaAberta(txData.data_transacao);
      }
    }

    const nowIso = new Date().toISOString();

    // 1. Atualiza status da transação bancária
    const { error: errTransacao } = await supabase
      .from('extratos_bancarios_transacoes')
      .update({
        status: 'conciliado',
        data_conciliacao: nowIso,
        conciliado_por: user?.id
      })
      .eq('id', params.transacaoId);

    if (errTransacao) {
      throw errTransacao;
    }

    // 2. Insere os vínculos
    const vinculosPayload = params.locPagamentoIds.map(locId => ({
      extrato_item_id: params.transacaoId,
      loc_pagamento_id: locId,
      valor_taxa_desconto: params.taxaDesconto || 0,
      criado_por: user?.id
    }));

    try {
      await supabase
        .from('extratos_conciliacoes_vinculos')
        .insert(vinculosPayload);
    } catch (e) {
      console.warn('Fallback vinculos:', e);
    }

    // 3. Marca os loc_pagamentos como conciliados
    for (const locId of params.locPagamentoIds) {
      try {
        await supabase
          .from('loc_pagamentos')
          .update({
            conciliado: true,
            data_conciliacao: nowIso
          })
          .eq('id', locId);
      } catch (e) {
        console.warn('Fallback loc_pagamentos conciliado:', e);
      }
    }
  }

  /**
   * Alias de compatibilidade
   */
  public static async executarConciliacao(extratoItemId: string, vinculos: any[]): Promise<any> {
    const ids = vinculos.map(v => v.locPagamentoId);
    const taxa = vinculos.reduce((acc, v) => acc + (v.taxaDesconto || 0), 0);
    await this.conciliarTransacao({
      transacaoId: extratoItemId,
      locPagamentoIds: ids,
      taxaDesconto: taxa
    });
    return { sucesso: true };
  }

  /**
   * Concilia uma transação de débito do extrato bancário com uma Conta a Pagar.
   * Se a conta a pagar estiver pendente, pode realizar a baixa inteligente automática no mesmo ato.
   */
  public static async conciliarComContaPagar(params: {
    transacaoExtratoId: string;
    contaPagarId: string;
    baixarSePendente?: boolean;
    usuarioId?: string;
    usuarioNome?: string;
  }): Promise<{ sucesso: boolean; erro?: string }> {
    try {
      const { user, perfil } = await getSessaoAtual();
      if (!podeMovimentarConciliacao(perfil)) {
        return { sucesso: false, erro: 'Permissão negada: apenas usuários autorizados podem conciliar saídas.' };
      }
      const userId = params.usuarioId || user?.id || 'sistema';

      const { data: transacao, error: tErr } = await supabase
        .from('extratos_bancarios_transacoes')
        .select('*')
        .eq('id', params.transacaoExtratoId)
        .maybeSingle();

      if (tErr) throw tErr;
      if (!transacao) {
        return { sucesso: false, erro: 'Transação do extrato não localizada' };
      }

      if (transacao.data_transacao) {
        await this.verificarCompetenciaAberta(transacao.data_transacao);
      }

      const { data: conta, error: cErr } = await supabase
        .from('fin_contas_pagar')
        .select('*')
        .eq('id', params.contaPagarId)
        .maybeSingle();

      if (cErr) throw cErr;
      if (!conta) {
        return { sucesso: false, erro: 'Conta a pagar não localizada' };
      }

      // Se solicitado e a conta estiver pendente, realiza a baixa no módulo financeiro
      if (params.baixarSePendente && (conta.status === 'pendente' || conta.status === 'atrasado')) {
        const { FinContasPagarService } = await import('./finContasPagarService');
        const valorPago = Math.abs(transacao.valor);
        await FinContasPagarService.baixarConta({
          contaId: conta.id,
          dataPagamento: transacao.data_transacao,
          valorPagoTotal: valorPago,
          observacoes: `Baixa automática via conciliação bancária: extrato ${transacao.banco_origem || ''} doc: ${transacao.documento || transacao.fitid || ''}`,
          usuarioId: userId,
          usuarioNome: params.usuarioNome
        });
      }

      const nowIso = new Date().toISOString();
      const obs = `Conciliado com Conta a Pagar: ${conta.favorecido} (#${conta.id})`;

      const { error: updErr } = await supabase
        .from('extratos_bancarios_transacoes')
        .update({
          status: 'conciliado',
          data_conciliacao: nowIso,
          conciliado_por: userId,
          observacao_justificativa: obs
        })
        .eq('id', params.transacaoExtratoId);

      if (updErr) throw updErr;

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('paxflow-financeiro-updated'));
        window.dispatchEvent(new CustomEvent('paxflow-conciliacao-updated'));
      }

      return { sucesso: true };
    } catch (err: any) {
      console.error('[ConciliacaoService] Erro ao conciliar com conta a pagar:', err);
      return { sucesso: false, erro: err.message || 'Erro ao conciliar débito bancário' };
    }
  }

  /**
   * Reverte conciliação
   */
  public static async reverterConciliacao(transacaoId: string): Promise<void> {
    const { perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem desfazer conciliações.');
    }

    // 0. Busca justificativa e data_transacao para detectar Conta a Pagar e checar competência aberta
    let contaPagarId: string | null = null;
    try {
      const { data: txData } = await supabase
        .from('extratos_bancarios_transacoes')
        .select('observacao_justificativa, data_transacao')
        .eq('id', transacaoId)
        .maybeSingle();
      if (txData?.data_transacao) {
        await this.verificarCompetenciaAberta(txData.data_transacao);
      }
      const obs = txData?.observacao_justificativa || '';
      const match = obs.match(/\(#([0-9a-fA-F-]{36})\)/);
      if (match && match[1]) {
        contaPagarId = match[1];
      }
    } catch (e: any) {
      if (e?.message?.includes('está fechada')) throw e;
      console.warn('Aviso ao verificar conta a pagar vinculada na reversão:', e);
    }

    // 1. Busca os IDs vinculados
    const { data: vinculos } = await supabase
      .from('extratos_conciliacoes_vinculos')
      .select('loc_pagamento_id')
      .eq('extrato_item_id', transacaoId);

    const locIds = (vinculos || []).map(v => v.loc_pagamento_id);

    // 2. Deleta os vínculos (legado + novo N:N extratos_conciliacoes_vendas)
    try {
      await supabase
        .from('extratos_conciliacoes_vinculos')
        .delete()
        .eq('extrato_item_id', transacaoId);
    } catch (e) {
      console.warn('Fallback delete vinculos:', e);
    }
    try {
      const tableVendas = supabase.from('extratos_conciliacoes_vendas');
      if (tableVendas && typeof tableVendas.delete === 'function') {
        await tableVendas.delete().eq('extrato_transacao_id', transacaoId);
      }
    } catch (e) {
      console.warn('Aviso ao limpar vínculos N:N na reversão:', e);
    }

    // 3. Atualiza a transação para pendente
    await supabase
      .from('extratos_bancarios_transacoes')
      .update({
        status: 'pendente',
        data_conciliacao: null,
        conciliado_por: null,
        categoria_entrada_id: null,
        categoria_nao_venda: null,
        observacao_justificativa: null
      })
      .eq('id', transacaoId);

    // 4. Reabre Conta a Pagar no Financeiro se vinculada
    if (contaPagarId) {
      try {
        await supabase
          .from('fin_contas_pagar')
          .update({
            status: 'pendente',
            valor_pago_total: 0,
            data_pagamento: null
          })
          .eq('id', contaPagarId);
      } catch (e) {
        console.warn('Aviso ao reabrir conta a pagar na reversão:', e);
      }
    }

    // 4. Marca os loc_pagamentos como não conciliados
    for (const locId of locIds) {
      try {
        await supabase
          .from('loc_pagamentos')
          .update({
            conciliado: false,
            data_conciliacao: null
          })
          .eq('id', locId);
      } catch (e) {
        console.warn('Fallback reverter loc_pagamento:', e);
      }
    }
  }

  /**
   * Alias de compatibilidade
   */
  public static async desconciliarItem(extratoItemId: string): Promise<any> {
    await this.reverterConciliacao(extratoItemId);
    return { sucesso: true };
  }

  /**
   * Justifica entrada não relacionada a vendas
   */
  public static async justificarNaoVenda(
    transacaoId: string,
    categoria: string,
    observacao: string
  ): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem justificar entradas.');
    }

    const txBuilder = supabase.from('extratos_bancarios_transacoes') as any;
    if (txBuilder && typeof txBuilder.select === 'function') {
      const { data: txData, error: txErr } = await txBuilder
        .select('id, data_transacao')
        .eq('id', transacaoId)
        .maybeSingle();
      if (txErr) throw txErr;
      if (txData?.data_transacao) {
        await this.verificarCompetenciaAberta(txData.data_transacao);
      }
    }

    const vincBuilder = supabase.from('extratos_conciliacoes_vendas') as any;
    if (vincBuilder && typeof vincBuilder.select === 'function') {
      const { data: vincs, error: vErr } = await vincBuilder
        .select('id')
        .eq('extrato_transacao_id', transacaoId)
        .limit(1);
      if (vErr) throw vErr;
      if (Array.isArray(vincs) && vincs.length > 0) {
        throw new Error('Esta entrada já possui vínculos com vendas. Estorne os vínculos existentes antes de justificá-la.');
      }
    }

    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from('extratos_bancarios_transacoes')
      .update({
        status: 'justificado',
        categoria_nao_venda: categoria,
        observacao_justificativa: observacao,
        data_conciliacao: nowIso,
        conciliado_por: user?.id
      })
      .eq('id', transacaoId);

    if (error) {
      throw error;
    }
  }

  /**
   * Alias de compatibilidade
   */
  public static async justificarEntrada(transacaoId: string, categoria: any, observacao?: string): Promise<any> {
    await this.justificarNaoVenda(transacaoId, categoria, observacao || '');
    return { sucesso: true };
  }

  /**
   * Calcula totais conciliados e pendências de uma competência (YYYY-MM).
   */
  public static async calcularResumoCompetencia(anoMes: string): Promise<{
    totalConciliado: number;
    totalTaxas: number;
    qtdEntradasPendentes: number;
    qtdSaidasPendentes: number;
  }> {
    if (!/^\d{4}-\d{2}$/.test(anoMes)) {
      return { totalConciliado: 0, totalTaxas: 0, qtdEntradasPendentes: 0, qtdSaidasPendentes: 0 };
    }
    const [anoStr, mesStr] = anoMes.split('-');
    const ultimoDia = new Date(Number(anoStr), Number(mesStr), 0).getDate();
    const dataInicio = `${anoMes}-01`;
    const dataFim = `${anoMes}-${String(ultimoDia).padStart(2, '0')}`;

    const transacoes = await this.listarTransacoesExtrato({ dataInicio, dataFim });
    const parciaisIds = transacoes.filter(t => t.status === 'parcial').map(t => t.id);
    const idsParaTaxas = transacoes
      .filter(t => t.status === 'conciliado' || t.status === 'parcial')
      .map(t => t.id);

    const alocadoPorTx = new Map<string, number>();
    let totalTaxas = 0;

    if (idsParaTaxas.length > 0) {
      const vincBuilder = supabase.from('extratos_conciliacoes_vendas') as any;
      if (vincBuilder && typeof vincBuilder.select === 'function') {
        for (const chunk of this.chunkArray(idsParaTaxas, 45)) {
          const { data: vincs, error } = await vincBuilder
            .select('extrato_transacao_id, valor_alocado, valor_taxa_retencao')
            .in('extrato_transacao_id', chunk);
          if (error) throw error;
          for (const v of (vincs || [])) {
            const txId = v.extrato_transacao_id;
            alocadoPorTx.set(txId, (alocadoPorTx.get(txId) || 0) + (Number(v.valor_alocado) || 0));
            totalTaxas += Number(v.valor_taxa_retencao) || 0;
          }
        }
      }
    }

    let totalConciliado = 0;
    let qtdEntradasPendentes = 0;
    let qtdSaidasPendentes = 0;

    for (const t of transacoes) {
      const isDebito = t.tipo === 'DEBITO' || t.tipo === 'DEBIT';
      if (t.status === 'conciliado' || t.status === 'justificado') {
        totalConciliado += Math.abs(Number(t.valor) || 0);
      } else if (t.status === 'parcial') {
        totalConciliado += parciaisIds.includes(t.id) ? (alocadoPorTx.get(t.id) || 0) : (Number(t.total_alocado) || 0);
      }

      if (t.status === 'pendente' || t.status === 'parcial') {
        if (isDebito) {
          if (t.status === 'pendente') qtdSaidasPendentes += 1;
        } else {
          qtdEntradasPendentes += 1;
        }
      }
    }

    return {
      totalConciliado: Number(totalConciliado.toFixed(2)),
      totalTaxas: Number(totalTaxas.toFixed(2)),
      qtdEntradasPendentes,
      qtdSaidasPendentes
    };
  }

  /**
   * Tranca e fecha a competência contábil
   */
  public static async fecharCompetencia(
    anoMes: string,
    observacoesOuTotal?: any,
    totalTaxas?: number,
    obsFinal?: string
  ): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem fechar competências.');
    }
    const obs = typeof observacoesOuTotal === 'string' ? observacoesOuTotal : obsFinal;

    let totalConciliado = typeof observacoesOuTotal === 'number' ? observacoesOuTotal : 0;
    let totalTaxasFinal = typeof totalTaxas === 'number' ? totalTaxas : 0;

    if (typeof observacoesOuTotal !== 'number') {
      const resumoComp = await this.calcularResumoCompetencia(anoMes);
      totalConciliado = resumoComp.totalConciliado;
      if (typeof totalTaxas !== 'number') {
        totalTaxasFinal = resumoComp.totalTaxas;
      }
    }

    const payload = {
      ano_mes: anoMes,
      status: 'fechado',
      total_conciliado: totalConciliado,
      total_diferenca: totalTaxasFinal,
      fechado_por: user?.id,
      reaberto_por: null,
      reaberto_em: null,
      motivo_reabertura: null,
      observacoes: obs || null
    };

    const { error } = await supabase
      .from('competencias_financeiras_fechadas')
      .upsert(payload, { onConflict: 'ano_mes' });

    if (error) {
      throw error;
    }
  }

  /**
   * Verifica se uma competência (YYYY-MM ou YYYY-MM-DD) está fechada.
   * Fail-Fast: lança erro se o mês estiver fechado.
   */
  public static async verificarCompetenciaAberta(dataOuAnoMes: string): Promise<void> {
    const anoMes = String(dataOuAnoMes || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(anoMes)) return;

    const compBuilder = supabase.from('competencias_financeiras_fechadas') as any;
    if (!compBuilder || typeof compBuilder.select !== 'function') return;

    const { data, error } = await compBuilder
      .select('id, ano_mes, status')
      .eq('ano_mes', anoMes)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data && (data.status || 'fechado') === 'fechado') {
      const [ano, mes] = anoMes.split('-');
      throw new Error(`A competência ${mes}/${ano} está fechada. Reabra o mês antes de realizar alterações.`);
    }
  }

  /**
   * Reabre uma competência contábil fechada para permitir ajustes auditáveis.
   */
  public static async reabrirCompetencia(anoMes: string, motivo: string): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados (Fernanda / Thiago) podem reabrir uma competência.');
    }

    const motivoLimpo = String(motivo || '').trim();
    if (!motivoLimpo) {
      throw new Error('Informe o motivo da reabertura da competência.');
    }

    const { error } = await supabase
      .from('competencias_financeiras_fechadas')
      .update({
        status: 'reaberto',
        reaberto_por: user?.id || null,
        reaberto_em: new Date().toISOString(),
        motivo_reabertura: motivoLimpo
      })
      .eq('ano_mes', anoMes);

    if (error) throw error;
  }

  /**
   * Lista competências fechadas / reabertas
   */
  public static async listarFechamentos(): Promise<FechamentoMes[]> {
    try {
      const { data, error } = await supabase
        .from('competencias_financeiras_fechadas')
        .select('*')
        .order('ano_mes', { ascending: false });

      if (error) {
        if (error.code === '42P01' || error.code === 'PGRST205' || error.message?.includes('does not exist')) {
          return [];
        }
        console.warn('Aviso ao consultar competencias_financeiras_fechadas:', error.message);
        return [];
      }

      return (data || []).map((f: any) => ({
        id: f.id,
        ano_mes: f.ano_mes,
        status: f.status || 'fechado',
        total_conciliado: Number(f.total_conciliado || f.total_bancario_conciliado) || 0,
        total_diferenca: Number(f.total_diferenca || f.total_taxas_absorvidas) || 0,
        data_fechamento: f.data_fechamento || f.created_at || new Date().toISOString(),
        fechado_por: f.fechado_por,
        reaberto_por: f.reaberto_por,
        reaberto_em: f.reaberto_em,
        motivo_reabertura: f.motivo_reabertura,
        observacoes: f.observacoes
      }));
    } catch (e) {
      return [];
    }
  }

  // ==========================================================================
  // MOTOR N:N DE ENTRADAS x VENDAS, CATEGORIAS E LANÇAMENTO MANUAL
  // ==========================================================================

  /**
   * Lista categorias de entrada não-venda / aguardando liberação de venda.
   */
  public static async listarCategoriasEntrada(apenasAtivas: boolean = true): Promise<FinCategoriaEntradaConciliacao[]> {
    let query = supabase
      .from('fin_categorias_entrada_conciliacao')
      .select('*')
      .order('nome', { ascending: true });

    if (apenasAtivas) {
      query = query.eq('ativo', true);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as FinCategoriaEntradaConciliacao[];
  }

  /**
   * Cria ou atualiza uma categoria de entrada não-venda.
   */
  public static async salvarCategoriaEntrada(params: {
    id?: string;
    nome: string;
    descricao?: string;
    aguardando_venda?: boolean;
    ativo?: boolean;
  }): Promise<FinCategoriaEntradaConciliacao> {
    const { perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada para gerenciar categorias da Conciliação.');
    }

    const payload = {
      nome: params.nome.trim(),
      descricao: params.descricao?.trim() || null,
      aguardando_venda: params.aguardando_venda === true,
      ativo: params.ativo !== false,
      updated_at: new Date().toISOString()
    };

    if (params.id) {
      const { data, error } = await supabase
        .from('fin_categorias_entrada_conciliacao')
        .update(payload)
        .eq('id', params.id)
        .select('*')
        .single();
      if (error) throw error;
      return data as FinCategoriaEntradaConciliacao;
    }

    const { data, error } = await supabase
      .from('fin_categorias_entrada_conciliacao')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return data as FinCategoriaEntradaConciliacao;
  }

  /**
   * Lança manualmente uma entrada bancária (crédito) vinculada a uma conta bancária oficial.
   */
  public static async lancarEntradaManual(params: {
    dataTransacao: string;
    valor: number;
    contaBancariaId: string;
    contaNome: string;
    origemTipo: OrigemTipoEntradaBancaria;
    pagadorNome: string;
    descricao: string;
    documento?: string;
    valorTaxaOrigem?: number;
  }): Promise<ExtratoTransacao> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem lançar entradas na Conciliação.');
    }

    if (!params.dataTransacao || !params.contaBancariaId || !(Number(params.valor) > 0)) {
      throw new Error('Preencha Data, Conta Bancária e Valor maior que R$ 0,00.');
    }

    await this.verificarCompetenciaAberta(params.dataTransacao);

    const payload = {
      conta_bancaria_id: params.contaBancariaId,
      banco_nome: params.contaNome,
      banco_origem: params.contaNome,
      data_transacao: params.dataTransacao,
      descricao: params.descricao.trim() || params.pagadorNome.trim() || 'Entrada Manual',
      pagador_nome: params.pagadorNome.trim() || null,
      documento: params.documento?.trim() || null,
      tipo: 'CREDITO',
      valor: Number(Number(params.valor).toFixed(2)),
      valor_taxa_origem: Math.max(0, Number(params.valorTaxaOrigem) || 0),
      origem_lancamento: 'manual',
      origem_tipo: params.origemTipo,
      status: 'pendente',
      conciliado_por: user?.id || null
    };

    const { data, error } = await supabase
      .from('extratos_bancarios_transacoes')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;

    return {
      ...data,
      valor: Number(data.valor) || 0,
      valor_taxa_origem: Number(data.valor_taxa_origem) || 0,
      total_alocado: 0,
      saldo_disponivel: Number(data.valor) || 0,
      vinculos_vendas: []
    } as ExtratoTransacao;
  }

  /**
   * Lista vínculos N:N de extratos_conciliacoes_vendas com dados da viagem e da transação.
   * Fatiamento automático por chunks de 45 IDs para evitar limite de URL (HTTP 414).
   */
  public static async listarVinculosVendas(filtros?: {
    transacaoIds?: string[];
    viagemId?: string;
  }): Promise<ConciliacaoVendaVinculo[]> {
    const selectCols = `
        *,
        viagem:viagens(id, codigo_ref, destino, data_ida, valor_total, cliente:cliente_id(nome)),
        transacao:extratos_bancarios_transacoes(id, data_transacao, descricao, pagador_nome, valor, banco_origem, conta_bancaria_id, origem_tipo)
      `;

    if (filtros?.transacaoIds && filtros.transacaoIds.length > 0) {
      const resultados: any[] = [];
      for (const chunk of this.chunkArray(filtros.transacaoIds, 45)) {
        let q = supabase
          .from('extratos_conciliacoes_vendas')
          .select(selectCols)
          .in('extrato_transacao_id', chunk)
          .order('created_at', { ascending: false });
        if (filtros.viagemId) q = q.eq('viagem_id', filtros.viagemId);
        const { data, error } = await q;
        if (error) throw error;
        if (Array.isArray(data)) resultados.push(...data);
      }
      return resultados.map((v: any) => ({
        ...v,
        valor_alocado: Number(v.valor_alocado) || 0,
        valor_taxa_retencao: Number(v.valor_taxa_retencao) || 0
      })) as ConciliacaoVendaVinculo[];
    }

    let query = supabase
      .from('extratos_conciliacoes_vendas')
      .select(selectCols)
      .order('created_at', { ascending: false });

    if (filtros?.viagemId) {
      query = query.eq('viagem_id', filtros.viagemId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || []).map((v: any) => ({
      ...v,
      valor_alocado: Number(v.valor_alocado) || 0,
      valor_taxa_retencao: Number(v.valor_taxa_retencao) || 0
    })) as ConciliacaoVendaVinculo[];
  }

  /**
   * Exclui uma entrada bancária lançada manualmente (somente se não possuir vínculos e em competência aberta).
   */
  public static async excluirEntradaManual(transacaoId: string): Promise<void> {
    const { perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem excluir lançamentos.');
    }

    const { data: tx, error: txErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .select('id, data_transacao, origem_lancamento')
      .eq('id', transacaoId)
      .single();

    if (txErr) throw txErr;

    if (tx.origem_lancamento !== 'manual') {
      throw new Error('Apenas entradas lançadas manualmente podem ser excluídas.');
    }

    await this.verificarCompetenciaAberta(tx.data_transacao);

    const { data: vincs, error: vErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .select('id')
      .eq('extrato_transacao_id', transacaoId)
      .limit(1);

    if (vErr) throw vErr;
    if (Array.isArray(vincs) && vincs.length > 0) {
      throw new Error('Estorne os vínculos desta entrada antes de excluí-la.');
    }

    const { error: delErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .delete()
      .eq('id', transacaoId);

    if (delErr) throw delErr;
  }

  /**
   * Lista vendas (viagens) consolidadas com seus dois medidores apartados:
   * - Medidor 1: Recebimento de Cliente (formas com entra_no_banco = true)
   * - Medidor 2: Comissão / Repasse (comissão + rav + markup de produtos ativos)
   */
  public static async listarVendasParaConciliacao(options?: {
    dataInicio?: string;
    dataFim?: string;
    busca?: string;
  }): Promise<ResumoConciliacaoVenda[]> {
    let query = supabase
      .from('viagens')
      .select(`
        id,
        codigo_ref,
        destino,
        data_ida,
        valor_total,
        status,
        codigo_localizador,
        created_at,
        cliente:cliente_id(nome),
        produtos_viagem(id, tipo, fornecedor, descricao, codigo_reserva, status, comissao, rav, markup),
        loc_pagamentos(id, codigo_localizador, valor, formas_recebimento(id, nome, entra_no_banco))
      `)
      .neq('status', 'cancelada')
      .order('created_at', { ascending: false })
      .limit(400);

    if (options?.dataInicio) {
      query = query.gte('created_at', options.dataInicio);
    }
    if (options?.dataFim) {
      query = query.lte('created_at', options.dataFim);
    }

    const buscaLimpa = (options?.busca || '').trim().replace(/[,()]/g, ' ');
    if (buscaLimpa.length >= 2 && typeof (query as any).or === 'function') {
      let clienteIds: string[] = [];
      const cliBuilder = supabase.from('clientes') as any;
      if (cliBuilder && typeof cliBuilder.select === 'function') {
        const { data: cliData } = await cliBuilder
          .select('id')
          .ilike('nome', `%${buscaLimpa}%`)
          .limit(50);
        clienteIds = Array.isArray(cliData) ? cliData.map((c: any) => c.id).filter(Boolean) : [];
      }

      const filtrosOr = [
        `codigo_ref.ilike.%${buscaLimpa}%`,
        `destino.ilike.%${buscaLimpa}%`,
        `codigo_localizador.ilike.%${buscaLimpa}%`
      ];
      if (clienteIds.length > 0) {
        filtrosOr.push(`cliente_id.in.(${clienteIds.join(',')})`);
      }
      query = (query as any).or(filtrosOr.join(','));
    }

    const { data: viagensData, error: vErr } = await query;
    if (vErr) throw vErr;

    const viagens = Array.isArray(viagensData) ? viagensData : [];
    const viagemIds = viagens.map((v: any) => v.id);

    const vinculos: ConciliacaoVendaVinculo[] = [];
    if (viagemIds.length > 0) {
      for (const chunk of this.chunkArray(viagemIds, 45)) {
        const { data: vincData, error: vincErr } = await supabase
          .from('extratos_conciliacoes_vendas')
          .select(`
            *,
            transacao:extratos_bancarios_transacoes(id, data_transacao, descricao, pagador_nome, valor, banco_origem, conta_bancaria_id, origem_tipo)
          `)
          .in('viagem_id', chunk)
          .order('created_at', { ascending: false });

        if (vincErr) throw vincErr;
        if (Array.isArray(vincData)) {
          for (const v of vincData) {
            vinculos.push({
              ...v,
              valor_alocado: Number(v.valor_alocado) || 0,
              valor_taxa_retencao: Number(v.valor_taxa_retencao) || 0
            });
          }
        }
      }
    }

    const vinculosPorViagem = new Map<string, ConciliacaoVendaVinculo[]>();
    for (const v of vinculos) {
      const lista = vinculosPorViagem.get(v.viagem_id) || [];
      lista.push(v);
      vinculosPorViagem.set(v.viagem_id, lista);
    }

    return viagens.map((v: any) => {
      const locPags = Array.isArray(v.loc_pagamentos) ? v.loc_pagamentos : [];
      const produtos = Array.isArray(v.produtos_viagem) ? v.produtos_viagem : [];
      const vincs = vinculosPorViagem.get(v.id) || [];

      const { medidorCliente, medidorComissao } = calcularResumoMedidoresViagem({
        locPagamentos: locPags.map((lp: any) => ({
          valor: Number(lp.valor) || 0,
          entraNoBanco: lp.formas_recebimento?.entra_no_banco !== false
        })),
        produtos,
        vinculos: vincs
      });

      const locsSet = new Set<string>();
      if (v.codigo_localizador) locsSet.add(String(v.codigo_localizador).trim());
      for (const lp of locPags) {
        if (lp.codigo_localizador) locsSet.add(String(lp.codigo_localizador).trim());
      }
      for (const p of produtos) {
        if (p.codigo_reserva) locsSet.add(String(p.codigo_reserva).trim());
      }

      return {
        viagemId: v.id,
        codigoRef: v.codigo_ref || 'S/REF',
        clienteNome: v.cliente?.nome || 'Cliente não identificado',
        destino: v.destino || '',
        dataIda: v.data_ida || '',
        valorTotalViagem: Number(v.valor_total) || 0,
        medidorCliente,
        medidorComissao,
        vinculos: vincs,
        produtos,
        localizadores: Array.from(locsSet).filter(Boolean)
      } as ResumoConciliacaoVenda;
    });
  }

  /**
   * Retorna os vínculos e o resumo dos 2 medidores para uma viagem específica (modo leitura em EditTravelModal).
   */
  public static async listarVinculosPorViagem(viagemId: string): Promise<{
    vinculos: ConciliacaoVendaVinculo[];
    medidorCliente: ReturnType<typeof calcularResumoMedidoresViagem>['medidorCliente'];
    medidorComissao: ReturnType<typeof calcularResumoMedidoresViagem>['medidorComissao'];
  }> {
    const [{ data: viagem, error: vErr }, vinculos] = await Promise.all([
      supabase
        .from('viagens')
        .select(`
          id,
          produtos_viagem(id, status, comissao, rav, markup),
          loc_pagamentos(id, valor, formas_recebimento(id, entra_no_banco))
        `)
        .eq('id', viagemId)
        .maybeSingle(),
      this.listarVinculosVendas({ viagemId })
    ]);

    if (vErr) throw vErr;

    const locPags = Array.isArray(viagem?.loc_pagamentos) ? viagem.loc_pagamentos : [];
    const produtos = Array.isArray(viagem?.produtos_viagem) ? viagem.produtos_viagem : [];

    const { medidorCliente, medidorComissao } = calcularResumoMedidoresViagem({
      locPagamentos: locPags.map((lp: any) => ({
        valor: Number(lp.valor) || 0,
        entraNoBanco: lp.formas_recebimento?.entra_no_banco !== false
      })),
      produtos,
      vinculos
    });

    return { vinculos, medidorCliente, medidorComissao };
  }

  /**
   * Recalcula e persiste o status (pendente | parcial | conciliado) de uma entrada bancária.
   */
  private static async atualizarStatusTransacaoPorVinculos(
    transacaoId: string,
    valorEntrada: number,
    userId?: string | null
  ): Promise<'pendente' | 'parcial' | 'conciliado' | 'justificado'> {
    const { data: vincs, error: vErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .select('valor_alocado')
      .eq('extrato_transacao_id', transacaoId);

    if (vErr) throw vErr;

    const totalAlocado = (vincs || []).reduce((acc: number, v: any) => acc + (Number(v.valor_alocado) || 0), 0);
    const novoStatus = calcularStatusEntrada(valorEntrada, totalAlocado);

    const updatePayload: any = {
      status: novoStatus,
      data_conciliacao: novoStatus === 'pendente' ? null : new Date().toISOString(),
      conciliado_por: novoStatus === 'pendente' ? null : (userId || null)
    };
    if (novoStatus !== 'pendente') {
      updatePayload.categoria_entrada_id = null;
      updatePayload.categoria_nao_venda = null;
      updatePayload.observacao_justificativa = null;
    }

    const { error: uErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .update(updatePayload)
      .eq('id', transacaoId);

    if (uErr) throw uErr;
    return novoStatus;
  }

  /**
   * Valida se uma transação do extrato pode receber vínculos com vendas:
   * - Deve ser entrada (crédito), nunca débito;
   * - Se estiver justificada, só pode ser vinculada se a categoria for "aguardando venda".
   */
  private static async validarTransacaoElegivelParaVenda(tx: any): Promise<void> {
    const tipoUpper = String(tx?.tipo || '').toUpperCase();
    if (tipoUpper === 'DEBITO' || tipoUpper === 'DEBIT') {
      throw new Error('Apenas entradas (créditos) podem ser vinculadas a vendas.');
    }

    if (String(tx?.status || '').toLowerCase() === 'justificado') {
      let ehAguardandoVenda = false;
      if (tx?.categoria_entrada_id) {
        const catBuilder = supabase.from('fin_categorias_entrada_conciliacao') as any;
        if (catBuilder && typeof catBuilder.select === 'function') {
          const { data: cat } = await catBuilder
            .select('aguardando_venda')
            .eq('id', tx.categoria_entrada_id)
            .maybeSingle();
          ehAguardandoVenda = Boolean(cat?.aguardando_venda);
        }
      }
      if (!ehAguardandoVenda) {
        const nomeCat = String(tx?.categoria_nao_venda || '').toLowerCase();
        ehAguardandoVenda = nomeCat.includes('não liberada') || nomeCat.includes('nao liberada');
      }
      if (!ehAguardandoVenda) {
        throw new Error('Esta entrada está classificada como não-venda. Desfaça a classificação antes de vinculá-la a uma viagem.');
      }
    }
  }

  /**
   * Fluxo 1 Entrada -> N Vendas (N:N).
   */
  public static async vincularEntradaAVendas(params: {
    transacaoId: string;
    alocacoes: Array<{
      viagemId: string;
      produtoViagemId?: string | null;
      codigoLocalizador?: string | null;
      naturezaAlocacao: NaturezaAlocacaoVenda;
      valorAlocado: number;
      valorTaxaRetencao?: number;
      observacoes?: string;
    }>;
  }): Promise<{ novoStatus: string; saldoRestante: number }> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem conciliar entradas.');
    }

    const { data: tx, error: txErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .select('id, data_transacao, valor, status, tipo, categoria_entrada_id, categoria_nao_venda')
      .eq('id', params.transacaoId)
      .single();

    if (txErr) throw txErr;

    await this.validarTransacaoElegivelParaVenda(tx);
    await this.verificarCompetenciaAberta(tx.data_transacao);

    const { data: existentes, error: exErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .select('valor_alocado')
      .eq('extrato_transacao_id', params.transacaoId);

    if (exErr) throw exErr;

    const jaAlocado = (existentes || []).reduce((acc: number, e: any) => acc + (Number(e.valor_alocado) || 0), 0);
    const validacao = validarAlocacoesEntrada(Number(tx.valor) || 0, jaAlocado, params.alocacoes);
    if (!validacao.valido) {
      throw new Error(validacao.erro || 'Valores de alocação inválidos.');
    }

    const insertPayload = params.alocacoes.map(a => ({
      extrato_transacao_id: params.transacaoId,
      viagem_id: a.viagemId,
      produto_viagem_id: a.produtoViagemId || null,
      codigo_localizador: a.codigoLocalizador || null,
      natureza_alocacao: a.naturezaAlocacao,
      valor_alocado: Number(Number(a.valorAlocado).toFixed(2)),
      valor_taxa_retencao: Number((Number(a.valorTaxaRetencao) || 0).toFixed(2)),
      observacoes: a.observacoes?.trim() || null,
      criado_por: user?.id || null
    }));

    const { error: insErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .insert(insertPayload);

    if (insErr) throw insErr;

    const novoStatus = await this.atualizarStatusTransacaoPorVinculos(params.transacaoId, Number(tx.valor) || 0, user?.id);
    return { novoStatus, saldoRestante: validacao.saldoApos };
  }

  /**
   * Fluxo inverso: 1 Venda -> N Entradas Bancárias (N:N) com pré-validação atômica.
   */
  public static async vincularVendaAEntradas(params: {
    viagemId: string;
    produtoViagemId?: string | null;
    codigoLocalizador?: string | null;
    naturezaAlocacao: NaturezaAlocacaoVenda;
    alocacoes: Array<{
      transacaoId: string;
      valorAlocado: number;
      valorTaxaRetencao?: number;
      observacoes?: string;
    }>;
  }): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem conciliar vendas.');
    }

    if (!params.alocacoes || params.alocacoes.length === 0) {
      throw new Error('Selecione ao menos uma entrada bancária.');
    }

    // Fase 1: Pré-validação completa de todas as entradas antes de qualquer escrita
    const alocacoesPorTx = new Map<string, typeof params.alocacoes>();
    for (const item of params.alocacoes) {
      const lista = alocacoesPorTx.get(item.transacaoId) || [];
      lista.push(item);
      alocacoesPorTx.set(item.transacaoId, lista);
    }

    const txValidadas = new Map<string, any>();
    for (const [transacaoId, itens] of alocacoesPorTx.entries()) {
      const { data: tx, error: txErr } = await supabase
        .from('extratos_bancarios_transacoes')
        .select('id, data_transacao, valor, status, tipo, categoria_entrada_id, categoria_nao_venda')
        .eq('id', transacaoId)
        .single();
      if (txErr) throw txErr;

      await this.validarTransacaoElegivelParaVenda(tx);
      await this.verificarCompetenciaAberta(tx.data_transacao);

      const { data: existentes, error: exErr } = await supabase
        .from('extratos_conciliacoes_vendas')
        .select('valor_alocado')
        .eq('extrato_transacao_id', transacaoId);
      if (exErr) throw exErr;

      const jaAlocado = (existentes || []).reduce((acc: number, e: any) => acc + (Number(e.valor_alocado) || 0), 0);
      const validacao = validarAlocacoesEntrada(Number(tx.valor) || 0, jaAlocado, itens);
      if (!validacao.valido) {
        throw new Error(validacao.erro || 'Saldo insuficiente na entrada selecionada.');
      }
      txValidadas.set(transacaoId, tx);
    }

    // Fase 2: Inserção única em lote após 100% das entradas validadas
    const insertPayload = params.alocacoes.map(item => ({
      extrato_transacao_id: item.transacaoId,
      viagem_id: params.viagemId,
      produto_viagem_id: params.produtoViagemId || null,
      codigo_localizador: params.codigoLocalizador || null,
      natureza_alocacao: params.naturezaAlocacao,
      valor_alocado: Number(Number(item.valorAlocado).toFixed(2)),
      valor_taxa_retencao: Number((Number(item.valorTaxaRetencao) || 0).toFixed(2)),
      observacoes: item.observacoes?.trim() || null,
      criado_por: user?.id || null
    }));

    const { error: insErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .insert(insertPayload);
    if (insErr) throw insErr;

    for (const [transacaoId, tx] of txValidadas.entries()) {
      await this.atualizarStatusTransacaoPorVinculos(transacaoId, Number(tx.valor) || 0, user?.id);
    }
  }

  /**
   * Estorno cirúrgico de um único vínculo N:N, devolvendo o saldo para a entrada.
   */
  public static async removerVinculoVenda(vinculoId: string): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem estornar vínculos.');
    }

    const { data: vinculo, error: vErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .select('id, extrato_transacao_id')
      .eq('id', vinculoId)
      .single();

    if (vErr) throw vErr;

    const { data: tx, error: txErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .select('id, data_transacao, valor')
      .eq('id', vinculo.extrato_transacao_id)
      .single();

    if (txErr) throw txErr;

    await this.verificarCompetenciaAberta(tx.data_transacao);

    const { error: delErr } = await supabase
      .from('extratos_conciliacoes_vendas')
      .delete()
      .eq('id', vinculoId);

    if (delErr) throw delErr;

    await this.atualizarStatusTransacaoPorVinculos(tx.id, Number(tx.valor) || 0, user?.id);
  }

  /**
   * Justifica uma entrada não-venda vinculando a uma categoria oficial gerenciável.
   */
  public static async justificarEntradaComCategoria(params: {
    transacaoId: string;
    categoriaId: string | null;
    categoriaNome: string;
    observacao: string;
  }): Promise<void> {
    const { user, perfil } = await getSessaoAtual();
    if (!podeMovimentarConciliacao(perfil)) {
      throw new Error('Permissão negada: apenas usuários autorizados podem justificar entradas.');
    }

    const { data: tx, error: txErr } = await supabase
      .from('extratos_bancarios_transacoes')
      .select('id, data_transacao')
      .eq('id', params.transacaoId)
      .single();

    if (txErr) throw txErr;
    await this.verificarCompetenciaAberta(tx.data_transacao);

    const vincBuilder = supabase.from('extratos_conciliacoes_vendas') as any;
    if (vincBuilder && typeof vincBuilder.select === 'function') {
      const { data: vincsExistentes, error: vErr } = await vincBuilder
        .select('id')
        .eq('extrato_transacao_id', params.transacaoId)
        .limit(1);
      if (vErr) throw vErr;
      if (Array.isArray(vincsExistentes) && vincsExistentes.length > 0) {
        throw new Error('Esta entrada já possui vínculos com vendas. Estorne os vínculos existentes antes de classificá-la como não-venda.');
      }
    }

    const { error } = await supabase
      .from('extratos_bancarios_transacoes')
      .update({
        status: 'justificado',
        categoria_entrada_id: params.categoriaId || null,
        categoria_nao_venda: params.categoriaNome,
        observacao_justificativa: params.observacao.trim(),
        data_conciliacao: new Date().toISOString(),
        conciliado_por: user?.id || null
      })
      .eq('id', params.transacaoId);

    if (error) throw error;
  }

  /**
   * Alias de compatibilidade
   */
  public static async obterCompetenciasFechadas(): Promise<any[]> {
    return this.listarFechamentos();
  }

  /**
   * Gera string CSV enriquecida com colunas N:N (Tipo de Origem, Pagador, Alocado, Saldo Livre, Vendas Vinculadas).
   */
  public static exportarRelatorioConciliacaoCSV(transacoes: ExtratoTransacao[]): string {
    const csvCell = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    let csv = '\uFEFF'; // UTF-8 BOM
    csv += 'Data Transação;Conta / Banco;Lançamento;Tipo de Origem;Pagador;Descrição;Documento / FitID;Valor (R$);Valor Alocado (R$);Saldo Livre (R$);Vendas Vinculadas;Status;Categoria / Justificativa;Data Conciliação\n';

    transacoes.forEach(t => {
      const dataFmt = t.data_transacao ? t.data_transacao.split('-').reverse().join('/') : '';
      const valorFmt = Number(t.valor || 0).toFixed(2).replace('.', ',');
      const alocadoNum = Number(t.total_alocado) || 0;
      const saldoLivreNum = t.saldo_disponivel ?? Math.max(0, Math.abs(Number(t.valor) || 0) - alocadoNum);
      const alocadoFmt = alocadoNum.toFixed(2).replace('.', ',');
      const saldoLivreFmt = saldoLivreNum.toFixed(2).replace('.', ',');
      const vendasTxt = (t.vinculos_vendas || [])
        .map(v => `${v.viagem?.codigo_ref || v.viagem_id} (${v.natureza_alocacao === 'repasse_comissao' ? 'Comissão' : 'Cliente'}: R$ ${Number(v.valor_alocado || 0).toFixed(2).replace('.', ',')})`)
        .join(' | ');
      const statusFmt = String(t.status || '').toUpperCase();
      const catFmt = t.categoria_nao_venda || t.observacao_justificativa || '';
      const concFmt = t.data_conciliacao ? t.data_conciliacao.split('T')[0].split('-').reverse().join('/') : '';
      const lancFmt = t.origem_lancamento === 'manual' ? 'Manual' : 'Extrato';

      csv += [
        csvCell(dataFmt),
        csvCell(t.banco_origem || ''),
        csvCell(lancFmt),
        csvCell(t.origem_tipo || ''),
        csvCell(t.pagador_nome || ''),
        csvCell(t.descricao || ''),
        csvCell(t.documento || t.fitid || ''),
        csvCell(valorFmt),
        csvCell(alocadoFmt),
        csvCell(saldoLivreFmt),
        csvCell(vendasTxt),
        csvCell(statusFmt),
        csvCell(catFmt),
        csvCell(concFmt)
      ].join(';') + '\n';
    });

    return csv;
  }

  /**
   * Exporta dados em formato CSV para download
   */
  public static exportarRelatorioCSV(transacoes: ExtratoTransacao[]): void {
    const csv = this.exportarRelatorioConciliacaoCSV(transacoes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `relatorio_conciliacao_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
