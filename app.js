
/* =========================================================
   EDUNEXA — APLICAÇÃO PRINCIPAL
   Autenticação, funcionamento offline e gestão pedagógica
   ========================================================= */

const SUPABASE_URL = 'https://rcasluwylfkjxnasrisi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_15HVjxmCRbUvlpz_DnpigQ_M2DI816C';

const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

const DB_NAME = 'edunexa-local';
const DB_VERSION = 1;

let db;
let currentPage = 'dashboard';
let currentUser = null;
let appStarted = false;
let activeSchoolId = null;
let activeMembership = null;
let accountRole = 'teacher';

let profile = {
  name: '',
  school: 'Minha escola',
  role: 'Professor'
};

const $ = selector => document.querySelector(selector);

const seedResources = [
  {
    id: 'r1',
    title: 'Planificação de aula',
    category: 'Planeamento',
    description: 'Estrutura de identificação, objetivos, conteúdos, métodos, recursos e avaliação.',
    symbol: '✎'
  },
  {
    id: 'r2',
    title: 'Metodologias pedagógicas',
    category: 'Didática',
    description: 'Estratégias de ensino, participação dos alunos e aprendizagem ativa.',
    symbol: '◈'
  },
  {
    id: 'r3',
    title: 'Avaliação das aprendizagens',
    category: 'Avaliação',
    description: 'Instrumentos de avaliação diagnóstica, formativa e sumativa.',
    symbol: '✓'
  },
  {
    id: 'r4',
    title: 'Desenvolvimento infantil',
    category: 'Pré-escolar',
    description: 'Referências para observar o desenvolvimento e adequar experiências de aprendizagem.',
    symbol: '◎'
  },
  {
    id: 'r5',
    title: 'Gestão da sala de aula',
    category: 'Organização',
    description: 'Rotinas, organização do ambiente e acompanhamento da turma.',
    symbol: '▦'
  },
  {
    id: 'r6',
    title: 'Recursos didáticos',
    category: 'Materiais',
    description: 'Ideias para utilizar cartazes, objetos concretos, jogos e materiais locais.',
    symbol: '▣'
  }
];

/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function date(value) {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function toast(message) {
  const element = $('#toast');

  if (!element) {
    alert(message);
    return;
  }

  element.textContent = message;
  element.classList.add('show');

  setTimeout(() => element.classList.remove('show'), 3000);
}

function isManager() {
  return ['owner', 'admin', 'coordinator'].includes(
    activeMembership?.role
  ) && activeMembership?.status === 'active';
}

/* =========================================================
   BASE DE DADOS LOCAL — FUNCIONAMENTO OFFLINE
   ========================================================= */

function openDB() {
  return new Promise((resolve, reject) => {
    const requestDB = indexedDB.open(DB_NAME, DB_VERSION);

    requestDB.onupgradeneeded = () => {
      const database = requestDB.result;

      if (!database.objectStoreNames.contains('plans')) {
        const store = database.createObjectStore('plans', {
          keyPath: 'id'
        });

        store.createIndex('updatedAt', 'updatedAt');
      }

      if (!database.objectStoreNames.contains('settings')) {
        database.createObjectStore('settings', {
          keyPath: 'key'
        });
      }

      if (!database.objectStoreNames.contains('resources')) {
        database.createObjectStore('resources', {
          keyPath: 'id'
        });
      }
    };

    requestDB.onsuccess = () => resolve(requestDB.result);
    requestDB.onerror = () => reject(requestDB.error);
  });
}

function store(name, mode = 'readonly') {
  return db.transaction(name, mode).objectStore(name);
}

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll(name) {
  return request(store(name).getAll());
}

async function put(name, value) {
  return request(store(name, 'readwrite').put(value));
}

async function remove(name, id) {
  return request(store(name, 'readwrite').delete(id));
}

async function loadSettings() {
  const saved = await request(store('settings').get('profile'));

  if (saved?.value) {
    profile = {
      ...profile,
      ...saved.value
    };
  }

  updateProfile();
}

function updateProfile() {
  if ($('#schoolLabel')) {
    $('#schoolLabel').textContent = profile.school || 'Minha escola';
  }

  if ($('#profileLabel')) {
    $('#profileLabel').textContent = profile.role || 'Professor';
  }

  if ($('#profileBtn')) {
    $('#profileBtn').textContent = (profile.name || 'JM')
      .split(/\s+/)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
}

/* =========================================================
   NAVEGAÇÃO
   ========================================================= */

async function setPage(page) {
  if (page === 'management' && !isManager()) {
    toast('Esta área está reservada à direção pedagógica.');
    return;
  }

  currentPage = page;

  document.querySelectorAll('.nav-item').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.page === page
    );
  });

  const names = {
    dashboard: 'Painel inicial',
    planner: 'Planificador',
    plans: 'Minhas planificações',
    library: 'Biblioteca pedagógica',
    management: 'Gestão pedagógica',
    about: 'Sobre a EduNexa'
  };

  if ($('#pageHeading')) {
    $('#pageHeading').textContent = names[page] || 'EduNexa';
  }

  $('#sidebar')?.classList.remove('open');

  await render();
}

async function render() {
  const root = $('#content');

  if (!root) return;

  if (currentPage === 'dashboard') return dashboard(root);
  if (currentPage === 'planner') return planner(root);
  if (currentPage === 'plans') return plansPage(root);
  if (currentPage === 'library') return library(root);
  if (currentPage === 'management') return management(root);
  if (currentPage === 'about') return about(root);
}

/* =========================================================
   PAINEL INICIAL
   ========================================================= */

async function dashboard(root) {
  const all = await getAll('plans');

  const recent = all
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 4);

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">O SEU ESPAÇO DE TRABALHO</span>
        <h1>Bom trabalho${profile.name
          ? ', ' + esc(profile.name.split(' ')[0])
          : ''}.</h1>
        <p class="sub">
          Organize o ensino, prepare as aulas e acompanhe o trabalho pedagógico.
        </p>
      </div>

      <button class="btn primary" id="newPlan">
        ＋ Nova planificação
      </button>
    </div>

    <div class="grid stats">
      <div class="card">
        <span class="stat-label">Planificações guardadas</span>
        <div class="stat-value">${all.length}</div>
        <span class="stat-foot">Neste dispositivo</span>
      </div>

      <div class="card">
        <span class="stat-label">Estado da ligação</span>
        <div class="stat-value" style="font-size:20px">
          ${navigator.onLine ? 'Online' : 'Offline'}
        </div>
        <span class="stat-foot">Acesso às funções locais</span>
      </div>

      <div class="card">
        <span class="stat-label">Biblioteca inicial</span>
        <div class="stat-value">${seedResources.length}</div>
        <span class="stat-foot">Guias pedagógicos</span>
      </div>
    </div>

    <div class="grid two-col">
      <div class="card">
        <div class="section-head">
          <h3>Planificações recentes</h3>
          <button class="btn" id="allPlans">Ver todas</button>
        </div>

        ${recent.length ? recent.map(plan => `
          <div class="quick" data-open-plan="${esc(plan.id)}">
            <div class="quick-icon">✎</div>
            <div style="flex:1">
              <strong>${esc(plan.topic)}</strong>
              <small>${esc(plan.grade)} · ${esc(plan.subject)}</small>
            </div>
            <span class="tag">${date(plan.updatedAt)}</span>
          </div>
        `).join('') : `
          <div class="empty">
            Ainda não existem planificações.
            <br>Crie a primeira para começar.
          </div>
        `}
      </div>

      <div class="card">
        <h3>Acesso rápido</h3>

        <button class="quick" id="quickPlanner">
          <span class="quick-icon">＋</span>
          <span>
            <strong>Criar uma planificação</strong>
            <small>Preparar uma nova aula</small>
          </span>
        </button>

        <button class="quick" id="quickLibrary">
          <span class="quick-icon">▣</span>
          <span>
            <strong>Consultar biblioteca</strong>
            <small>Explorar orientações pedagógicas</small>
          </span>
        </button>

        ${isManager() ? `
          <button class="quick" id="quickManagement">
            <span class="quick-icon">▤</span>
            <span>
              <strong>Gestão pedagógica</strong>
              <small>Acompanhar a escola</small>
            </span>
          </button>
        ` : ''}

        <div class="notice">
          Os planos são guardados localmente. Quando existir internet,
          poderá submetê-los à direção da escola.
        </div>
      </div>
    </div>
  `;

  $('#newPlan').onclick = $('#quickPlanner').onclick =
    () => setPage('planner');

  $('#allPlans').onclick = () => setPage('plans');
  $('#quickLibrary').onclick = () => setPage('library');

  if ($('#quickManagement')) {
    $('#quickManagement').onclick = () => setPage('management');
  }

  root.querySelectorAll('[data-open-plan]').forEach(element => {
    element.onclick = async () => {
      await setPage('plans');
      await viewPlan(element.dataset.openPlan);
    };
  });
}

/* =========================================================
   PLANIFICADOR
   ========================================================= */

function planner(root) {
  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">PREPARAÇÃO PEDAGÓGICA</span>
        <h1>Planificador de aulas</h1>
        <p class="sub">
          Organize os elementos essenciais da sua aula.
        </p>
      </div>
    </div>

    <div class="card">
      <form id="planForm">
        <div class="form-grid">

          <div class="field">
            <label for="country">País / sistema educativo</label>
            <select id="country">
              <option>Angola</option>
            </select>
          </div>

          <div class="field">
            <label for="level">Nível de ensino</label>
            <select id="level">
              <option>Educação pré-escolar</option>
              <option selected>Ensino Primário</option>
              <option>Ensino Secundário – I ciclo</option>
            </select>
          </div>

          <div class="field">
            <label for="grade">Classe / grupo</label>
            <select id="grade">
              <option>Creche</option>
              <option>Jardim de infância</option>
              <option>Iniciação</option>
              <option selected>1.ª classe</option>
              <option>2.ª classe</option>
              <option>3.ª classe</option>
              <option>4.ª classe</option>
              <option>5.ª classe</option>
              <option>6.ª classe</option>
              <option>7.ª classe</option>
              <option>8.ª classe</option>
              <option>9.ª classe</option>
            </select>
          </div>

          <div class="field">
            <label for="subject">Disciplina / área</label>
            <input id="subject" required placeholder="Ex.: Estudo do Meio">
          </div>

          <div class="field full">
            <label for="topic">Tema / conteúdo</label>
            <input id="topic" required placeholder="Ex.: O meu corpo">
          </div>

          <div class="field">
            <label for="duration">Duração</label>
            <select id="duration">
              <option>30 minutos</option>
              <option selected>45 minutos</option>
              <option>60 minutos</option>
              <option>90 minutos</option>
            </select>
          </div>

          <div class="field">
            <label for="date">Data da aula</label>
            <input id="date" type="date">
          </div>

          <div class="field full">
            <label for="objective">Objetivos de aprendizagem</label>
            <textarea id="objective" placeholder="O que se espera que os alunos aprendam?"></textarea>
          </div>

          <div class="field">
            <label for="methods">Métodos e estratégias</label>
            <textarea id="methods" placeholder="Ex.: observação, demonstração..."></textarea>
          </div>

          <div class="field">
            <label for="resources">Meios de ensino</label>
            <textarea id="resources" placeholder="Ex.: quadro, cartazes..."></textarea>
          </div>

          <div class="field full">
            <label for="activities">Atividades / desenvolvimento da aula</label>
            <textarea id="activities" placeholder="Motivação, desenvolvimento e consolidação..."></textarea>
          </div>

          <div class="field full">
            <label for="evaluation">Avaliação das aprendizagens</label>
            <textarea id="evaluation" placeholder="Como verificará a aprendizagem?"></textarea>
          </div>

        </div>

        <div class="form-actions">
          <button type="reset" class="btn">Limpar</button>
          <button class="btn primary" type="submit">
            Guardar planificação
          </button>
        </div>
      </form>
    </div>
  `;

  $('#level').onchange = () => {
    const level = $('#level').value;

    const grades = level.includes('pré-escolar')
      ? ['Creche', 'Jardim de infância', 'Iniciação']
      : level.includes('Primário')
        ? ['1.ª classe', '2.ª classe', '3.ª classe', '4.ª classe', '5.ª classe', '6.ª classe']
        : ['7.ª classe', '8.ª classe', '9.ª classe'];

    $('#grade').innerHTML = grades
      .map(value => `<option>${value}</option>`)
      .join('');
  };

  $('#planForm').onsubmit = async event => {
    event.preventDefault();

    const plan = {
      id: crypto.randomUUID(),
      country: $('#country').value,
      level: $('#level').value,
      grade: $('#grade').value,
      subject: $('#subject').value.trim(),
      topic: $('#topic').value.trim(),
      duration: $('#duration').value,
      date: $('#date').value,
      objective: $('#objective').value.trim(),
      methods: $('#methods').value.trim(),
      resources: $('#resources').value.trim(),
      activities: $('#activities').value.trim(),
      evaluation: $('#evaluation').value.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncStatus: 'local',
      remoteId: null
    };

    await put('plans', plan);

    toast('Planificação guardada neste dispositivo.');

    await setPage('plans');
  };
}

/* =========================================================
   PLANIFICAÇÕES DO PROFESSOR
   ========================================================= */

async function plansPage(root) {
  const all = (await getAll('plans'))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">ARQUIVO DO PROFESSOR</span>
        <h1>Minhas planificações</h1>
        <p class="sub">
          Consulte os seus planos e acompanhe a revisão da direção.
        </p>
      </div>

      <button class="btn primary" id="addPlan">
        ＋ Nova planificação
      </button>
    </div>

    <div class="card">
      ${all.length ? `
        <div class="table-wrap">
          <table class="plans-table">
            <thead>
              <tr>
                <th>TEMA</th>
                <th>CLASSE</th>
                <th>DISCIPLINA</th>
                <th>ATUALIZADO</th>
                <th>ESTADO</th>
                <th>AÇÕES</th>
              </tr>
            </thead>

            <tbody>
              ${all.map(plan => `
                <tr>
                  <td><strong>${esc(plan.topic)}</strong></td>
                  <td>${esc(plan.grade)}</td>
                  <td>${esc(plan.subject)}</td>
                  <td>${date(plan.updatedAt)}</td>
                  <td>
                    <span class="tag">
                      ${plan.remoteId
                        ? esc(plan.status || 'Submetido')
                        : 'Neste dispositivo'}
                    </span>
                  </td>
                  <td>
                    <button class="btn" data-view="${esc(plan.id)}">
                      Abrir
                    </button>

                    ${!plan.remoteId ? `
                      <button class="btn" data-submit="${esc(plan.id)}">
                        Submeter
                      </button>
                    ` : ''}

                    <button class="btn" data-delete="${esc(plan.id)}">
                      Eliminar
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty">
          Ainda não existem planificações guardadas.
        </div>
      `}
    </div>

    <div id="planDetail"></div>

    <div class="card" style="margin-top:18px">
      <h3>Associação à escola</h3>
      <p class="sub">
        Para submeter planos à direção, precisa de estar associado
        a uma escola com aprovação da respetiva gestão.
      </p>

      ${activeMembership?.status === 'active'
        ? `<div class="notice">Escola associada: ${esc(profile.school)}</div>`
        : activeMembership?.status === 'pending'
          ? `<div class="notice">O seu pedido de associação está pendente de aprovação.</div>`
          : `
            <div class="field">
              <label for="schoolSearch">Procurar escola</label>
              <input id="schoolSearch" placeholder="Escreva o nome da escola">
            </div>

            <button class="btn primary" id="searchSchools">
              Procurar escolas
            </button>

            <div id="schoolResults"></div>
          `}
    </div>
  `;

  $('#addPlan').onclick = () => setPage('planner');

  root.querySelectorAll('[data-view]').forEach(button => {
    button.onclick = () => viewPlan(button.dataset.view);
  });

  root.querySelectorAll('[data-submit]').forEach(button => {
    button.onclick = () => submitPlan(button.dataset.submit);
  });

  root.querySelectorAll('[data-delete]').forEach(button => {
    button.onclick = async () => {
      if (!confirm('Eliminar esta planificação deste dispositivo?')) return;

      await remove('plans', button.dataset.delete);

      toast('Planificação eliminada.');

      await plansPage(root);
    };
  });

  if ($('#searchSchools')) {
    $('#searchSchools').onclick = searchSchools;
  }

  if (navigator.onLine && currentUser) {
    loadRemotePlans().catch(error => {
      console.error('Erro ao carregar planos online:', error);
    });
  }
}

/* =========================================================
   DETALHES DE UMA PLANIFICAÇÃO
   ========================================================= */

async function viewPlan(id) {
  const plan = await request(store('plans').get(id));

  if (!plan) return;

  const detail = $('#planDetail');

  if (!detail) return;

  detail.innerHTML = `
    <div clas
