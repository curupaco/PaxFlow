import { TransacaoOFX } from './ofxParser';
import { normalizarDataExtrato, parseValorMonetario } from './csvExtratoParser';

export interface ExtratoXLSXResult {
  transacoes: TransacaoOFX[];
  dataInicio?: string;
  dataFim?: string;
  agencia?: string;
  conta?: string;
}

function decodificarXml(texto: string): string {
  return texto
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function colRefParaIndice(ref: string): number {
  const match = String(ref || '').match(/^([A-Z]+)/i);
  if (!match) return 0;
  const letras = match[1].toUpperCase();
  let idx = 0;
  for (let i = 0; i < letras.length; i++) {
    idx = idx * 26 + (letras.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function normalizarCabecalhoXlsx(txt: string): string {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function converterDataSerialExcel(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 90000) return null;
  const epochUtc = Date.UTC(1899, 11, 30);
  const dt = new Date(epochUtc + Math.round(serial) * 86400000);
  const ano = dt.getUTCFullYear();
  const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(dt.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

async function descomprimirDeflateRaw(dados: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([dados as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error('Navegador sem suporte a DecompressionStream para leitura de arquivos .xlsx.');
}

async function extrairArquivosZip(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');
  const arquivos = new Map<string, string>();

  // Localizar End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Arquivo .xlsx inválido ou corrompido (estrutura ZIP não encontrada).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  for (let e = 0; e < totalEntries; e++) {
    if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) break;

    const method = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const nome = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (!nome.endsWith('.xml')) continue;
    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let conteudoBytes: Uint8Array;
    if (method === 0) {
      conteudoBytes = rawSlice;
    } else if (method === 8) {
      conteudoBytes = await descomprimirDeflateRaw(rawSlice);
    } else {
      continue;
    }

    arquivos.set(nome, decoder.decode(conteudoBytes));
  }

  return arquivos;
}

function extrairSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const bloco = siMatch[1];
    const partes: string[] = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(bloco)) !== null) {
      partes.push(decodificarXml(tMatch[1]));
    }
    strings.push(partes.join(''));
  }
  return strings;
}

function extrairLinhasPlanilha(sheetXml: string, sharedStrings: string[]): string[][] {
  const linhas: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowXml = rowMatch[1];
    const valores: string[] = [];
    const cellRegex = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowXml)) !== null) {
      const attrs = cellMatch[1] || '';
      const body = cellMatch[2] || '';
      const refMatch = attrs.match(/\br="([^"]+)"/);
      const tipoMatch = attrs.match(/\bt="([^"]+)"/);
      const colIdx = refMatch ? colRefParaIndice(refMatch[1]) : valores.length;
      const tipo = tipoMatch ? tipoMatch[1] : '';

      let valor = '';
      if (tipo === 'inlineStr') {
        const tMatches = Array.from(body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g));
        valor = tMatches.map(m => decodificarXml(m[1])).join('');
      } else {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        if (vMatch) {
          const bruto = decodificarXml(vMatch[1]);
          if (tipo === 's') {
            valor = sharedStrings[Number(bruto)] ?? '';
          } else {
            valor = bruto;
          }
        }
      }

      while (valores.length <= colIdx) valores.push('');
      valores[colIdx] = valor.trim();
    }

    if (valores.some(v => v !== '')) {
      linhas.push(valores);
    }
  }

  return linhas;
}

/**
 * Faz o parse de um extrato bancário .xlsx (calibrado para Santander Empresas e layouts equivalentes).
 */
export async function parseXLSXBufferExtrato(buffer: ArrayBuffer): Promise<ExtratoXLSXResult> {
  const arquivos = await extrairArquivosZip(buffer);
  const sharedStrings = extrairSharedStrings(arquivos.get('xl/sharedStrings.xml'));

  const sheetKey =
    Array.from(arquivos.keys())
      .filter(k => k.startsWith('xl/worksheets/sheet') && k.endsWith('.xml'))
      .sort()[0];

  if (!sheetKey) {
    throw new Error('Nenhuma planilha encontrada dentro do arquivo .xlsx.');
  }

  const linhas = extrairLinhasPlanilha(arquivos.get(sheetKey) || '', sharedStrings);
  if (linhas.length === 0) {
    return { transacoes: [] };
  }

  let agencia: string | undefined;
  let conta: string | undefined;
  let headerIdx = -1;
  let colData = -1;
  let colDesc = -1;
  let colDoc = -1;
  let colValor = -1;

  for (let i = 0; i < Math.min(linhas.length, 25); i++) {
    const cols = linhas[i];
    const norm = cols.map(normalizarCabecalhoXlsx);

    // Captura metadados Santander ("AGENCIA | 0435 | CONTA | 130061089")
    const agIdx = norm.findIndex(c => c === 'agencia');
    if (agIdx >= 0 && cols[agIdx + 1]) agencia = cols[agIdx + 1];
    const ctIdx = norm.findIndex(c => c === 'conta');
    if (ctIdx >= 0 && cols[ctIdx + 1]) conta = cols[ctIdx + 1];

    const cData = norm.findIndex(c => c === 'data' || c.startsWith('data '));
    const cDesc = norm.findIndex(c => c === 'historico' || c === 'descricao' || c.includes('historico') || c.includes('descricao'));
    const cDoc = norm.findIndex(c => c === 'documento' || c === 'doc' || c.includes('documento'));
    const cVal = norm.findIndex(c => !c.includes('saldo') && (c.startsWith('valor') || c === 'montante'));

    if (cData >= 0 && cDesc >= 0 && cVal >= 0) {
      headerIdx = i;
      colData = cData;
      colDesc = cDesc;
      colDoc = cDoc;
      colValor = cVal;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error('Cabeçalho de extrato não identificado na planilha .xlsx (esperado: Data, Histórico/Descrição e Valor).');
  }

  const transacoes: TransacaoOFX[] = [];
  for (let i = headerIdx + 1; i < linhas.length; i++) {
    const cols = linhas[i];
    const rawData = cols[colData] || '';
    const desc = (cols[colDesc] || '').trim();
    const doc = colDoc >= 0 ? (cols[colDoc] || '').trim() : '';
    const rawVal = cols[colValor] || '';

    if (!rawData || !rawVal) continue;
    if (/^(saldo|total)/i.test(normalizarCabecalhoXlsx(desc))) continue;

    let dataIso = normalizarDataExtrato(rawData);
    if (!dataIso && /^\d+(\.\d+)?$/.test(rawData)) {
      dataIso = converterDataSerialExcel(Number(rawData));
    }
    if (!dataIso) continue;

    let valorNum: number | null = null;
    if (/^-?\d+(\.\d+)?$/.test(rawVal)) {
      valorNum = parseFloat(rawVal);
    } else {
      valorNum = parseValorMonetario(rawVal);
    }
    if (valorNum === null || Math.abs(valorNum) < 0.005) continue;

    transacoes.push({
      id: `xlsx-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      data: dataIso,
      descricao: desc || 'Lançamento bancário',
      documentoRef: doc || undefined,
      documento: doc || undefined,
      tipo: valorNum >= 0 ? 'CREDITO' : 'DEBITO',
      valor: Math.abs(valorNum),
      valorOriginal: valorNum
    });
  }

  const datas = transacoes.map(t => t.data).sort();
  return {
    transacoes,
    dataInicio: datas[0],
    dataFim: datas[datas.length - 1],
    agencia,
    conta
  };
}

/**
 * Lê um arquivo File (.xlsx) de extrato bancário.
 */
export async function parseXLSXExtrato(file: File): Promise<ExtratoXLSXResult> {
  const buffer = await file.arrayBuffer();
  return parseXLSXBufferExtrato(buffer);
}
