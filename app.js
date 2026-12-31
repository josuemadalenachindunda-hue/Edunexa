
/* =========================================================
   EDUNEXA — APLICAÇÃO PRINCIPAL
   Versão reconstruída
   Angola | Online e offline
   ========================================================= */

'use strict';

/* =========================================================
   1. CONFIGURAÇÃO
   ========================================================= */

const SUPABASE_URL = 'https://rcasluwylfkjxnasrisi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_15HVjxmCRbUvlpz_DnpigQ_M2DI816C';

const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

const DB_NAME = 'edunexa-local';
const DB_VERSION = 1;

let db = null;
let currentPage = 'dashboard';
let currentUser = null;
let appStarted = false;
let activeMembership = null;
let activeSchoolId = null;
let accountRole = 'teacher';
let editingPlanId = null;
let remotePlans = [];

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
   2. FUNÇÕES GERAIS
   ========================================================= */

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function date(value) {
  if (!value) return '—';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return '—';

  return parsed.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function makeId() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return 'plan-' + Date.now() + '-' +
    Math.random().toString(16).slice(2);
}

function toast(message) {
  const element = $('#toast');

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.classList.add('show');

  window.setTimeout(() => {
    element.classList.remove('show');
  }, 3000);
}

function isOnline() {
  return navigator.onLine;
}

function isManager() {
  return Boolean(
    activeMembership &&
    activeMembership.status === 'active' &&
    ['owner', 'admin', 'coordinator'].includes(
      activeMembership.role
    )
  );
}

function showError(message) {
  console.error(message);
  toast(message);
}

/* =========================================================
   3. BASE DE DADOS LOCAL — INDEXEDDB
   ========================================================= */

function openDB() {
  return new Promise((resolve, reject) => {
    const requestDB = indexedDB.open(DB_NAME, DB_VERSION);

    requestDB.onupgradeneeded = event => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains('plans')) {
        const plans = database.createObjectStore('plans', {
          keyPath: 'id'
        });

        plans.createIndex('updatedAt', 'updatedAt');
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

    requestDB.onsuccess = () => {
      resolve(requestDB.result);
    };

    requestDB.onerror = () => {
      reject(requestDB.error);
    };

    requestDB.onblocked = () => {
      reject(new Error(
        'A base de dados local está bloqueada por outra janela.'
      ));
    };
  });
}

function store(name, mode = 'readonly') {
  if (!db) {
    throw new Error('A base de dados local ainda não foi aberta.');
  }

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
  const saved = await request(
    store('settings').get('profile')
  );

  if (saved && saved.value) {
    profile = {
      ...profile,
      ...saved.value
    };
  }

  updateProfile();
}

async function saveSettings() {
  await put('settings', {
    key: 'profile',
    value: profile
  });
}

/* =========================================================
   4. PERFIL E ESTADO DA LIGAÇÃO
   ========================================================= */

function updateProfile() {
  const schoolLabel = $('#schoolLabel');
  const profileLabel = $('#profileLabel');
  const profileBtn = $('#profileBtn');

  if (schoolLabel) {
    schoolLabel.textContent = profile.school || 'Minha escola';
  }

  if (profileLabel) {
    profileLabel.textContent = profile.role || 'Professor';
  }

  if (profileBtn) {
    profileBtn.textContent = (profile.name || 'JM')
      .split(/\s+/)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
}

function connection() {
  const online = isOnline();

  const text = $('#connectionText');
  const dot = $('#connectionDot');
  const pill = $('#statusPill');

  if (text) {
    text.textContent = online
      ? 'Ligação disponível'
      : 'Sem internet · modo local';
  }

  if (dot && dot.parentElement) {
    dot.parentElement.classList.toggle('online', online);
  }

  if (pill) {
    pill.textContent = online
      ? '● Ligação disponível'
      : '● Modo offline';
  }
}

window.addEventListener('online', () => {
  connection();
  toast('Ligação à internet restabelecida.');

  if (currentUser) {
    loadRemotePlans().catch(console.error);
  }
});

window.addEventListener('offline', () => {
  connection();
  toast('A EduNexa continua disponível em modo local.');
});

/* =========================================================
   5. NAVEGAÇÃO
   ========================================================= */

async function setPage(page) {
  const allowedPages = [
    'dashboard',
    'planner',
    'plans',
    'library',
    'management',
    'about'
  ];

  if (!allowedPages.includes(page)) return;

  if (page === 'management' && !isManager()) {
    toast('Esta área está reservada à gestão da escola.');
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
    $('#pageHeading').textContent = names[page];
  }

  $('#sidebar')?.classList.remove('open');

  await render();
}

async function render() {
  const root = $('#content');

  if (!root) return;

  try {
    if (currentPage === 'dashboard') {
      await dashboard(root);
    } else if (currentPage === 'planner') {
      await planner(root);
    } else if (currentPage === 'plans') {
      await plansPage(root);
    } else if (currentPage === 'library') {
      library(root);
    } else if (currentPage === 'management') {
      await management(root);
    } else if (currentPage === 'about') {
      about(root);
    }
  } catch (error) {
    console.error('Erro ao apresentar a página:', error);

    root.innerHTML = `
      <div class="card">
        <h2>Não foi possível abrir esta página.</h2>
        <p>${esc(error.message)}</p>
        <button class="btn primary" id="retryPage">
          Tentar novamente
        </button>
      </div>
    `;

    $('#retryPage').onclick = render;
  }
}

/* =========================================================
   6. PAINEL INICIAL
   ========================================================= */

async function dashboard(root) {
  const all = (await getAll('plans'))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const recent = all.slice(0, 4);

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">O SEU ESPAÇO DE TRABALHO</span>
        <h1>Bom trabalho${profile.name
          ? ', ' + esc(profile.name.split(' ')[0])
          : ''}.</h1>
        <p class="sub">
          Organize o ensino, prepare as aulas e acompanhe o
          trabalho pedagógico.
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
        <span class="stat-foot">Disponíveis neste dispositivo</span>
      </div>

      <div class="card">
        <span class="stat-label">Estado da ligação</span>
        <div class="stat-value" style="font-size:20px">
          ${isOnline() ? 'Online' : 'Offline'}
        </div>
        <span class="stat-foot">
          As funções locais continuam disponíveis
        </span>
      </div>

      <div class="card">
        <span class="stat-label">Biblioteca inicial</span>
        <div class="stat-value">${seedResources.length}</div>
        <span class="stat-foot">Guias pedagógicos de referência</span>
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
              <small>
                ${esc(plan.grade)} · ${esc(plan.subject)}
              </small>
            </div>
            <span class="tag">${date(plan.updatedAt)}</span>
          </div>
        `).join('') : `
          <div class="empty">
            Ainda não existem planificações.<br>
            Crie a primeira para começar.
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

        <div class="notice">
          Os planos são guardados localmente.
          A sincronização com a escola depende da ligação
          e da associação a uma instituição.
        </div>
      </div>
    </div>
  `;

  $('#newPlan').onclick = () => {
    editingPlanId = null;
    setPage('planner');
  };

  $('#quickPlanner').onclick = () => {
    editingPlanId = null;
    setPage('planner');
  };

  $('#allPlans').onclick = () => setPage('plans');
  $('#quickLibrary').onclick = () => setPage('library');

  root.querySelectorAll('[data-open-plan]').forEach(element => {
    element.onclick = async () => {
      await setPage('plans');
      await viewPlan(element.dataset.openPlan);
    };
  });
}

/* =========================================================
   7. PLANIFICADOR DE AULAS
   ========================================================= */

async function planner(root) {
  const editing = editingPlanId
    ? await request(store('plans').get(editingPlanId))
    : null;

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">PREPARAÇÃO PEDAGÓGICA</span>
        <h1>${editing ? 'Editar planificação' : 'Planificador de aulas'}</h1>
        <p class="sub">
          Preencha os elementos essenciais da sua aula.
          O plano será guardado neste dispositivo.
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
              <option>Ensino Primário</option>
              <option>Ensino Secundário – I ciclo</option>
            </select>
          </div>

          <div class="field">
            <label for="grade">Classe / grupo</label>
            <select id="grade"></select>
          </div>

          <div class="field">
            <label for="subject">Disciplina / área</label>
            <input id="subject" required
              placeholder="Ex.: Estudo do Meio">
          </div>

          <div class="field full">
            <label for="topic">Tema / conteúdo</label>
            <input id="topic" required
              placeholder="Ex.: O meu corpo">
          </div>

          <div class="field">
            <label for="duration">Duração</label>
            <select id="duration">
              <option>30 minutos</option>
              <option>45 minutos</option>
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
            <textarea id="objective"
              placeholder="O que se espera que os alunos saibam ou consigam fazer?"></textarea>
          </div>

          <div class="field">
            <label for="methods">Métodos e estratégias</label>
            <textarea id="methods"
              placeholder="Ex.: observação, elaboração conjunta, demonstração"></textarea>
          </div>

          <div class="field">
            <label for="resources">Meios de ensino</label>
            <textarea id="resources"
              placeholder="Ex.: quadro, cartazes, objetos concretos"></textarea>
          </div>

          <div class="field full">
            <label for="activities">
              Atividades / desenvolvimento da aula
            </label>
            <textarea id="activities"
              placeholder="Motivação, desenvolvimento, consolidação e avaliação..."></textarea>
          </div>

          <div class="field full">
            <label for="evaluation">
              Avaliação das aprendizagens
            </label>
            <textarea id="evaluation"
              placeholder="Como verificará se os objetivos foram alcançados?"></textarea>
          </div>

        </div>

        <div class="form-actions">
          <button type="button" class="btn" id="cancelPlan">
            Cancelar
          </button>

          <button class="btn primary" type="submit">
            Guardar planificação
          </button>
        </div>
      </form>
    </div>
  `;

  const level = $('#level');
  const grade = $('#grade');

  function updateGrades(selected = '') {
    let values;

    if (level.value.includes('pré-escolar')) {
      values = ['Creche', 'Jardim de infância', 'Iniciação'];
    } else if (level.value.includes('Primário')) {
      values = [
        '1.ª classe',
        '2.ª classe',
        '3.ª classe',
        '4.ª classe',
        '5.ª classe',
        '6.ª classe'
      ];
    } else {
      values = ['7.ª classe', '8.ª classe', '9.ª classe'];
    }

    grade.innerHTML = values.map(value => `
      <option ${value === selected ? 'selected' : ''}>
        ${value}
      </option>
    `).join('');
  }

  level.onchange = () => updateGrades();

  if (editing) {
    level.value = editing.level;
  }

  updateGrades(editing?.grade || '');

  if (editing) {
    $('#country').value = editing.country || 'Angola';
    $('#subject').value = editing.subject || '';
    $('#topic').value = editing.topic || '';
    $('#duration').value = editing.duration || '45 minutos';
    $('#date').value = editing.date || '';
    $('#objective').value = editing.objective || '';
    $('#methods').value = editing.methods || '';
    $('#resources').value = editing.resources || '';
    $('#activities').value = editing.activities || '';
    $('#evaluation').value = editing.evaluation || '';
  }

  $('#cancelPlan').onclick = () => {
    editingPlanId = null;
    setPage('plans');
  };

  $('#planForm').onsubmit = async event => {
    event.preventDefault();

    const now = Date.now();

    const plan = {
      ...(editing || {}),
      id: editing?.id || makeId(),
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
      createdAt: editing?.createdAt || now,
      updatedAt: now,
      syncStatus: editing?.remoteId ? 'updated' : 'local',
      status: editing?.remoteId ? 'returned' : 'draft'
    };

    try {
      await put('plans', plan);

      if (plan.remoteId && isOnline() && currentUser) {
        await updateRemotePlan(plan);
      }

      editingPlanId = null;
      toast('Planificação guardada com sucesso.');
      await setPage('plans');

    } catch (error) {
      showError('Não foi possível guardar: ' + error.message);
    }
  };
}

/* =========================================================
   8. LISTA DE PLANIFICAÇÕES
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
          Consulte, edite, imprima e acompanhe os seus planos.
        </p>
      </div>
      "btn primary" id="newPlan">
        ＋ Nova planificação
      </button>
    </div>

    <div class="card">
      ${all.length ? `
        <div class="plan-list">
          ${all.map(plan => `
            <div class="quick">
              <div class="quick-icon">✎</div>

              <div style="flex:1">
                <strong>${esc(plan.topic || 'Sem título')}</strong>
                <small>
                  ${esc(plan.grade || '')} ·
                  ${esc(plan.subject || '')}
                </small>
                <small>
                  Atualizada em ${date(plan.updatedAt)}
                </small>
              </div>

              <span class="tag">
                ${esc(plan.status || 'draft')}
              </span>

              <button class="btn"
                data-view="${esc(plan.id)}">
                Abrir
              </button>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="empty">
          Ainda não existem planificações guardadas.
        </div>
      `}
    </div>
  `;

  $('#newPlan').onclick = () => {
    editingPlanId = null;
    setPage('planner');
  };

  root.querySelectorAll('[data-view]').forEach(button => {
    button.onclick = () => viewPlan(button.dataset.view);
  });
}

/* =========================================================
   9. VISUALIZAR UMA PLANIFICAÇÃO
   ========================================================= */

async function viewPlan(id) {
  const plan = await request(store('plans').get(id));

  if (!plan) {
    toast('Planificação não encontrada.');
    return;
  }

  currentPage = 'plans';

  const root = $('#content');

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">DETALHES DA AULA</span>
        <h1>${esc(plan.topic)}</h1>
        <p class="sub">
          ${esc(plan.grade)} · ${esc(plan.subject)}
        </p>
      </div>
    </div>

    <div class="card">
      <p><strong>Nível:</strong> ${esc(plan.level)}</p>
      <p><strong>Classe:</strong> ${esc(plan.grade)}</p>
      <p><strong>Disciplina:</strong> ${esc(plan.subject)}</p>
      <p><strong>Tema:</strong> ${esc(plan.topic)}</p>
      <p><strong>Duração:</strong> ${esc(plan.duration)}</p>
      <p><strong>Data:</strong> ${esc(plan.date)}</p>

      <hr>

      <h3>Objetivos</h3>
      <p>${esc(plan.objective || 'Não preenchido')}</p>

      <h3>Métodos e estratégias</h3>
      <p>${esc(plan.methods || 'Não preenchido')}</p>

      <h3>Meios de ensino</h3>
      <p>${esc(plan.resources || 'Não preenchido')}</p>

      <h3>Desenvolvimento da aula</h3>
      <p>${esc(plan.activities || 'Não preenchido')}</p>

      <h3>Avaliação</h3>
      <p>${esc(plan.evaluation || 'Não preenchido')}</p>

      <div class="form-actions">
        <button class="btn" id="backPlans">Voltar</button>
        <button class="btn primary" id="editPlan">Editar</button>
        <button class="btn" id="deletePlan">Eliminar</button>
      </div>
    </div>
  `;

  $('#backPlans').onclick = () => setPage('plans');

  $('#editPlan').onclick = () => {
    editingPlanId = id;
    setPage('planner');
  };

  $('#deletePlan').onclick = async () => {
    if (!confirm('Deseja eliminar esta planificação?')) return;

    await remove('plans', id);
    toast('Planificação eliminada.');
    setPage('plans');
  };
}

/* =========================================================
   10. BIBLIOTECA PEDAGÓGICA
   ========================================================= */

function library(root) {
  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">APOIO AO ENSINO</span>
        <h1>Biblioteca pedagógica</h1>
        <p class="sub">
          Consulte orientações e referências para preparar as aulas.
        </p>
      </div>
    </div>

    <div class="grid two-col">
      ${seedResources.map(resource => `
        <div class="card">
          <div class="quick-icon">${resource.symbol}</div>
          <span class="tag">${esc(resource.category)}</span>
          <h3>${esc(resource.title)}</h3>
          <p>${esc(resource.description)}</p>
        </div>
      `).join('')}
    </div>

    <div class="card">
      <h3>Livros e documentos angolanos</h3>
      <p>
        Esta área será preparada para disponibilizar documentos
        curriculares e livros do sistema de ensino angolano.
      </p>
      <p>
        Os documentos oficiais ainda não estão integrados nesta versão.
      </p>
    </div>

    <div class="card">
      <h3>Sugestões de conteúdo</h3>
      <p>
        Esta área será desenvolvida para consultar conteúdos
        pedagógicos disponíveis na internet.
      </p>
    </div>
  `;
}

/* =========================================================
   11. GESTÃO PEDAGÓGICA
   ========================================================= */

async function management(root) {
  if (!isManager()) {
    root.innerHTML = `
      <div class="card">
        <h2>Acesso reservado</h2>
        <p>Esta área está disponível para a gestão da escola.</p>
      </div>
    `;
    return;
  }

  if (!supabaseClient || !isOnline()) {
    root.innerHTML = `
      <div class="card">
        <h2>Gestão pedagógica</h2>
        <p>
          É necessária uma ligação à internet para consultar
          os planos submetidos à escola.
        </p>
      </div>
    `;
    return;
  }

  const { data, error } = await supabaseClient
    .from('lesson_plans')
    .select('*')
    .eq('school_id', activeSchoolId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  remotePlans = data || [];

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">DIREÇÃO DA ESCOLA</span>
        <h1>Gestão pedagógica</h1>
        <p class="sub">
          Consulte e acompanhe as planificações submetidas.
        </p>
      </div>
    </div>

    <div class="card">
      ${remotePlans.length ? remotePlans.map(plan => `
        <div class="quick">
          <div style="flex:1">
            <strong>${esc(plan.topic || plan.title)}</strong>
            <small>
              ${esc(plan.grade || '')} · ${esc(plan.subject || '')}
            </small>
            <small>Estado: ${esc(plan.status)}</small>
          </div>

          <button class="btn"
            data-review="${esc(plan.id)}">
            Analisar
          </button>
        </div>
      `).join('') : `
        <div class="empty">
          Ainda não existem planificações submetidas.
        </div>
      `}
    </div>
  `;

  root.querySelectorAll('[data-review]').forEach(button => {
    button.onclick = () => reviewPlan(button.dataset.review);
  });
}

async function reviewPlan(id) {
  const plan = remotePlans.find(item => item.id === id);

  if (!plan) return;

  const feedback = prompt(
    'Escreva uma observação para o professor:',
    plan.manager_feedback || ''
  );

  if (feedback === null) return;

  const status = prompt(
    'Indique o estado: approved, returned ou rejected',
    'returned'
  );

  if (!['approved', 'returned', 'rejected'].includes(status)) {
    toast('Estado inválido.');
    return;
  }

  const { error } = await supabaseClient
    .from('lesson_plans')
    .update({
      manager_feedback: feedback,
      status,
      reviewed_at: new Date().toISOString()
    })
    .eq('id', id);

  if (error) {
    showError(error.message);
    return;
  }

  toast('Análise registada.');
  await render();
}

/* =========================================================
   12. SOBRE A EDUNEXA
   ========================================================= */

function about(root) {
  root.innerHTML = `
    <div class="card">
      <span class="eyebrow">A NOSSA PLATAFORMA</span>
      <h1>EduNexa</h1>

      <p>
        Ensinar melhor, planificar com estrutura.
      </p>

      <p>
        A EduNexa é uma plataforma de apoio ao trabalho
        pedagógico de professores e direções escolares.
      </p>

      <p><strong>Mercado inicial:</strong> Angola</p>
      <p><strong>Plataformas:</strong> Web, Android e iOS</p>
      <p><strong>Conectividade:</strong> Online e offline</p>

      <hr>

      <p>
        <strong>Criador e fundador:</strong>
        Josué Madalena Chindunda
      </p>
    </div>
  `;
}

/* =========================================================
   13. ASSOCIAÇÃO À ESCOLA
   ========================================================= */

async function loadMembership() {
  if (!supabaseClient || !currentUser) return;

  const { data, error } = await supabaseClient
    .from('school_members')
    .select('*, schools(name)')
    .eq('user_id', currentUser.id)
    .eq('status', 'active');

  if (error) {
    console.error('Erro ao consultar associação:', error);
    return;
  }

  activeMembership = data && data.length ? data[0] : null;

  if (activeMembership) {
    activeSchoolId = activeMembership.school_id;
    profile.school = activeMembership.schools?.name || 'Minha escola';
    profile.role = activeMembership.role === 'teacher'
      ? 'Professor'
      : 'Gestão escolar';
  }

  updateProfile();
  await saveSettings();
}

async function requestSchoolAssociation() {
  if (!supabaseClient || !currentUser || !isOnline()) {
    toast('Entre na sua conta e ligue-se à internet.');
    return;
  }

  const schoolId = prompt('Introduza o identificador da escola:');

  if (!schoolId) return;

  const { error } = await supabaseClient
    .from('school_members')
    .insert({
      school_id: schoolId.trim(),
      user_id: currentUser.id,
      role: 'teacher',
      status: 'pending'
    });

  if (error) {
    showError(error.message);
    return;
  }

  toast('Pedido enviado para validação da escola.');
}

/* =========================================================
   14. SINCRONIZAÇÃO DE PLANIFICAÇÕES
   ========================================================= */

async function loadRemotePlans() {
  if (!supabaseClient || !currentUser || !isOnline()) return;

  await loadMembership();

  if (!activeSchoolId) return;

  const { data, error } = await supabaseClient
    .from('lesson_plans')
    .select('*')
    .eq('teacher_id', currentUser.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Erro ao sincronizar planos:', error);
    return;
  }

  remotePlans = data || [];
}

async function updateRemotePlan(plan) {
  if (!supabaseClient || !currentUser || !activeSchoolId) return;

  const { error } = await supabaseClient
    .from('lesson_plans')
    .update({
      topic: plan.topic,
      subject: plan.subject,
      grade: plan.grade,
      objectives: plan.objective,
      methodology: plan.methods,
      resources: plan.resources,
      content: plan.activities,
      assessment: plan.evaluation,
      updated_at: new Date().toISOString()
    })
    .eq('id', plan.remoteId)
    .eq('teacher_id', currentUser.id);

  if (error) throw error;
}

async function submitPlan(plan) {
  if (!supabaseClient || !currentUser || !activeSchoolId) {
    toast('Associe a sua conta a uma escola antes de submeter.');
    return;
  }

  const { data, error } = await supabaseClient
    .from('lesson_plans')
    .insert({
      school_id: activeSchoolId,
      teacher_id: currentUser.id,
      title: plan.topic,
      topic: plan.topic,
      subject: plan.subject,
      grade: plan.grade,
      objectives: plan.objective,
      methodology: plan.methods,
      resources: plan.resources,
      content: plan.activities,
      assessment: plan.evaluation,
      status: 'submitted',
      submitted_at: new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    showError(error.message);
    return;
  }

  plan.remoteId = data.id;
  plan.status = 'submitted';
  plan.syncStatus = 'synced';

  await put('plans', plan);

  toast('Planificação submetida à escola.');
}

/* =========================================================
   15. PERFIL
   ========================================================= */

function openProfile() {
  const name = prompt('Nome do professor:', profile.name || '');

  if (name === null) return;

  const school = prompt('Nome da escola:', profile.school || '');

  if (school === null) return;

  profile.name = name.trim();
  profile.school = school.trim() || 'Minha escola';

  saveSettings();
  updateProfile();
  render();

  toast('Perfil atualizado.');
}

/* =========================================================
   16. AUTENTICAÇÃO
   ========================================================= */

function showAuthScreen() {
  if ($('#authScreen')) return;

  const screen = document.createElement('div');
  screen.id = 'authScreen';
  screen.className = 'auth-screen';

  screen.innerHTML = `
    <div class="auth-card">
      <h1>EduNexa</h1>
      <p>Ensinar melhor, planificar com estrutura.</p>

      <div class="field">
        <label for="authName">Nome completo</label>
        <input id="authName" placeholder="O seu nome">
      </div>

      <div class="field">
        <label for="authEmail">E-mail</label>
        <input id="authEmail" type="email" placeholder="seu@email.com">
      </div>

      <div class="field">
        <label for="authPassword">Palavra-passe</label>
        <input id="authPassword" type="password">
      </div>

      <button class="btn primary" id="signIn">
        Entrar
      </button>

      <button class="btn" id="signUp">
        Criar conta
      </button>

      <button class="btn" id="offlineMode">
        Continuar em modo local
      </button>

      <p id="authMessage"></p>
    </div>
  `;

  document.body.appendChild(screen);

  $('#signIn').onclick = signIn;
  $('#signUp').onclick = signUp;

  $('#offlineMode').onclick = async () => {
    $('#authScreen').remove();
    document.body.classList.remove('auth-mode');
    currentUser = null;
    await startApp(null);
  };
}

async function signIn() {
  if (!supabaseClient || !isOnline()) {
    $('#authMessage').textContent =
      'A ligação à internet é necessária para entrar.';
    return;
  }

  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    $('#authMessage').textContent = error.message;
    return;
  }

  await startApp(data.user);
}

async function signUp() {
  if (!supabaseClient || !isOnline()) {
    $('#authMessage').textContent =
      'A ligação à internet é necessária para criar uma conta.';
    return;
  }

  const name = $('#authName').value.trim();
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;

  if (!name || !email || password.length < 6) {
    $('#authMessage').textContent =
      'Preencha o nome, o e-mail e uma palavra-passe com pelo menos 6 caracteres.';
    return;
  }

  const { error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
        account_type: 'teacher'
      }
    }
  });

  if (error) {
    $('#authMessage').textContent = error.message;
    return;
  }

  $('#authMessage').textContent =
    'Conta criada. Verifique o seu e-mail, se necessário, e depois entre.';
}

/* =========================================================
   17. INICIALIZAÇÃO DA APLICAÇÃO
   ========================================================= */

async function startApp(user) {
  currentUser = user || null;

  if (appStarted) return;
  appStarted = true;

  $('#authScreen')?.remove();
  document.body.classList.remove('auth-mode');

  try {
    if (!db) {
      db = await openDB();
      await loadSettings();
    }

    if (currentUser) {
      const metadata = currentUser.user_metadata || {};

      if (!profile.name) {
        profile.name = metadata.full_name || '';
      }

      await loadMembership();
      await loadRemotePlans();
    }

    updateProfile();
    connection();

    await render();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js')
        .catch(error => console.error(
          'Erro ao registar serviço offline:', error
        ));
    }

  } catch (error) {
    console.error('Erro ao iniciar EduNexa:', error);
    toast('Erro ao iniciar: ' + error.message);
    appStarted = false;
  }
}

/* =========================================================
   18. EVENTOS E ARRANQUE
   ========================================================= */

document.addEventListener('click', event => {
  const navButton = event.target.closest('.nav-item');

  if (navButton && navButton.dataset.page) {
    setPage(navButton.dataset.page);
  }
});

$('#profileBtn')?.addEventListener('click', openProfile);

window.addEventListener('online', connection);
window.addEventListener('offline', connection);

async function initializeEduNexa() {
  connection();

  if (!supabaseClient) {
    showAuthScreen();
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await startApp(data.session.user);
    } else {
      showAuthScreen();
    }

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.user && !appStarted) {
        startApp(session.user);
      }
    });

  } catch (error) {
    console.error('Erro na autenticação:', error);
    showAuthScreen();
  }
}

initializeEduNexa();
