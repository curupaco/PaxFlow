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
        
        <!-- Navigation Header (Tema Claro Elegante & Responsivo) -->
        <header class="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5 shadow-xs">
          <div class="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <!-- Logo & Brand -->
            <div class="flex items-center gap-3 shrink-0">
              <div class="relative group">
                <img src="/claudia-avatar.png" alt="Claudia Avatar" class="h-10 w-10 rounded-2xl object-cover shadow-md shadow-indigo-600/20 border-2 border-indigo-200/80 ring-2 ring-indigo-500/10 transition group-hover:scale-105" />
                <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-black text-lg text-slate-900 tracking-tight">PaxFlow</span>
                  <span class="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/60">Claudia™ AI</span>
                </div>
                <p class="text-[11px] text-slate-500 font-medium hidden md:block">Apresentação Estratégica para Diretoria & Sócios</p>
              </div>
            </div>

            <!-- Botões de Ação com Layout Limpo e Alinhado -->
            <div class="flex items-center gap-2 shrink-0">
              <button id="btn-print-presentation" class="px-3.5 sm:px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                <span class="hidden sm:inline">Imprimir / Salvar PDF</span>
                <span class="sm:hidden">PDF</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Hero Section com Apresentação Visual e Destaque da Claudia -->
        <section class="relative pt-12 sm:pt-20 pb-16 sm:pb-20 px-4 sm:px-8 overflow-hidden bg-gradient-to-b from-white via-indigo-50/20 to-slate-50 border-b border-slate-200">
          <div class="max-w-6xl mx-auto">
            
            <div class="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              
              <!-- Coluna de Texto Principal (7 colunas) -->
              <div class="lg:col-span-7 space-y-6 text-left">
                <!-- Badges de Status -->
                <div class="flex flex-wrap items-center gap-2.5">
                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Claudia Ativa 24h</span>
                  </span>

                  <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
                    <span>⚡ Integrada ao Digisac & Instagram</span>
                  </span>
                </div>

                <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-normal leading-[1.15]">
                  Conheça a <span class="bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-600 bg-clip-text text-transparent inline-block pr-2">Claudia</span>
                  <br />
                  A Concierge de Vendas que Trabalha 24h para a Agência.
                </h1>

                <p class="text-base sm:text-lg text-slate-600 font-normal leading-relaxed">
                  Transforme comentários no Instagram e mensagens soltas de WhatsApp em <strong>orçamentos qualificados no PaxFlow</strong>. O vendedor humano entra em cena apenas com os dados essenciais prontos para fechar.
                </p>

                <!-- Mini Destaque Comercial -->
                <div class="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-lg shrink-0">
                    ✈️
                  </div>
                  <div class="text-xs sm:text-sm text-slate-600">
                    <strong class="text-slate-900">Identidade Visual Oficial:</strong> Personalizada exclusivamente com visual humanizado 3D de alta simpatia, transmitindo acolhimento e credibilidade imediata ao passageiro.
                  </div>
                </div>
              </div>

              <!-- Coluna do Avatar da Claudia em Destaque Grandão com Botão de Zoom (5 colunas) -->
              <div class="lg:col-span-5 flex flex-col items-center justify-center">
                <div class="relative w-full max-w-[340px] sm:max-w-[380px] group">
                  <!-- Efeito de Aura Decorativa no Fundo -->
                  <div class="absolute -inset-1.5 bg-gradient-to-tr from-indigo-500 via-sky-400 to-indigo-600 rounded-3xl blur-md opacity-35 group-hover:opacity-60 transition duration-300"></div>

                  <!-- Container da Imagem com Gatilho de Zoom -->
                  <button id="btn-zoom-avatar" type="button" class="relative w-full aspect-square rounded-3xl bg-slate-900 overflow-hidden border-2 border-white shadow-2xl block cursor-pointer transition transform group-hover:scale-[1.02] text-left">
                    <img src="/claudia-avatar.png" alt="Avatar Oficial da Claudia" class="w-full h-full object-cover object-center filter saturate-105" />
                    
                    <!-- Overlay de Ação de Zoom ao Passar o Mouse -->
                    <div class="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 text-white backdrop-blur-xs">
                      <div class="w-12 h-12 rounded-full bg-white/20 border border-white/50 flex items-center justify-center text-white shadow-lg">
                        <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" /></svg>
                      </div>
                      <span class="text-xs font-bold tracking-wide uppercase bg-black/60 px-3 py-1 rounded-full border border-white/30">Clique para Ampliar</span>
                    </div>

                    <!-- Badge Inferior na Imagem -->
                    <div class="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-200/80 shadow-md flex items-center justify-between">
                      <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span class="text-xs font-black text-slate-800">Claudia (Avatar WhatsApp)</span>
                      </div>
                      <span class="text-[11px] font-bold text-indigo-600 flex items-center gap-1">
                        <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" /></svg>
                        Ampliar
                      </span>
                    </div>
                  </button>
                </div>
                <p class="text-[11px] text-slate-400 font-medium mt-3 text-center">Identidade visual oficial criada para o WhatsApp Comercial da agência</p>
              </div>

            </div>

            <!-- KPI Cards em Grid Responsivo -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-10 sm:pt-14 text-left">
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
                <div class="relative shrink-0">
                  <img src="/claudia-avatar.png" alt="Claudia Avatar WhatsApp" class="w-11 h-11 rounded-full object-cover shadow-sm border border-indigo-300/80" />
                  <span class="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></span>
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

        <!-- NOVO FORMATO DE CUSTOS: CARDS MOBILE-FIRST COM DETALHAMENTO TRANSPARENTE -->
        <section class="py-12 sm:py-16 px-4 sm:px-8 bg-slate-100/70 border-t border-slate-200">
          <div class="max-w-5xl mx-auto space-y-8 sm:space-y-10">
            <div class="text-center max-w-2xl mx-auto">
              <span class="text-[10px] font-black uppercase tracking-widest text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/60">Transparência Financeira Absoluta</span>
              <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Investimento Realista e Sustentação Técnica</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-1">Veja detalhadamente o que já está coberto pela estrutura atual e como é composto o valor por lead qualificado.</p>
            </div>

            <!-- Grid de Cards de Custos (Com todo o detalhamento explicativo de cada item) -->
            <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <!-- Card 1: WhatsApp -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4 flex flex-col justify-between">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Canal WhatsApp</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Já Contratado</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm">API Oficial do Digisac</div>
                  <div class="text-xs text-slate-600 space-y-1.5 leading-relaxed">
                    <p>• <strong>Como funciona</strong>: Todas as mensagens enviadas e recebidas pela Claudia utilizam a infraestrutura e a assinatura mensal que a agência já paga ao Digisac.</p>
                    <p>• <strong>Vantagem</strong>: Não exige novo número de celular, nem chip adicional, nem novas licenças de usuários.</p>
                  </div>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-bold">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 2: Instagram -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4 flex flex-col justify-between">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Canal Instagram</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Cota Gratuita</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm">Meta Graph API Oficial</div>
                  <div class="text-xs text-slate-600 space-y-1.5 leading-relaxed">
                    <p>• <strong>Como funciona</strong>: A Meta disponibiliza gratuitamente às empresas a API oficial para responder comentários em posts e mensagens no Direct.</p>
                    <p>• <strong>Vantagem</strong>: Zero custo de ferramentas intermediárias como ManyChat (que cobram de R$ 250 a R$ 600 em dólar).</p>
                  </div>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-bold">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 3: Backend PaxFlow -->
              <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4 flex flex-col justify-between">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-400">Hospedagem & BD</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">Incluso no PaxFlow</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm">Supabase Cloud PaxFlow</div>
                  <div class="text-xs text-slate-600 space-y-1.5 leading-relaxed">
                    <p>• <strong>Como funciona</strong>: As rotinas serverless (Edge Functions) que conectam a Claudia rodam na capacidade que o PaxFlow já possui contratada.</p>
                    <p>• <strong>Vantagem</strong>: Zero necessidade de contratar novos servidores dedicados, instâncias AWS ou bancos externos.</p>
                  </div>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-400 font-bold">Custo Adicional:</span>
                  <span class="text-base font-black text-emerald-600">R$ 0,00</span>
                </div>
              </div>

              <!-- Card 4: Claudia Operação & IA (DESTAQUE) -->
              <div class="bg-white border-2 border-indigo-500/80 p-5 rounded-2xl shadow-md shadow-indigo-600/10 space-y-4 flex flex-col justify-between bg-gradient-to-b from-white to-indigo-50/40">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-indigo-700">Operação da IA</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800">Sob Medida</span>
                  </div>
                  <div class="font-extrabold text-slate-900 text-sm">Claudia: IA, Curadoria & Sustentação</div>
                  <div class="text-xs text-slate-600 space-y-1.5 leading-relaxed">
                    <p>• <strong>O que contempla o valor de R$ 2,40</strong>:</p>
                    <p class="pl-2 border-l-2 border-indigo-200">1. Consumo de tokens dos modelos de LLM (interpretação de textos e transcrição de áudios).</p>
                    <p class="pl-2 border-l-2 border-indigo-200">2. Calibração contínua dos prompts e tom de voz conforme novas campanhas.</p>
                    <p class="pl-2 border-l-2 border-indigo-200">3. Monitoramento de webhooks e suporte técnico contra quedas de conexão.</p>
                  </div>
                </div>
                <div class="pt-3 border-t border-indigo-100 flex items-baseline justify-between">
                  <span class="text-[11px] text-slate-500 font-bold">Por Lead Entregue:</span>
                  <span class="text-lg font-black text-indigo-600">R$ 2,40</span>
                </div>
              </div>
            </div>

            <!-- Resumo Financeiro Consolidado em Destaque -->
            <div class="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div class="space-y-1.5 max-w-xl">
                <span class="text-[11px] font-black uppercase tracking-wider text-indigo-600">Simulação de Volume da Agência</span>
                <h3 class="text-lg sm:text-xl font-bold text-slate-900">Estimativa para 50 a 100 Leads Qualificados no Mês</h3>
                <p class="text-xs text-slate-600 leading-relaxed">
                  A cobrança é <strong>atrelada exclusivamente ao resultado entregue</strong>. A agência não paga mensalidade fixa pelo robô parado. Se em um mês houver 50 viajantes qualificados com nome, destino e datas, o investimento é de R$ 120,00. Se forem 100, é R$ 240,00.
                </p>
                <p class="text-[11px] text-slate-500">
                  <em>*Contatos de curiosos que sumiram ou que não informaram datas/passageiros não são cobrados como lead qualificado.</em>
                </p>
              </div>

              <div class="bg-slate-50 border border-slate-200 p-5 rounded-2xl shrink-0 w-full md:w-auto text-left md:text-right">
                <div class="text-xs text-slate-500 font-medium">Investimento Mensal Estimado:</div>
                <div class="text-2xl sm:text-3xl font-black text-slate-900 text-indigo-600 mt-0.5">R$ 120 a R$ 240 <span class="text-xs font-semibold text-slate-400">/mês</span></div>
                <div class="text-[11px] text-slate-400 mt-1">Vs. Plataformas externas: R$ 400 a R$ 800 fixos</div>
              </div>
            </div>

            <!-- Box explicativo de ROI (Argumento Imbatível) -->
            <div class="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 sm:p-7 text-xs sm:text-sm text-slate-700 flex items-start gap-4 shadow-xs">
              <span class="text-3xl shrink-0">💡</span>
              <div class="space-y-1.5">
                <div class="font-black text-slate-900 text-sm sm:text-base">O Argumento de Retorno sobre Investimento (ROI)</div>
                <p class="text-slate-600 leading-relaxed">
                  No tráfego pago (Google e Meta Ads), uma agência investe entre <strong>R$ 20 e R$ 50 para gerar um único clique</strong> que frequentemente é um curioso descompromissado. Ter a Claudia atendendo instantaneamente dia e noite, filtrando curiosos e entregando um lead <strong>com nome, destino, período, passageiros e cadastro no PaxFlow por R$ 2,40</strong> significa que <strong>uma única venda de pacote fechada no mês</strong> (comissão de R$ 800 a R$ 1.500) paga a operação da Claudia pelo ano inteiro.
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

        <!-- Modal Lightbox / Zoom da Imagem da Claudia -->
        <div id="modal-zoom-avatar" class="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md hidden items-center justify-center p-4 transition-all">
          <div class="relative max-w-xl w-full bg-white rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 border border-slate-200">
            <!-- Cabeçalho do Modal -->
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2.5">
                <span class="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
                <div>
                  <h3 class="font-extrabold text-slate-900 text-sm sm:text-base">Claudia — Identidade Visual Oficial</h3>
                  <p class="text-[11px] text-slate-500">Avatar do perfil comercial de WhatsApp e redes da agência</p>
                </div>
              </div>
              <button id="btn-close-zoom-avatar" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center font-bold text-sm transition cursor-pointer">
                ✕
              </button>
            </div>

            <!-- Imagem Ampliada em Alta Resolução -->
            <div class="relative rounded-2xl overflow-hidden bg-slate-900 shadow-inner border border-slate-200 flex items-center justify-center">
              <img src="/claudia-avatar.png" alt="Claudia Avatar Grande" class="w-full max-h-[65vh] object-contain" />
            </div>

            <!-- Rodapé Explicativo -->
            <div class="text-xs text-slate-600 flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <span>Estilo 3D humanizado • Irreverente, empática e profissional</span>
              <a href="/claudia-avatar.png" target="_blank" download="claudia-avatar.png" class="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200/80 transition flex items-center gap-1.5">
                <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                <span>Baixar Imagem Original</span>
              </a>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  private setupEventListeners(): void {
    document.getElementById('btn-print-presentation')?.addEventListener('click', () => {
      window.print();
    });

    // Zoom do Avatar da Claudia
    const modal = document.getElementById('modal-zoom-avatar');
    const btnOpen = document.getElementById('btn-zoom-avatar');
    const btnClose = document.getElementById('btn-close-zoom-avatar');

    const openModal = () => {
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    };

    const closeModal = () => {
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    };

    btnOpen?.addEventListener('click', openModal);
    btnClose?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    });
  }
}
