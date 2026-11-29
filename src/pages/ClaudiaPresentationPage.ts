import { escapeHtml } from '../utils/textHelper';

export class ClaudiaPresentationPage {
  private container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public init(): void {
    // Configura Tema Claro Premium para a apresentação
    document.documentElement.classList.remove('dark');
    document.body.style.backgroundColor = '#f8fafc';
    document.body.style.color = '#0f172a';
    document.title = 'PaxFlow Claudia™ — Apresentação Executiva para Diretoria';
    this.render();
    this.setupEventListeners();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-indigo-500 selection:text-white">
        
        <!-- Navigation Header (Tema Claro Elegante) -->
        <header class="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5 shadow-xs">
          <div class="max-w-7xl mx-auto flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-600/20 text-white font-black text-xl tracking-tighter">
                C
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-black text-lg text-slate-900 tracking-tight">PaxFlow</span>
                  <span class="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/60">Claudia™ AI</span>
                </div>
                <p class="text-[11px] text-slate-500 font-medium hidden sm:block">Apresentação Estratégica para Diretoria & Sócios</p>
              </div>
            </div>

            <div class="flex items-center gap-2.5">
              <a href="#/login" class="px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-xl transition">
                Acessar PaxFlow
              </a>
              <button id="btn-print-presentation" class="px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/15 transition flex items-center gap-1.5 cursor-pointer">
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                <span>Imprimir / PDF</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Hero Section -->
        <section class="relative pt-12 sm:pt-20 pb-12 sm:pb-16 px-4 sm:px-8 overflow-hidden bg-gradient-to-b from-white via-indigo-50/20 to-slate-50">
          <div class="max-w-5xl mx-auto text-center relative z-10 space-y-6">
            <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-bold shadow-xs">
              <span class="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Inteligência Comercial Híbrida: 100% Integrada ao Digisac & Instagram</span>
            </div>

            <h1 class="text-3xl sm:text-5xl md:text-6xl font-black text-slate-900 tracking-tight leading-[1.15]">
              Conheça a <span class="bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-600 bg-clip-text text-transparent">Claudia</span>.<br/>
              A Concierge de Vendas que Trabalha 24/7 para a Nossa Agência.
            </h1>

            <p class="text-base sm:text-lg text-slate-600 max-w-3xl mx-auto font-normal leading-relaxed">
              Transforme comentários no Instagram e mensagens soltas de WhatsApp em <strong>orçamentos qualificados no PaxFlow</strong>. O vendedor humano entra em cena apenas com os dados essenciais prontos para fechar.
            </p>

            <!-- KPI Cards em Grid Responsivo -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-6 sm:pt-8 text-left">
              <div class="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-2xl shadow-xs">
                <div class="text-2xl">⚡</div>
                <div class="text-xl sm:text-2xl font-black text-slate-900 mt-1.5 sm:mt-2">Menos de 3s</div>
                <div class="text-[11px] sm:text-xs text-slate-500 font-medium">Tempo de resposta inicial 24 horas</div>
              </div>
              <div class="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-2xl shadow-xs">
                <div class="text-2xl">🎯</div>
                <div class="text-xl sm:text-2xl font-black text-emerald-600 mt-1.5 sm:mt-2">Zero Curiosos</div>
                <div class="text-[11px] sm:text-xs text-slate-500 font-medium">Filtra contatos vazios antes da equipe</div>
              </div>
              <div class="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-2xl shadow-xs">
                <div class="text-2xl">🤝</div>
                <div class="text-xl sm:text-2xl font-black text-indigo-600 mt-1.5 sm:mt-2">Sem Troca de App</div>
                <div class="text-[11px] sm:text-xs text-slate-500 font-medium">Vendedor atende no Digisac atual</div>
              </div>
              <div class="bg-white border border-indigo-200/80 p-4 sm:p-5 rounded-2xl shadow-xs bg-gradient-to-br from-white to-indigo-50/40">
                <div class="text-2xl">💰</div>
                <div class="text-xl sm:text-2xl font-black text-indigo-600 mt-1.5 sm:mt-2">R$ 2,40</div>
                <div class="text-[11px] sm:text-xs text-slate-500 font-medium">Por lead qualificado e entregue</div>
              </div>
            </div>
          </div>
        </section>

        <!-- Simulação Realista do Chat da Claudia (Visual Interativo) -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 border-y border-slate-200 bg-white">
          <div class="max-w-4xl mx-auto space-y-8">
            <div class="text-center max-w-2xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Experiência do Passageiro</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Como é a conversa na prática?</h2>
              <p class="text-xs sm:text-sm text-slate-500">Zero menus numéricos robóticos. A Claudia conversa com acolhimento e inteligência.</p>
            </div>

            <!-- Mockup de WhatsApp Clean -->
            <div class="bg-slate-100/80 border border-slate-300/80 rounded-3xl p-4 sm:p-6 shadow-inner max-w-2xl mx-auto space-y-4">
              <div class="flex items-center gap-3 pb-3 border-b border-slate-200">
                <div class="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
                  C
                </div>
                <div>
                  <div class="font-extrabold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
                    <span>Claudia — Agência de Viagens</span>
                    <span class="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-black">Online</span>
                  </div>
                  <div class="text-[10px] text-slate-500 font-medium">WhatsApp Comercial (via Digisac)</div>
                </div>
              </div>

              <!-- Mensagens do Chat -->
              <div class="space-y-3 text-xs sm:text-[13px] leading-relaxed">
                <!-- Cliente -->
                <div class="flex justify-end">
                  <div class="bg-emerald-600 text-white p-3.5 rounded-2xl rounded-tr-xs max-w-[85%] shadow-xs">
                    Oi, boa noite! Queria ver quanto sai uma viagem pra Cancun em Julho, eu e minha esposa e nosso filho de 7 anos. Me chamo Carlos Silva.
                    <div class="text-[9px] text-emerald-100 text-right mt-1">21:42</div>
                  </div>
                </div>

                <!-- Claudia -->
                <div class="flex justify-start">
                  <div class="bg-white text-slate-800 p-3.5 rounded-2xl rounded-tl-xs max-w-[85%] border border-slate-200/80 shadow-xs space-y-2">
                    <p>Olá, Carlos! Que delícia de destino! Cancun em julho é incrível para viajar com a família! 🌴☀️</p>
                    <p>Já registrei aqui: <strong>2 adultos e 1 criança de 7 anos</strong>. Vocês já têm dias exatos definidos ou têm flexibilidade para buscar as melhores tarifas do mês?</p>
                    <div class="text-[9px] text-slate-400 text-right mt-1">21:42 • Respondido em 2s</div>
                  </div>
                </div>

                <!-- Cliente -->
                <div class="flex justify-end">
                  <div class="bg-emerald-600 text-white p-3.5 rounded-2xl rounded-tr-xs max-w-[85%] shadow-xs">
                    Temos férias o mês todo, então somos bem flexíveis com a data mais em conta!
                    <div class="text-[9px] text-emerald-100 text-right mt-1">21:43</div>
                  </div>
                </div>

                <!-- Claudia Transferindo -->
                <div class="flex justify-start">
                  <div class="bg-indigo-50 text-indigo-950 p-3.5 rounded-2xl rounded-tl-xs max-w-[85%] border border-indigo-200 shadow-xs space-y-2">
                    <p>Perfeito, Carlos! Já montei o seu dossiê aqui no nosso sistema com carinho.</p>
                    <p>O <strong>Rafael Costa</strong> é o nosso consultor especialista em Caribe e está assumindo a conversa agora mesmo no Digisac para te apresentar as melhores opções de resorts e voos!</p>
                    <div class="text-[9px] text-indigo-600 font-bold text-right mt-1">🚀 Lead Qualificado & Orçamento criado no PaxFlow!</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- O Problema Real vs A Solução -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-slate-50">
          <div class="max-w-6xl mx-auto space-y-10 sm:space-y-12">
            <div class="text-center max-w-3xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Diagnóstico Operacional</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Por que o modelo atual drena o tempo da equipe?</h2>
            </div>

            <div class="grid md:grid-cols-2 gap-6 sm:gap-8">
              <!-- Hoje -->
              <div class="bg-white border border-rose-200 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xs">
                <div class="flex items-center gap-3">
                  <span class="h-9 w-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-lg">✕</span>
                  <h3 class="text-lg sm:text-xl font-bold text-slate-900">O Modelo Atual (Manual)</h3>
                </div>
                <ul class="space-y-3.5 text-xs sm:text-sm text-slate-600">
                  <li class="flex items-start gap-3">
                    <span class="text-rose-500 font-black">•</span>
                    <span>O cliente comenta "preço" no Instagram ou manda "oi" no WhatsApp. Alguém tem que parar tarefas operacionais para responder perguntas óbvias.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-500 font-black">•</span>
                    <span>Consultores perdem tempo com curiosos que não sabem quando viajam ou somem após a primeira cotação.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-500 font-black">•</span>
                    <span>Contatos que chegam à noite ou finais de semana esfriam por demora no acolhimento e fecham com concorrentes.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-rose-500 font-black">•</span>
                    <span>Vendedores precisam cadastrar manualmente nome, telefone e destino no PaxFlow, gerando atrito e esquecimento.</span>
                  </li>
                </ul>
              </div>

              <!-- Com a Claudia -->
              <div class="bg-white border border-emerald-200 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xs bg-gradient-to-br from-white to-emerald-50/20">
                <div class="flex items-center gap-3">
                  <span class="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-lg">✓</span>
                  <h3 class="text-lg sm:text-xl font-bold text-slate-900">Com a Claudia (PaxFlow)</h3>
                </div>
                <ul class="space-y-3.5 text-xs sm:text-sm text-slate-600">
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-500 font-black">•</span>
                    <span>A Claudia acolhe o passageiro em menos de 3 segundos, seja 14h da tarde ou 23h de domingo, com tom educado e profissional.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-500 font-black">•</span>
                    <span>Conduz uma conversa natural colhendo Nome, Destino, Período e Passageiros (incluindo entendimento de áudios).</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-500 font-black">•</span>
                    <span>Cadastra o cliente em <code>clientes</code> e cria o orçamento no Kanban de <code>orcamentos</code> automaticamente.</span>
                  </li>
                  <li class="flex items-start gap-3">
                    <span class="text-emerald-500 font-black">•</span>
                    <span>Transfere o ticket no Digisac diretamente para a fila dos vendedores com um resumo pronto de fechamento.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Como Funciona na Prática (O Fluxo em 4 Etapas) -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-white border-t border-slate-200">
          <div class="max-w-6xl mx-auto space-y-10 sm:space-y-12">
            <div class="text-center max-w-3xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Engenharia do Fluxo</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Como a Claudia trabalha passo a passo?</h2>
            </div>

            <div class="grid sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
                <div class="text-2xl font-black text-indigo-600">01</div>
                <h3 class="text-base font-bold text-slate-900">Recepção Invisível</h3>
                <p class="text-xs text-slate-600 leading-relaxed">
                  O cliente manda mensagem no WhatsApp (via Digisac) ou comenta no Instagram. A Claudia recebe o webhook e responde na hora pelo próprio canal.
                </p>
                <div class="p-2.5 bg-white rounded-xl text-[11px] text-slate-600 border border-slate-200">
                  "Olá! Sou a Claudia da agência! ✈️ Quantas pessoas vão viajar?"
                </div>
              </div>

              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
                <div class="text-2xl font-black text-indigo-600">02</div>
                <h3 class="text-base font-bold text-slate-900">Qualificação com IA</h3>
                <p class="text-xs text-slate-600 leading-relaxed">
                  A IA lê textos e transcreve áudios do cliente, extraindo semântica progressiva: Destino, Mês/Ano e Passageiros, sem nunca inventar preços.
                </p>
                <div class="p-2.5 bg-white rounded-xl text-[11px] text-slate-600 border border-slate-200 font-mono">
                  { destino: "Cancun", periodo: "Julho", adultos: 2, criancas: 1 }
                </div>
              </div>

              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
                <div class="text-2xl font-black text-indigo-600">03</div>
                <h3 class="text-base font-bold text-slate-900">Injeção no PaxFlow</h3>
                <p class="text-xs text-slate-600 leading-relaxed">
                  Qualificado! O cliente é salvo no banco, um card surge no funil de Orçamentos e um rascunho de proposta é sugerido no PaxFlow Studio™.
                </p>
                <div class="p-2.5 bg-white rounded-xl text-[11px] text-emerald-700 border border-emerald-200 font-bold">
                  Card criado: "Carlos Silva - Cancun"
                </div>
              </div>

              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
                <div class="text-2xl font-black text-indigo-600">04</div>
                <h3 class="text-base font-bold text-slate-900">Handoff no Digisac</h3>
                <p class="text-xs text-slate-600 leading-relaxed">
                  A Claudia pausa o atendimento e move o ticket no Digisac para a fila de Vendas. O vendedor assume e fecha pelo WhatsApp normalmente.
                </p>
                <div class="p-2.5 bg-white rounded-xl text-[11px] text-indigo-700 border border-indigo-200">
                  "O Rafael vai te chamar agora mesmo com as opções!"
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- NOVO FORMATO DE CUSTOS: CARDS MOBILE-FIRST (Adeus Tabela Quebrada) -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-slate-100/60 border-t border-slate-200">
          <div class="max-w-5xl mx-auto space-y-8 sm:space-y-10">
            <div class="text-center max-w-2xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Transparência Financeira</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Investimento Realista e Sustentação</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-1">Modelo claro por lead qualificado entregue: sem desperdício e com margem para sustentação técnica contínua.</p>
            </div>

            <!-- Grid de Cards de Custos (100% Responsivo no Celular e Desktop) -->
            <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <!-- Card 1: WhatsApp -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Canal WhatsApp</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Já Contratado</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm mt-2">API do Digisac Atual</div>
                  <p class="text-xs text-slate-500 mt-1 leading-relaxed">Mensagens de entrada e saída aproveitam a assinatura que a agência já mantém ativa.</p>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-medium">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 2: Instagram -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Canal Instagram</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Gratuito</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm mt-2">Meta Graph API</div>
                  <p class="text-xs text-slate-500 mt-1 leading-relaxed">Comentários e DMs operam na cota oficial gratuita fornecida pela Meta para perfis comerciais.</p>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-medium">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 3: Backend PaxFlow -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Hospedagem & BD</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Incluso</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm mt-2">Supabase Cloud PaxFlow</div>
                  <p class="text-xs text-slate-500 mt-1 leading-relaxed">Funções Edge e banco de dados rodam na capacidade já dimensionada do sistema.</p>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-medium">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 4: Claudia Operação & IA (DESTAQUE) -->
              <div class="bg-white border-2 border-indigo-500/70 p-5 rounded-2xl shadow-md shadow-indigo-600/10 space-y-3 flex flex-col justify-between bg-gradient-to-b from-white to-indigo-50/30">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-indigo-700">Operação da IA</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800">Sob Medida</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm mt-2">Claudia: IA & Sustentação</div>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                    <strong>R$ 2,40 por lead qualificado entregue</strong>. Inclui tokens de áudio/texto, calibração contínua e suporte técnico.
                  </p>
                </div>
                <div class="pt-3 border-t border-indigo-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-500 font-bold">Por Lead Entregue:</span>
                  <span class="text-lg font-black text-indigo-600">R$ 2,40</span>
                </div>
              </div>
            </div>

            <!-- Resumo Financeiro Consolidado em Destaque -->
            <div class="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div class="space-y-1 max-w-xl">
                <span class="text-[11px] font-black uppercase tracking-wider text-indigo-600">Simulação de Volume da Agência</span>
                <h3 class="text-lg sm:text-xl font-bold text-slate-900">Estimativa para 50 a 100 Leads Qualificados no Mês</h3>
                <p class="text-xs text-slate-500 leading-relaxed">
                  Cobrança atrelada exclusivamente ao resultado entregue. Se o robô qualificar 50 viajantes, a agência investe R$ 120,00. Se qualificar 100, investe R$ 240,00.
                </p>
              </div>

              <div class="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-xl shrink-0 w-full md:w-auto text-left md:text-right">
                <div class="text-[11px] text-slate-500 font-medium">Investimento Mensal Estimado:</div>
                <div class="text-2xl sm:text-3xl font-black text-slate-900 text-indigo-600">R$ 120 a R$ 240 <span class="text-xs font-semibold text-slate-400">/mês</span></div>
                <div class="text-[10px] text-slate-400 mt-0.5">Vs. Plataformas de bot: R$ 400 a R$ 800 fixos</div>
              </div>
            </div>

            <!-- Box explicativo de ROI (Argumento Imbatível) -->
            <div class="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 sm:p-7 text-xs sm:text-sm text-slate-700 flex items-start gap-4 shadow-xs">
              <span class="text-3xl shrink-0">💡</span>
              <div class="space-y-1.5">
                <div class="font-black text-slate-900 text-sm sm:text-base">O Argumento Matador de Retorno sobre Investimento (ROI)</div>
                <p class="text-slate-600 leading-relaxed">
                  No tráfego pago (Google e Meta Ads), uma agência investe entre <strong>R$ 20 e R$ 50 para gerar um clique</strong> que frequentemente é um curioso sem intenção real. Ter a Claudia atendendo instantaneamente dia e noite, filtrando curiosos e entregando um lead <strong>com nome, destino, período, passageiros e cadastro no PaxFlow por R$ 2,40</strong> significa que <strong>uma única venda de pacote fechada no mês</strong> (comissão de R$ 800 a R$ 1.500) paga a operação da Claudia pelo ano inteiro.
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Possibilidades e Evolução Ponto por Ponto -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-white border-t border-slate-200">
          <div class="max-w-6xl mx-auto space-y-10 sm:space-y-12">
            <div class="text-center max-w-3xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Roadmap Estratégico</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Como a Claudia pode evoluir ponto por ponto?</h2>
            </div>

            <div class="grid md:grid-cols-3 gap-6">
              <!-- Etapa 1 -->
              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-100 text-indigo-800 font-black text-[10px] uppercase tracking-wider">
                  Fase 1 — Inicial
                </div>
                <h3 class="text-base sm:text-lg font-bold text-slate-900">Triagem Atenta e Cadastro Automático</h3>
                <ul class="text-xs text-slate-600 space-y-2.5">
                  <li class="flex items-start gap-2"><span class="text-indigo-600 font-bold">✔</span> Acolhimento 24/7 de WhatsApp e Instagram.</li>
                  <li class="flex items-start gap-2"><span class="text-indigo-600 font-bold">✔</span> Transcrição e entendimento de áudios no WhatsApp.</li>
                  <li class="flex items-start gap-2"><span class="text-indigo-600 font-bold">✔</span> Criação automática de Cliente e Orçamento.</li>
                  <li class="flex items-start gap-2"><span class="text-indigo-600 font-bold">✔</span> Transferência de fila transparente no Digisac.</li>
                </ul>
              </div>

              <!-- Etapa 2 -->
              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-100 text-sky-800 font-black text-[10px] uppercase tracking-wider">
                  Fase 2 — Inteligência Comercial
                </div>
                <h3 class="text-base sm:text-lg font-bold text-slate-900">Cheat Sheet & Risk Score Pré-Venda</h3>
                <ul class="text-xs text-slate-600 space-y-2.5">
                  <li class="flex items-start gap-2"><span class="text-sky-600 font-bold">✔</span> Detecção de sensibilidade a preço e ocasião (Lua de Mel, Família).</li>
                  <li class="flex items-start gap-2"><span class="text-sky-600 font-bold">✔</span> Alerta de Visto e Passaporte na triagem (PaxFlow Risk Score™).</li>
                  <li class="flex items-start gap-2"><span class="text-sky-600 font-bold">✔</span> Separação automática de múltiplos destinos em cards dedicados.</li>
                  <li class="flex items-start gap-2"><span class="text-sky-600 font-bold">✔</span> Pré-geração de rascunho de proposta no PaxFlow Studio™.</li>
                </ul>
              </div>

              <!-- Etapa 3 -->
              <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 font-black text-[10px] uppercase tracking-wider">
                  Fase 3 — Recuperação e Recompra
                </div>
                <h3 class="text-base sm:text-lg font-bold text-slate-900">Follow-Up de Orçamentos e Reativação</h3>
                <ul class="text-xs text-slate-600 space-y-2.5">
                  <li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✔</span> Claudia manda lembrete gentil após 48h de proposta sem resposta.</li>
                  <li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✔</span> Reconhecimento de clientes antigos com direcionamento ao consultor original.</li>
                  <li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✔</span> Integração com o Next Trip Engine™ para reengajamento pós-viagem.</li>
                  <li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✔</span> Painel executivo de ROI cruzando anúncios com faturamento.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Prós e Contras Transparentes -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-slate-50 border-t border-slate-200">
          <div class="max-w-6xl mx-auto space-y-10 sm:space-y-12">
            <div class="text-center max-w-2xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Visão Crítica e Realista</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Prós e Contras da Implantação</h2>
            </div>

            <div class="grid md:grid-cols-2 gap-6 sm:gap-8">
              <!-- Prós -->
              <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
                <div class="flex items-center gap-3">
                  <span class="text-emerald-600 font-bold text-xl">👍</span>
                  <h3 class="text-lg sm:text-xl font-bold text-slate-900">Principais Vantagens</h3>
                </div>
                <ul class="text-xs sm:text-sm text-slate-600 space-y-3">
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-600 font-bold">1.</span>
                    <span><strong>Aumento de Conversão por Velocidade</strong>: Nenhum cliente espera minutos ou horas para ter o primeiro retorno; a agência responde instantaneamente.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-600 font-bold">2.</span>
                    <span><strong>Foco Total da Equipe em Fechar</strong>: Vendedores deixam de ser "digitadores de dados" e passam a negociar apenas com quem tem data e passageiros definidos.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-600 font-bold">3.</span>
                    <span><strong>Soberania e Privacidade (LGPD)</strong>: Nenhum dado de cliente é vendido ou armazenado em plataformas de terceiros. Fica tudo no Supabase da agência.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-emerald-600 font-bold">4.</span>
                    <span><strong>Fidelização de Clientes Históricos</strong>: A Claudia reconhece quem já viajou com a agência e devolve o contato com prioridade para o mesmo consultor.</span>
                  </li>
                </ul>
              </div>

              <!-- Contras e Cuidados -->
              <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
                <div class="flex items-center gap-3">
                  <span class="text-amber-500 font-bold text-xl">⚠️</span>
                  <h3 class="text-lg sm:text-xl font-bold text-slate-900">Cuidados e Limitações</h3>
                </div>
                <ul class="text-xs sm:text-sm text-slate-600 space-y-3">
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-600 font-bold">1.</span>
                    <span><strong>Não Substitui o Vendedor Humano</strong>: A Claudia NÃO cota passagens nem calcula comissões em tempo real. O papel dela é ser a recepcionista perfeita, e não o agente de viagens.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-600 font-bold">2.</span>
                    <span><strong>Dependência da Estabilidade das APIs</strong>: Se a Meta ou o Digisac passarem por instabilidade pontual, a triagem temporariamente volta a ser atendida diretamente pelos humanos.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-600 font-bold">3.</span>
                    <span><strong>Necessidade de Curadoria Inicial</strong>: Nas primeiras duas semanas, a diretoria deve acompanhar algumas transcrições para calibrar eventuais gírias ou ajustes no tom de voz da Claudia.</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <span class="text-amber-600 font-bold">4.</span>
                    <span><strong>Disciplina de SLA dos Consultores</strong>: Não adianta a Claudia qualificar o lead em 2 minutos se o vendedor humano demorar 4 horas para responder no Digisac após o transfer.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- Conclusão e Próximo Passo -->
        <section class="py-16 sm:py-20 px-4 sm:px-8 text-center bg-white border-t border-slate-200">
          <div class="max-w-3xl mx-auto space-y-6">
            <h2 class="text-2xl sm:text-3xl font-black text-slate-900">O que precisamos para ligar a Claudia?</h2>
            <p class="text-slate-600 text-xs sm:text-sm leading-relaxed">
              Toda a documentação técnica já está estruturada nos documentos <code>01_pre_requisitos_automacao_meta.md</code> e <code>02_plano_diretor_triagem_autonoma.md</code>. Com o aval da diretoria e a geração do Token de API no Digisac, podemos colocar a Claudia em teste piloto em <strong>menos de 2 semanas</strong>.
            </p>
            <div class="pt-2 flex flex-wrap items-center justify-center gap-3">
              <a href="#/login" class="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-bold text-xs sm:text-sm text-white shadow-md shadow-indigo-600/20 transition">
                Voltar ao PaxFlow
              </a>
              <button onclick="window.scrollTo({ top: 0, behavior: 'smooth' })" class="px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 font-bold text-xs sm:text-sm text-slate-700 transition cursor-pointer">
                Voltar ao Topo
              </button>
            </div>
          </div>
        </section>

        <!-- Footer -->
        <footer class="py-8 px-4 sm:px-8 border-t border-slate-200 text-center text-xs text-slate-400 bg-slate-50">
          PaxFlow Claudia™ — Desenvolvido com exclusividade para o ecossistema PaxFlow. © 2026.
        </footer>
      </div>
    `;
  }

  private setupEventListeners(): void {
    document.getElementById('btn-print-presentation')?.addEventListener('click', () => {
      window.print();
    });
  }
}
