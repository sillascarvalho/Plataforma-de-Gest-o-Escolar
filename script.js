/* =========================================================
   EDU MANAGER PRO - versão corrigida
   Correções principais:
   - remove dependência de IDs inexistentes
   - adiciona inicialização segura
   - renderiza o painel do sistema dentro de #sistema
   - evita travamento da tela de carregamento
========================================================= */

'use strict';

const $ = (id) => document.getElementById(id);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function escapeHTML(value = '') {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

const Storage = {
    keys: {
        professores: 'edu_professores',
        professorLogado: 'edu_professor_logado',
        turmas: 'edu_turmas',
        alunos: 'edu_alunos',
        disciplinas: 'edu_disciplinas',
        atividades: 'edu_atividades',
        configuracoes: 'edu_config'
    },

    get(chave) {
        try {
            const dados = localStorage.getItem(chave);
            return dados ? JSON.parse(dados) : [];
        } catch (erro) {
            console.warn('Erro ao ler localStorage:', chave, erro);
            return [];
        }
    },

    set(chave, dados) {
        localStorage.setItem(chave, JSON.stringify(dados));
    },

    salvarProfessorLogado(professor) {
        localStorage.setItem(this.keys.professorLogado, JSON.stringify(professor));
    },

    professorLogado() {
        try {
            const dados = localStorage.getItem(this.keys.professorLogado);
            return dados ? JSON.parse(dados) : null;
        } catch (erro) {
            return null;
        }
    },

    logout() {
        localStorage.removeItem(this.keys.professorLogado);
        localStorage.removeItem('turmaSelecionada');
        localStorage.removeItem('disciplinaSelecionada');
        localStorage.removeItem('atividadeSelecionada');
    },

    novoID() {
        return Date.now() + Math.floor(Math.random() * 1000);
    }
};

const UI = {
    toastTimer: null,

    toast(mensagem, tipo = 'success') {
        let toast = $('toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'toast';
            document.body.appendChild(toast);
        }

        const cores = {
            success: '#22c55e',
            warning: '#f59e0b',
            danger: '#ef4444',
            info: '#2563eb'
        };

        toast.textContent = mensagem;
        toast.style.background = cores[tipo] || cores.success;
        toast.classList.add('show');

        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
    },

    mostrarTela(id) {
        ['landingPage', 'loginPage', 'cadastroPage', 'sistema'].forEach(tela => {
            const el = $(tela);
            if (el) el.classList.add('hidden');
        });
        const destino = $(id);
        if (destino) destino.classList.remove('hidden');
    },

    abrirModal(id) {
        const modal = $(id);
        if (modal) modal.classList.remove('hidden');
    },

    fecharModal(id) {
        const modal = $(id);
        if (modal) modal.classList.add('hidden');
    },

    fecharTodosModais() {
        $$('.modal').forEach(modal => modal.classList.add('hidden'));
    }
};

const Auth = {
    abrirLogin() {
        UI.mostrarTela('loginPage');
    },

    abrirCadastro() {
        UI.mostrarTela('cadastroPage');
    },

    abrirLanding() {
        UI.mostrarTela('landingPage');
    },

    cadastrar(evento) {
        if (evento) evento.preventDefault();

        const nome = $('cadastroNome')?.value.trim();
        const email = $('cadastroEmail')?.value.trim().toLowerCase();
        const senha = $('cadastroSenha')?.value;
        const confirmar = $('confirmarSenha')?.value;

        if (!nome || !email || !senha || !confirmar) {
            UI.toast('Preencha todos os campos.', 'warning');
            return;
        }

        if (senha.length < 4) {
            UI.toast('Use uma senha com pelo menos 4 caracteres.', 'warning');
            return;
        }

        if (senha !== confirmar) {
            UI.toast('As senhas não conferem.', 'danger');
            return;
        }

        const professores = Storage.get(Storage.keys.professores);
        const existe = professores.some(professor => professor.email === email);

        if (existe) {
            UI.toast('Este e-mail já está cadastrado.', 'danger');
            return;
        }

        const professor = {
            id: Storage.novoID(),
            nome,
            email,
            senha,
            criadoEm: new Date().toLocaleString('pt-BR')
        };

        professores.push(professor);
        Storage.set(Storage.keys.professores, professores);
        Storage.salvarProfessorLogado(professor);

        $('formCadastro')?.reset();
        UI.toast('Conta criada com sucesso!');
        Dashboard.iniciar();
    },

    login(evento) {
        if (evento) evento.preventDefault();

        const email = $('loginEmail')?.value.trim().toLowerCase();
        const senha = $('loginSenha')?.value;

        if (!email || !senha) {
            UI.toast('Informe e-mail e senha.', 'warning');
            return;
        }

        const professores = Storage.get(Storage.keys.professores);
        const professor = professores.find(p => p.email === email && p.senha === senha);

        if (!professor) {
            UI.toast('E-mail ou senha inválidos.', 'danger');
            return;
        }

        Storage.salvarProfessorLogado(professor);
        $('formLogin')?.reset();
        UI.toast(`Bem-vindo, ${professor.nome}!`);
        Dashboard.iniciar();
    },

    logout() {

    if(confirm("Deseja realmente sair do sistema?")){

        Dashboard.destruirGraficos();

        Storage.logout();

        UI.toast("Sessão encerrada com sucesso.", "info");

        // limpa os campos
        document.getElementById("formLogin")?.reset();

        // volta para o login
        UI.mostrarTela("loginPage");

    }

},


    verificarLogin() {
        const professor = Storage.professorLogado();
        if (professor) {
            Dashboard.iniciar();
        } else {
            UI.mostrarTela('landingPage');
        }
    },

    alternarSenha(inputId, botaoId) {
        const input = $(inputId);
        const botao = $(botaoId);
        if (!input || !botao) return;

        input.type = input.type === 'password' ? 'text' : 'password';
        const icon = botao.querySelector('i');
        if (icon) icon.className = input.type === 'password' ? 'bi bi-eye' : 'bi bi-eye-slash';
    }
};

const Dashboard = {
    professor: null,
    graficoTurma: null,
    graficoRanking: null,

    iniciar() {
        this.professor = Storage.professorLogado();

        if (!this.professor) {
            Auth.abrirLanding();
            return;
        }

        this.renderizarEstrutura();
        this.vincularEventos();
        UI.mostrarTela('sistema');
        this.menuIr('dashboard');
        this.atualizarTudo();
    },

    renderizarEstrutura() {
        const sistema = $('sistema');
        if (!sistema) return;

        sistema.innerHTML = `
            <aside class="sidebar">
                <div>
                    <div class="top-sidebar">
                        <h2>SilClass Pro</h2>
                        <p id="perfilEmail">${escapeHTML(this.professor.email)}</p>
                    </div>
                    <nav class="menu">
                        <button class="menu-btn ativo" data-page="dashboard"><i class="bi bi-house-door-fill"></i> Dashboard</button>
                        <button class="menu-btn" data-page="turmas"><i class="bi bi-building"></i> Turmas</button>
                        <button class="menu-btn" data-page="alunos"><i class="bi bi-people-fill"></i> Alunos</button>
                        <button class="menu-btn" data-page="disciplinas"><i class="bi bi-journal-bookmark-fill"></i> Disciplinas</button>
                        <button class="menu-btn" data-page="atividades"><i class="bi bi-clipboard-check-fill"></i> Atividades</button>
                        <button class="menu-btn" data-page="notas"><i class="bi bi-pencil-square"></i> Notas</button>
                        <button class="menu-btn" data-page="ranking"><i class="bi bi-trophy-fill"></i> Ranking</button>
                        <button class="menu-btn" data-page="relatorios"><i class="bi bi-bar-chart-fill"></i> Relatórios</button>
                        <button class="menu-btn" data-page="configuracoes"><i class="bi bi-gear-fill"></i> Configurações</button>
                    </nav>
                </div>
                <div class="logout">
                    <button id="btnLogout"><i class="bi bi-box-arrow-left"></i> Sair</button>
                </div>
            </aside>

            <section class="content">
                <header class="app-header">
                    <div>
                        <h1>Olá, <span id="nomeTopo">${escapeHTML(this.professor.nome)}</span></h1>
                        <p>Gerencie suas turmas, alunos, atividades, notas e relatórios.</p>
                    </div>
                    <div class="header-actions">
                        <input id="buscaGlobal" type="search" placeholder="Pesquisar na página atual...">
                        <div class="avatar" title="Perfil"><i class="bi bi-person-fill"></i></div>
                    </div>
                </header>

                <section id="dashboard" class="pagina">
                    <div class="cards">
                        <div class="card"><h3>Turmas</h3><h1 id="totalTurmas">0</h1></div>
                        <div class="card"><h3>Alunos</h3><h1 id="totalAlunos">0</h1></div>
                        <div class="card"><h3>Disciplinas</h3><h1 id="totalDisciplinas">0</h1></div>
                        <div class="card"><h3>Atividades</h3><h1 id="totalAtividades">0</h1></div>
                    </div>
                    <div class="graficos">
                        <div class="grafico"><h3>Alunos por turma</h3><canvas id="graficoTurma"></canvas><div id="fallbackTurma"></div></div>
                        <div class="grafico"><h3>Resumo geral</h3><canvas id="graficoRanking"></canvas><div id="fallbackRanking"></div></div>
                    </div>
                </section>

                <section id="turmas" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Turmas</h2><p>Cadastre e organize suas turmas.</p></div>
                        <button id="novaTurma"><i class="bi bi-plus-circle"></i> Nova Turma</button>
                    </div>
                    <div id="listaTurmas" class="grid-cards"></div>
                </section>

                <section id="alunos" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Alunos</h2><p>Gerencie os alunos da turma selecionada.</p></div>
                        <button id="novoAluno"><i class="bi bi-plus-circle"></i> Novo Aluno</button>
                    </div>
                    <div class="barra-superior">
                        <select id="filtroTurmaAluno"></select>
                    </div>
                    <div id="listaAlunos"></div>
                </section>

                <section id="disciplinas" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Disciplinas</h2><p>Organize as disciplinas por turma.</p></div>
                        <button id="novaDisciplina"><i class="bi bi-plus-circle"></i> Nova Disciplina</button>
                    </div>
                    <div class="barra-superior">
                        <select id="filtroTurmaDisciplina"></select>
                    </div>
                    <div id="listaDisciplinas" class="grid-cards"></div>
                </section>

                <section id="atividades" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Atividades</h2><p>Crie avaliações, trabalhos e exercícios.</p></div>
                        <button id="novaAtividade"><i class="bi bi-plus-circle"></i> Nova Atividade</button>
                    </div>
                    <div class="barra-superior">
                        <select id="filtroDisciplinaAtividade"></select>
                    </div>
                    <div id="listaAtividades"></div>
                </section>

                <section id="notas" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Notas</h2><p>Lance notas por atividade.</p></div>
                    </div>
                    <div class="barra-superior">
                        <select id="filtroAtividadeNotas"></select>
                    </div>
                    <div id="listaNotas"></div>
                </section>

                <section id="ranking" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Ranking</h2><p>Classificação dos alunos por média.</p></div>
                    </div>
                    <div id="listaRanking" class="ranking-container"></div>
                </section>

                <section id="relatorios" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Relatórios</h2><p>Resumo dos dados cadastrados.</p></div>
                        <button id="btnImprimir"><i class="bi bi-printer-fill"></i> Imprimir</button>
                    </div>
                    <div id="relatorioResumo" class="grid-cards"></div>
                </section>

                <section id="configuracoes" class="pagina hidden">
                    <div class="titulo-pagina">
                        <div><h2>Configurações</h2><p>Perfil, backup e preferências.</p></div>
                    </div>
                    <div class="grid-cards">
                        <div class="card perfil-card">
                            <div class="fotoProfessor"><i class="bi bi-person-fill"></i></div>
                            <h2 id="perfilNome">${escapeHTML(this.professor.nome)}</h2>
                            <p>${escapeHTML(this.professor.email)}</p>
                        </div>
                        <div class="card">
                            <h3>Backup dos dados</h3>
                            <p>Exporte ou importe os dados salvos no navegador.</p><br>
                            <button id="exportarDados" class="btn-primary">Exportar Dados</button><br><br>
                            <label class="btn-outline file-label" for="importarArquivo">Importar JSON</label>
                            <input id="importarArquivo" type="file" accept="application/json" hidden>
                        </div>
                        <div class="card">
                            <h3>Aparência</h3>
                            <p>Alterne entre modo claro e escuro.</p><br>
                            <button id="alternarTema" class="btn-primary">Alternar Tema</button>
                        </div>
                        <div class="card">
                            <h3>Limpeza</h3>
                            <p>Remove todos os dados deste sistema no navegador.</p><br>
                            <button id="limparSistema" class="btn-excluir">Limpar tudo</button>
                        </div>
                    </div>
                </section>
            </section>

            ${this.renderizarModais()}
        `;
    },

    renderizarModais() {
        return `
            <div id="modalTurma" class="modal hidden">
                <div class="modal-card">
                    <div class="modal-header"><h2 id="tituloModalTurma">Nova Turma</h2><button class="fecharModal" data-close="modalTurma">&times;</button></div>
                    <form id="formTurma">
                        <input id="nomeTurma" type="text" placeholder="Nome da turma" required>
                        <input id="serieTurma" type="text" placeholder="Série / Ano" required>
                        <button type="submit">Salvar Turma</button>
                    </form>
                </div>
            </div>

            <div id="modalAluno" class="modal hidden">
                <div class="modal-card">
                    <div class="modal-header"><h2 id="tituloModalAluno">Novo Aluno</h2><button class="fecharModal" data-close="modalAluno">&times;</button></div>
                    <form id="formAluno">
                        <select id="turmaAluno" required></select>
                        <input id="nomeAluno" type="text" placeholder="Nome do aluno" required>
                        <input id="matriculaAluno" type="text" placeholder="Matrícula">
                        <input id="mediaAluno" type="number" min="0" max="10" step="0.1" placeholder="Média inicial">
                        <button type="submit">Salvar Aluno</button>
                    </form>
                </div>
            </div>

            <div id="modalDisciplina" class="modal hidden">
                <div class="modal-card">
                    <div class="modal-header"><h2 id="tituloModalDisciplina">Nova Disciplina</h2><button class="fecharModal" data-close="modalDisciplina">&times;</button></div>
                    <form id="formDisciplina">
                        <select id="turmaDisciplina" required></select>
                        <input id="nomeDisciplina" type="text" placeholder="Nome da disciplina" required>
                        <input id="professorDisciplina" type="text" placeholder="Professor responsável">
                        <button type="submit">Salvar Disciplina</button>
                    </form>
                </div>
            </div>

            <div id="modalAtividade" class="modal hidden">
                <div class="modal-card">
                    <div class="modal-header"><h2 id="tituloModalAtividade">Nova Atividade</h2><button class="fecharModal" data-close="modalAtividade">&times;</button></div>
                    <form id="formAtividade">
                        <select id="disciplinaAtividade" required></select>
                        <input id="tituloAtividade" type="text" placeholder="Título da atividade" required>
                        <textarea id="descricaoAtividade" placeholder="Descrição"></textarea>
                        <input id="valorAtividade" type="number" min="0" step="0.1" placeholder="Valor em pontos" required>
                        <input id="dataEntregaAtividade" type="date">
                        <button type="submit">Salvar Atividade</button>
                    </form>
                </div>
            </div>
        `;
    },

    vincularEventos() {
        $$('.menu-btn').forEach(botao => {
            botao.addEventListener('click', () => this.menuIr(botao.dataset.page));
        });

        $('btnLogout')?.addEventListener('click', () => Auth.logout());
        $('novaTurma')?.addEventListener('click', () => Turmas.nova());
        $('novoAluno')?.addEventListener('click', () => Alunos.novo());
        $('novaDisciplina')?.addEventListener('click', () => Disciplinas.nova());
        $('novaAtividade')?.addEventListener('click', () => Atividades.nova());

        $('formTurma')?.addEventListener('submit', event => Turmas.salvar(event));
        $('formAluno')?.addEventListener('submit', event => Alunos.salvar(event));
        $('formDisciplina')?.addEventListener('submit', event => Disciplinas.salvar(event));
        $('formAtividade')?.addEventListener('submit', event => Atividades.salvar(event));

        $('filtroTurmaAluno')?.addEventListener('change', event => {
            localStorage.setItem('turmaSelecionada', event.target.value);
            Alunos.listar();
        });

        $('filtroTurmaDisciplina')?.addEventListener('change', event => {
            localStorage.setItem('turmaSelecionada', event.target.value);
            Disciplinas.listar();
            this.atualizarSelects();
        });

        $('filtroDisciplinaAtividade')?.addEventListener('change', event => {
            localStorage.setItem('disciplinaSelecionada', event.target.value);
            Atividades.listar();
        });

        $('filtroAtividadeNotas')?.addEventListener('change', event => {
            localStorage.setItem('atividadeSelecionada', event.target.value);
            Notas.listar();
        });

        $('buscaGlobal')?.addEventListener('input', event => this.filtrarPagina(event.target.value));
        $('btnImprimir')?.addEventListener('click', () => window.print());
        $('exportarDados')?.addEventListener('click', () => this.exportarDados());
        $('importarArquivo')?.addEventListener('change', event => this.importarDados(event));
        $('alternarTema')?.addEventListener('click', () => document.body.classList.toggle('dark'));
        $('limparSistema')?.addEventListener('click', () => this.limparSistema());

        $$('[data-close]').forEach(botao => {
            botao.addEventListener('click', () => UI.fecharModal(botao.dataset.close));
        });

        $$('.modal').forEach(modal => {
            modal.addEventListener('click', event => {
                if (event.target === modal) modal.classList.add('hidden');
            });
        });
    },

    menuIr(pagina) {
        $$('.pagina').forEach(secao => secao.classList.add('hidden'));
        $$('.menu-btn').forEach(botao => botao.classList.remove('ativo'));

        const destino = $(pagina);
        if (destino) destino.classList.remove('hidden');

        const botaoAtivo = document.querySelector(`.menu-btn[data-page="${pagina}"]`);
        if (botaoAtivo) botaoAtivo.classList.add('ativo');

        const busca = $('buscaGlobal');
        if (busca) busca.value = '';

        this.atualizarSelects();

        const renderizadores = {
            dashboard: () => this.atualizarTudo(),
            turmas: () => Turmas.listar(),
            alunos: () => Alunos.listar(),
            disciplinas: () => Disciplinas.listar(),
            atividades: () => Atividades.listar(),
            notas: () => Notas.listar(),
            ranking: () => Ranking.atualizar(),
            relatorios: () => Relatorios.atualizar(),
            configuracoes: () => this.atualizarTudo()
        };

        if (renderizadores[pagina]) renderizadores[pagina]();
    },

    atualizarTudo() {
        this.atualizarSelects();
        this.atualizarIndicadores();
        this.atualizarGraficos();
        Turmas.listar();
        Alunos.listar();
        Disciplinas.listar();
        Atividades.listar();
        Notas.listar();
        Ranking.atualizar();
        Relatorios.atualizar();
    },

    turmasDoProfessor() {
        return Storage.get(Storage.keys.turmas).filter(turma => turma.professorId === this.professor.id);
    },

    turmaIds() {
        return this.turmasDoProfessor().map(turma => turma.id);
    },

    disciplinasDoProfessor() {
        const turmaIds = this.turmaIds();
        return Storage.get(Storage.keys.disciplinas).filter(d => turmaIds.includes(d.turmaId));
    },

    disciplinaIds() {
        return this.disciplinasDoProfessor().map(disciplina => disciplina.id);
    },

    alunosDoProfessor() {
        const turmaIds = this.turmaIds();
        return Storage.get(Storage.keys.alunos).filter(aluno => turmaIds.includes(aluno.turmaId));
    },

    atividadesDoProfessor() {
        const disciplinaIds = this.disciplinaIds();
        return Storage.get(Storage.keys.atividades).filter(atividade => disciplinaIds.includes(atividade.disciplinaId));
    },

    atualizarIndicadores() {
        const turmas = this.turmasDoProfessor();
        const alunos = this.alunosDoProfessor();
        const disciplinas = this.disciplinasDoProfessor();
        const atividades = this.atividadesDoProfessor();

        if ($('totalTurmas')) $('totalTurmas').textContent = turmas.length;
        if ($('totalAlunos')) $('totalAlunos').textContent = alunos.length;
        if ($('totalDisciplinas')) $('totalDisciplinas').textContent = disciplinas.length;
        if ($('totalAtividades')) $('totalAtividades').textContent = atividades.length;
    },

    atualizarSelects() {
        const turmas = this.turmasDoProfessor();
        const disciplinas = this.disciplinasDoProfessor();
        const atividades = this.atividadesDoProfessor();

        const turmaSelecionadaAtual = Number(localStorage.getItem('turmaSelecionada')) || turmas[0]?.id || '';
        if (turmaSelecionadaAtual) localStorage.setItem('turmaSelecionada', turmaSelecionadaAtual);

        const disciplinaSelecionadaAtual = Number(localStorage.getItem('disciplinaSelecionada')) || disciplinas[0]?.id || '';
        if (disciplinaSelecionadaAtual) localStorage.setItem('disciplinaSelecionada', disciplinaSelecionadaAtual);

        const atividadeSelecionadaAtual = Number(localStorage.getItem('atividadeSelecionada')) || atividades[0]?.id || '';
        if (atividadeSelecionadaAtual) localStorage.setItem('atividadeSelecionada', atividadeSelecionadaAtual);

        this.preencherSelect('filtroTurmaAluno', turmas, 'Selecione uma turma', turmaSelecionadaAtual);
        this.preencherSelect('filtroTurmaDisciplina', turmas, 'Selecione uma turma', turmaSelecionadaAtual);
        this.preencherSelect('turmaAluno', turmas, 'Selecione uma turma', turmaSelecionadaAtual);
        this.preencherSelect('turmaDisciplina', turmas, 'Selecione uma turma', turmaSelecionadaAtual);
        this.preencherSelect('filtroDisciplinaAtividade', disciplinas, 'Selecione uma disciplina', disciplinaSelecionadaAtual);
        this.preencherSelect('disciplinaAtividade', disciplinas, 'Selecione uma disciplina', disciplinaSelecionadaAtual);
        this.preencherSelect('filtroAtividadeNotas', atividades.map(a => ({ id: a.id, nome: a.titulo })), 'Selecione uma atividade', atividadeSelecionadaAtual);
    },

    preencherSelect(id, itens, placeholder, selecionado) {
        const select = $(id);
        if (!select) return;

        select.innerHTML = `<option value="">${placeholder}</option>` + itens.map(item => `
            <option value="${item.id}" ${Number(selecionado) === item.id ? 'selected' : ''}>${escapeHTML(item.nome)}</option>
        `).join('');
    },

    atualizarGraficos() {
        const canvasTurma = $('graficoTurma');
        const canvasRanking = $('graficoRanking');
        const turmas = this.turmasDoProfessor();
        const alunos = this.alunosDoProfessor();
        const disciplinas = this.disciplinasDoProfessor();
        const atividades = this.atividadesDoProfessor();

        if (typeof Chart === 'undefined' || !canvasTurma || !canvasRanking) {
            const fallbackTurma = $('fallbackTurma');
            const fallbackRanking = $('fallbackRanking');
            if (fallbackTurma) fallbackTurma.innerHTML = this.listaResumoTurmas(turmas, alunos);
            if (fallbackRanking) fallbackRanking.innerHTML = `<p>Turmas: ${turmas.length}</p><p>Disciplinas: ${disciplinas.length}</p><p>Atividades: ${atividades.length}</p>`;
            return;
        }

        this.destruirGraficos();

        this.graficoTurma = new Chart(canvasTurma, {
            type: 'bar',
            data: {
                labels: turmas.map(turma => turma.nome),
                datasets: [{
                    label: 'Alunos',
                    data: turmas.map(turma => alunos.filter(aluno => aluno.turmaId === turma.id).length),
                    borderRadius: 10
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } }
            }
        });

        this.graficoRanking = new Chart(canvasRanking, {
            type: 'doughnut',
            data: {
                labels: ['Turmas', 'Disciplinas', 'Atividades'],
                datasets: [{ data: [turmas.length, disciplinas.length, atividades.length] }]
            },
            options: { responsive: true }
        });
    },

    destruirGraficos() {
        if (this.graficoTurma) {
            this.graficoTurma.destroy();
            this.graficoTurma = null;
        }
        if (this.graficoRanking) {
            this.graficoRanking.destroy();
            this.graficoRanking = null;
        }
    },

    listaResumoTurmas(turmas, alunos) {
        if (!turmas.length) return '<p>Nenhuma turma cadastrada.</p>';
        return turmas.map(turma => `<p><strong>${escapeHTML(turma.nome)}</strong>: ${alunos.filter(aluno => aluno.turmaId === turma.id).length} aluno(s)</p>`).join('');
    },

    filtrarPagina(texto) {
        const pagina = document.querySelector('.pagina:not(.hidden)');
        if (!pagina) return;

        const termo = texto.toLowerCase().trim();
        const filtraveis = pagina.querySelectorAll('.turma-card, .aluno-card, .disciplina-card, .atividade, .ranking-item, .card');

        filtraveis.forEach(item => {
            item.style.display = item.innerText.toLowerCase().includes(termo) ? '' : 'none';
        });
    },

    exportarDados() {
        const dados = {
            professores: Storage.get(Storage.keys.professores),
            turmas: Storage.get(Storage.keys.turmas),
            alunos: Storage.get(Storage.keys.alunos),
            disciplinas: Storage.get(Storage.keys.disciplinas),
            atividades: Storage.get(Storage.keys.atividades),
            exportadoEm: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `edumanager-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
    },

    importarDados(evento) {
        const arquivo = evento.target.files?.[0];
        if (!arquivo) return;

        const leitor = new FileReader();
        leitor.onload = () => {
            try {
                const dados = JSON.parse(leitor.result);
                ['professores', 'turmas', 'alunos', 'disciplinas', 'atividades'].forEach(chave => {
                    if (Array.isArray(dados[chave])) Storage.set(Storage.keys[chave], dados[chave]);
                });
                UI.toast('Dados importados com sucesso!');
                this.atualizarTudo();
            } catch (erro) {
                UI.toast('Arquivo inválido.', 'danger');
            }
        };
        leitor.readAsText(arquivo);
    },

    limparSistema() {
        if (!confirm('Tem certeza? Todos os dados salvos neste navegador serão apagados.')) return;
        Object.values(Storage.keys).forEach(chave => localStorage.removeItem(chave));
        Storage.logout();
        UI.toast('Sistema limpo com sucesso.', 'info');
        UI.mostrarTela('landingPage');
    }
};

const Turmas = {
    editando: null,

    nova() {
        this.editando = null;
        $('tituloModalTurma').textContent = 'Nova Turma';
        $('formTurma')?.reset();
        UI.abrirModal('modalTurma');
    },

    salvar(evento) {
        evento.preventDefault();

        const nome = $('nomeTurma')?.value.trim();
        const serie = $('serieTurma')?.value.trim();

        if (!nome || !serie) {
            UI.toast('Preencha nome e série da turma.', 'warning');
            return;
        }

        const turmas = Storage.get(Storage.keys.turmas);

        if (this.editando) {
            const turma = turmas.find(t => t.id === this.editando);
            if (turma) {
                turma.nome = nome;
                turma.serie = serie;
            }
            UI.toast('Turma atualizada.');
        } else {
            turmas.push({
                id: Storage.novoID(),
                professorId: Dashboard.professor.id,
                nome,
                serie,
                dataCriacao: new Date().toLocaleDateString('pt-BR')
            });
            UI.toast('Turma criada com sucesso!');
        }

        Storage.set(Storage.keys.turmas, turmas);
        this.editando = null;
        UI.fecharModal('modalTurma');
        Dashboard.atualizarTudo();
        Dashboard.menuIr('turmas');
    },

    listar() {
        const lista = $('listaTurmas');
        if (!lista) return;

        const turmas = Dashboard.turmasDoProfessor();
        const alunos = Dashboard.alunosDoProfessor();

        if (!turmas.length) {
            lista.innerHTML = this.vazio('Nenhuma turma cadastrada', 'Clique em “Nova Turma” para começar.');
            return;
        }

        lista.innerHTML = turmas.map(turma => `
            <div class="turma-card">
                <h3>${escapeHTML(turma.nome)}</h3>
                <p>${escapeHTML(turma.serie)}</p>
                <div class="turma-info">
                    <span><i class="bi bi-people-fill"></i> ${alunos.filter(a => a.turmaId === turma.id).length} aluno(s)</span>
                    <span>${escapeHTML(turma.dataCriacao || '')}</span>
                </div>
                <div class="acoes">
                    <button class="btn-editar" onclick="Turmas.editar(${turma.id})">Editar</button>
                    <button class="btn-excluir" onclick="Turmas.excluir(${turma.id})">Excluir</button>
                    <button class="btn-primary mini" onclick="Turmas.selecionar(${turma.id})">Abrir</button>
                </div>
            </div>
        `).join('');
    },

    vazio(titulo, texto) {
        return `<div class="card vazio"><h2>${titulo}</h2><p>${texto}</p></div>`;
    },

    editar(id) {
        const turma = Storage.get(Storage.keys.turmas).find(t => t.id === id);
        if (!turma) return;

        this.editando = id;
        $('tituloModalTurma').textContent = 'Editar Turma';
        $('nomeTurma').value = turma.nome;
        $('serieTurma').value = turma.serie;
        UI.abrirModal('modalTurma');
    },

    excluir(id) {
        if (!confirm('Deseja realmente excluir esta turma? Alunos e disciplinas relacionados também serão removidos.')) return;

        const disciplinasDaTurma = Storage.get(Storage.keys.disciplinas).filter(d => d.turmaId === id).map(d => d.id);

        Storage.set(Storage.keys.turmas, Storage.get(Storage.keys.turmas).filter(t => t.id !== id));
        Storage.set(Storage.keys.alunos, Storage.get(Storage.keys.alunos).filter(a => a.turmaId !== id));
        Storage.set(Storage.keys.disciplinas, Storage.get(Storage.keys.disciplinas).filter(d => d.turmaId !== id));
        Storage.set(Storage.keys.atividades, Storage.get(Storage.keys.atividades).filter(a => !disciplinasDaTurma.includes(a.disciplinaId)));

        UI.toast('Turma removida.');
        Dashboard.atualizarTudo();
    },

    selecionar(id) {
        localStorage.setItem('turmaSelecionada', id);
        Dashboard.atualizarSelects();
        Dashboard.menuIr('alunos');
    }
};

const Alunos = {
    editando: null,

    turmaAtual() {
        return Number(localStorage.getItem('turmaSelecionada'));
    },

    novo() {
        if (!Dashboard.turmasDoProfessor().length) {
            UI.toast('Cadastre uma turma antes de adicionar alunos.', 'warning');
            Dashboard.menuIr('turmas');
            return;
        }

        this.editando = null;
        $('tituloModalAluno').textContent = 'Novo Aluno';
        $('formAluno')?.reset();
        Dashboard.atualizarSelects();
        UI.abrirModal('modalAluno');
    },

    salvar(evento) {
        evento.preventDefault();

        const turmaId = Number($('turmaAluno')?.value || this.turmaAtual());
        const nome = $('nomeAluno')?.value.trim();
        const matricula = $('matriculaAluno')?.value.trim();
        const media = Number($('mediaAluno')?.value || 0);

        if (!turmaId || !nome) {
            UI.toast('Selecione uma turma e informe o nome do aluno.', 'warning');
            return;
        }

        const alunos = Storage.get(Storage.keys.alunos);

        if (this.editando) {
            const aluno = alunos.find(a => a.id === this.editando);
            if (aluno) Object.assign(aluno, { turmaId, nome, matricula, media });
            UI.toast('Aluno atualizado.');
        } else {
            alunos.push({
                id: Storage.novoID(),
                turmaId,
                nome,
                matricula,
                media,
                frequencia: 100,
                criadoEm: new Date().toLocaleDateString('pt-BR')
            });
            UI.toast('Aluno cadastrado.');
        }

        Storage.set(Storage.keys.alunos, alunos);
        localStorage.setItem('turmaSelecionada', turmaId);
        this.editando = null;
        UI.fecharModal('modalAluno');
        Dashboard.atualizarTudo();
        Dashboard.menuIr('alunos');
    },

    listar() {
        const lista = $('listaAlunos');
        if (!lista) return;

        const turmaId = this.turmaAtual();
        const turmas = Dashboard.turmasDoProfessor();

        if (!turmas.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma turma cadastrada</h2><p>Crie uma turma antes de cadastrar alunos.</p></div>';
            return;
        }

        const alunos = Storage.get(Storage.keys.alunos).filter(a => a.turmaId === turmaId);

        if (!alunos.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhum aluno cadastrado</h2><p>Clique em “Novo Aluno”.</p></div>';
            return;
        }

        lista.innerHTML = alunos.map(aluno => `
            <div class="aluno-card">
                <div class="aluno-info">
                    <div class="aluno-avatar"><i class="bi bi-person-fill"></i></div>
                    <div>
                        <h3>${escapeHTML(aluno.nome)}</h3>
                        <p>Matrícula: ${escapeHTML(aluno.matricula || '-')}</p>
                        <p>Média: ${Number(aluno.media || 0).toFixed(1)}</p>
                    </div>
                </div>
                <div class="aluno-acoes">
                    <button class="btn-editar" onclick="Alunos.editar(${aluno.id})">Editar</button>
                    <button class="btn-excluir" onclick="Alunos.excluir(${aluno.id})">Excluir</button>
                </div>
            </div>
        `).join('');
    },

    editar(id) {
        const aluno = Storage.get(Storage.keys.alunos).find(a => a.id === id);
        if (!aluno) return;

        this.editando = id;
        $('tituloModalAluno').textContent = 'Editar Aluno';
        Dashboard.atualizarSelects();
        $('turmaAluno').value = aluno.turmaId;
        $('nomeAluno').value = aluno.nome;
        $('matriculaAluno').value = aluno.matricula || '';
        $('mediaAluno').value = aluno.media || '';
        UI.abrirModal('modalAluno');
    },

    excluir(id) {
        if (!confirm('Excluir aluno?')) return;

        Storage.set(Storage.keys.alunos, Storage.get(Storage.keys.alunos).filter(a => a.id !== id));

        const atividades = Storage.get(Storage.keys.atividades).map(atividade => ({
            ...atividade,
            notas: (atividade.notas || []).filter(nota => nota.alunoId !== id)
        }));
        Storage.set(Storage.keys.atividades, atividades);

        UI.toast('Aluno removido.');
        Dashboard.atualizarTudo();
    }
};

const Disciplinas = {
    editando: null,

    turmaAtual() {
        return Number(localStorage.getItem('turmaSelecionada'));
    },

    nova() {
        if (!Dashboard.turmasDoProfessor().length) {
            UI.toast('Cadastre uma turma antes de adicionar disciplinas.', 'warning');
            Dashboard.menuIr('turmas');
            return;
        }

        this.editando = null;
        $('tituloModalDisciplina').textContent = 'Nova Disciplina';
        $('formDisciplina')?.reset();
        Dashboard.atualizarSelects();
        UI.abrirModal('modalDisciplina');
    },

    salvar(evento) {
        evento.preventDefault();

        const turmaId = Number($('turmaDisciplina')?.value || this.turmaAtual());
        const nome = $('nomeDisciplina')?.value.trim();
        const professor = $('professorDisciplina')?.value.trim() || Dashboard.professor.nome;

        if (!turmaId || !nome) {
            UI.toast('Selecione uma turma e informe a disciplina.', 'warning');
            return;
        }

        const disciplinas = Storage.get(Storage.keys.disciplinas);

        if (this.editando) {
            const disciplina = disciplinas.find(d => d.id === this.editando);
            if (disciplina) Object.assign(disciplina, { turmaId, nome, professor });
            UI.toast('Disciplina atualizada.');
        } else {
            disciplinas.push({
                id: Storage.novoID(),
                turmaId,
                nome,
                professor,
                criadaEm: new Date().toLocaleDateString('pt-BR')
            });
            UI.toast('Disciplina cadastrada.');
        }

        Storage.set(Storage.keys.disciplinas, disciplinas);
        localStorage.setItem('turmaSelecionada', turmaId);
        this.editando = null;
        UI.fecharModal('modalDisciplina');
        Dashboard.atualizarTudo();
        Dashboard.menuIr('disciplinas');
    },

    listar() {
        const lista = $('listaDisciplinas');
        if (!lista) return;

        const turmaId = this.turmaAtual();
        const turmas = Dashboard.turmasDoProfessor();
        if (!turmas.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma turma cadastrada</h2><p>Crie uma turma antes de cadastrar disciplinas.</p></div>';
            return;
        }

        const atividades = Storage.get(Storage.keys.atividades);
        const disciplinas = Storage.get(Storage.keys.disciplinas).filter(d => d.turmaId === turmaId);

        if (!disciplinas.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma disciplina cadastrada</h2><p>Clique em “Nova Disciplina”.</p></div>';
            return;
        }

        lista.innerHTML = disciplinas.map(disciplina => `
            <div class="disciplina-card">
                <h3>${escapeHTML(disciplina.nome)}</h3>
                <p>Professor: ${escapeHTML(disciplina.professor || '-')}</p>
                <p>Atividades: ${atividades.filter(a => a.disciplinaId === disciplina.id).length}</p>
                <div class="acoes">
                    <button class="btn-editar" onclick="Disciplinas.editar(${disciplina.id})">Editar</button>
                    <button class="btn-excluir" onclick="Disciplinas.excluir(${disciplina.id})">Excluir</button>
                    <button class="btn-primary mini" onclick="Disciplinas.abrir(${disciplina.id})">Abrir</button>
                </div>
            </div>
        `).join('');
    },

    editar(id) {
        const disciplina = Storage.get(Storage.keys.disciplinas).find(d => d.id === id);
        if (!disciplina) return;

        this.editando = id;
        $('tituloModalDisciplina').textContent = 'Editar Disciplina';
        Dashboard.atualizarSelects();
        $('turmaDisciplina').value = disciplina.turmaId;
        $('nomeDisciplina').value = disciplina.nome;
        $('professorDisciplina').value = disciplina.professor || '';
        UI.abrirModal('modalDisciplina');
    },

    excluir(id) {
        if (!confirm('Excluir disciplina e suas atividades?')) return;

        Storage.set(Storage.keys.disciplinas, Storage.get(Storage.keys.disciplinas).filter(d => d.id !== id));
        Storage.set(Storage.keys.atividades, Storage.get(Storage.keys.atividades).filter(a => a.disciplinaId !== id));

        UI.toast('Disciplina removida.');
        Dashboard.atualizarTudo();
    },

    abrir(id) {
        localStorage.setItem('disciplinaSelecionada', id);
        Dashboard.atualizarSelects();
        Dashboard.menuIr('atividades');
    }
};

const Atividades = {
    editando: null,

    disciplinaAtual() {
        return Number(localStorage.getItem('disciplinaSelecionada'));
    },

    nova() {
        if (!Dashboard.disciplinasDoProfessor().length) {
            UI.toast('Cadastre uma disciplina antes de adicionar atividades.', 'warning');
            Dashboard.menuIr('disciplinas');
            return;
        }

        this.editando = null;
        $('tituloModalAtividade').textContent = 'Nova Atividade';
        $('formAtividade')?.reset();
        Dashboard.atualizarSelects();
        UI.abrirModal('modalAtividade');
    },

    salvar(evento) {
        evento.preventDefault();

        const disciplinaId = Number($('disciplinaAtividade')?.value || this.disciplinaAtual());
        const titulo = $('tituloAtividade')?.value.trim();
        const descricao = $('descricaoAtividade')?.value.trim();
        const valor = Number($('valorAtividade')?.value || 0);
        const dataEntrega = $('dataEntregaAtividade')?.value;

        if (!disciplinaId || !titulo || valor <= 0) {
            UI.toast('Selecione uma disciplina, informe título e valor.', 'warning');
            return;
        }

        const atividades = Storage.get(Storage.keys.atividades);

        if (this.editando) {
            const atividade = atividades.find(a => a.id === this.editando);
            if (atividade) Object.assign(atividade, { disciplinaId, titulo, descricao, valor, dataEntrega });
            UI.toast('Atividade atualizada.');
        } else {
            atividades.push({
                id: Storage.novoID(),
                disciplinaId,
                titulo,
                descricao,
                valor,
                dataEntrega,
                notas: [],
                criadaEm: new Date().toLocaleDateString('pt-BR')
            });
            UI.toast('Atividade cadastrada.');
        }

        Storage.set(Storage.keys.atividades, atividades);
        localStorage.setItem('disciplinaSelecionada', disciplinaId);
        this.editando = null;
        UI.fecharModal('modalAtividade');
        Dashboard.atualizarTudo();
        Dashboard.menuIr('atividades');
    },

    listar() {
        const lista = $('listaAtividades');
        if (!lista) return;

        const disciplinaId = this.disciplinaAtual();
        const disciplinas = Dashboard.disciplinasDoProfessor();
        if (!disciplinas.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma disciplina cadastrada</h2><p>Crie uma disciplina antes de cadastrar atividades.</p></div>';
            return;
        }

        const atividades = Storage.get(Storage.keys.atividades).filter(a => a.disciplinaId === disciplinaId);

        if (!atividades.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma atividade cadastrada</h2><p>Clique em “Nova Atividade”.</p></div>';
            return;
        }

        lista.innerHTML = atividades.map(atividade => `
            <div class="atividade">
                <div>
                    <h3>${escapeHTML(atividade.titulo)}</h3>
                    <p>${escapeHTML(atividade.descricao || '')}</p>
                    <small>Entrega: ${atividade.dataEntrega ? escapeHTML(atividade.dataEntrega) : '-'}</small>
                </div>
                <span class="badge">${Number(atividade.valor || 0)} pts</span>
                <div class="acoes">
                    <button class="btn-editar" onclick="Atividades.editar(${atividade.id})">Editar</button>
                    <button class="btn-excluir" onclick="Atividades.excluir(${atividade.id})">Excluir</button>
                    <button class="btn-primary mini" onclick="Atividades.abrirNotas(${atividade.id})">Notas</button>
                </div>
            </div>
        `).join('');
    },

    editar(id) {
        const atividade = Storage.get(Storage.keys.atividades).find(a => a.id === id);
        if (!atividade) return;

        this.editando = id;
        $('tituloModalAtividade').textContent = 'Editar Atividade';
        Dashboard.atualizarSelects();
        $('disciplinaAtividade').value = atividade.disciplinaId;
        $('tituloAtividade').value = atividade.titulo;
        $('descricaoAtividade').value = atividade.descricao || '';
        $('valorAtividade').value = atividade.valor || '';
        $('dataEntregaAtividade').value = atividade.dataEntrega || '';
        UI.abrirModal('modalAtividade');
    },

    excluir(id) {
        if (!confirm('Excluir atividade?')) return;
        Storage.set(Storage.keys.atividades, Storage.get(Storage.keys.atividades).filter(a => a.id !== id));
        UI.toast('Atividade removida.');
        Dashboard.atualizarTudo();
    },

    abrirNotas(id) {
        localStorage.setItem('atividadeSelecionada', id);
        Dashboard.atualizarSelects();
        Dashboard.menuIr('notas');
    }
};

const Notas = {
    atividadeAtual() {
        return Number(localStorage.getItem('atividadeSelecionada'));
    },

    listar() {
        const lista = $('listaNotas');
        if (!lista) return;

        const atividadeId = this.atividadeAtual();
        const atividades = Dashboard.atividadesDoProfessor();

        if (!atividades.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhuma atividade cadastrada</h2><p>Crie uma atividade antes de lançar notas.</p></div>';
            return;
        }

        const atividade = Storage.get(Storage.keys.atividades).find(a => a.id === atividadeId);
        if (!atividade) {
            lista.innerHTML = '<div class="card vazio"><h2>Selecione uma atividade</h2></div>';
            return;
        }

        const disciplina = Storage.get(Storage.keys.disciplinas).find(d => d.id === atividade.disciplinaId);
        const alunos = Storage.get(Storage.keys.alunos).filter(a => disciplina && a.turmaId === disciplina.turmaId);

        if (!alunos.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhum aluno nesta turma</h2><p>Cadastre alunos antes de lançar notas.</p></div>';
            return;
        }

        lista.innerHTML = alunos.map(aluno => {
            const notaExistente = (atividade.notas || []).find(n => n.alunoId === aluno.id);
            return `
                <div class="nota-card aluno-card">
                    <div>
                        <h3>${escapeHTML(aluno.nome)}</h3>
                        <small>${escapeHTML(aluno.matricula || '-')}</small>
                    </div>
                    <input type="number" min="0" max="${atividade.valor}" step="0.1" value="${notaExistente ? notaExistente.nota : ''}" onchange="Notas.salvarNota(${atividade.id}, ${aluno.id}, this.value)">
                </div>
            `;
        }).join('');
    },

    salvarNota(atividadeId, alunoId, nota) {
        nota = Number(nota);

        const atividades = Storage.get(Storage.keys.atividades);
        const atividade = atividades.find(a => a.id === atividadeId);
        if (!atividade) return;

        atividade.notas = atividade.notas || [];
        const registro = atividade.notas.find(n => n.alunoId === alunoId);

        if (registro) {
            registro.nota = nota;
        } else {
            atividade.notas.push({ alunoId, nota });
        }

        Storage.set(Storage.keys.atividades, atividades);
        this.atualizarMediaAluno(alunoId);
        UI.toast('Nota salva.');
    },

    atualizarMediaAluno(alunoId) {
        const atividades = Dashboard.atividadesDoProfessor();
        const notas = [];

        atividades.forEach(atividade => {
            const registro = (atividade.notas || []).find(n => n.alunoId === alunoId);
            if (registro && !Number.isNaN(Number(registro.nota))) notas.push(Number(registro.nota));
        });

        const media = notas.length ? notas.reduce((soma, n) => soma + n, 0) / notas.length : 0;
        const alunos = Storage.get(Storage.keys.alunos);
        const aluno = alunos.find(a => a.id === alunoId);
        if (aluno) {
            aluno.media = Number(media.toFixed(2));
            Storage.set(Storage.keys.alunos, alunos);
        }

        Ranking.atualizar();
        Dashboard.atualizarIndicadores();
    }
};

const Ranking = {
    atualizar() {
        const lista = $('listaRanking');
        if (!lista) return;

        const alunos = Dashboard.alunosDoProfessor().sort((a, b) => Number(b.media || 0) - Number(a.media || 0));

        if (!alunos.length) {
            lista.innerHTML = '<div class="card vazio"><h2>Nenhum aluno para ranquear</h2></div>';
            return;
        }

        lista.innerHTML = alunos.map((aluno, indice) => `
            <div class="ranking-item">
                <div class="ranking-posicao">${indice + 1}º</div>
                <div class="ranking-nome">${escapeHTML(aluno.nome)}</div>
                <div class="ranking-nota">${Number(aluno.media || 0).toFixed(1)}</div>
            </div>
        `).join('');
    }
};

const Relatorios = {
    atualizar() {
        const relatorio = $('relatorioResumo');
        if (!relatorio) return;

        const turmas = Dashboard.turmasDoProfessor();
        const alunos = Dashboard.alunosDoProfessor();
        const disciplinas = Dashboard.disciplinasDoProfessor();
        const atividades = Dashboard.atividadesDoProfessor();
        const mediaGeral = alunos.length ? alunos.reduce((soma, aluno) => soma + Number(aluno.media || 0), 0) / alunos.length : 0;

        relatorio.innerHTML = `
            <div class="card"><h3>Total de Turmas</h3><h1>${turmas.length}</h1></div>
            <div class="card"><h3>Total de Alunos</h3><h1>${alunos.length}</h1></div>
            <div class="card"><h3>Total de Disciplinas</h3><h1>${disciplinas.length}</h1></div>
            <div class="card"><h3>Total de Atividades</h3><h1>${atividades.length}</h1></div>
            <div class="card"><h3>Média Geral</h3><h1>${mediaGeral.toFixed(1)}</h1></div>
        `;
    }
};

function iniciarAplicacao() {
    $('btnLogin')?.addEventListener('click', () => Auth.abrirLogin());
    $('btnCadastro')?.addEventListener('click', () => Auth.abrirCadastro());
    $('abrirLogin')?.addEventListener('click', () => Auth.abrirLogin());
    $('irCadastro')?.addEventListener('click', event => {
        event.preventDefault();
        Auth.abrirCadastro();
    });
    $('voltarLanding')?.addEventListener('click', () => Auth.abrirLanding());
    $('voltarLogin')?.addEventListener('click', () => Auth.abrirLogin());
    $('formLogin')?.addEventListener('submit', event => Auth.login(event));
    $('formCadastro')?.addEventListener('submit', event => Auth.cadastrar(event));
    $('toggleSenha')?.addEventListener('click', () => Auth.alternarSenha('loginSenha', 'toggleSenha'));
    $('mostrarSenhaCadastro')?.addEventListener('click', () => Auth.alternarSenha('cadastroSenha', 'mostrarSenhaCadastro'));
    $('mostrarConfirmacao')?.addEventListener('click', () => Auth.alternarSenha('confirmarSenha', 'mostrarConfirmacao'));
    $('conhecerSistema')?.addEventListener('click', () => document.querySelector('.recursos')?.scrollIntoView({ behavior: 'smooth' }));

    setTimeout(() => {
        const loading = $('loading');
        if (loading) loading.style.display = 'none';
        Auth.verificarLogin();
    }, 700);
}

document.addEventListener('DOMContentLoaded', iniciarAplicacao);

window.Storage = Storage;
window.UI = UI;
window.Auth = Auth;
window.Dashboard = Dashboard;
window.Turmas = Turmas;
window.Alunos = Alunos;
window.Disciplinas = Disciplinas;
window.Atividades = Atividades;
window.Notas = Notas;
window.Ranking = Ranking;
window.Relatorios = Relatorios;

