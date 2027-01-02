
/* =====================================================
   EDUNEXA — APLICAÇÃO PRINCIPAL
   PARTE 1 DE 5
   Angola | Online e offline
   ===================================================== */

'use strict';

/* 1. CONFIGURAÇÃO */

const SUPABASE_URL =
  'https://rcasluwylfkjxnasrisi.supabase.co';

const SUPABASE_KEY =
  'sb_publishable_15HVjxmCRbUvlpz_DnpigQ_M2DI816C';

const supabaseClient = window.supabase
  ? window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    )
  : null;

const DB_NAME = 'edunexa-local';
const DB_VERSION = 1;

let db = null;
let currentPage = 'dashboard';
let currentUser = null;
let appStarted = false;
let activeMembership = null;
let activeSchoolId = null;
let editingPlanId = null;
let remotePlans = [];

let profile = {
  name: '',
  school: 'Minha escola',
  role: 'Professor'
};

const $ = selector =>
  document.querySelector(selector);

/* 2. RECURSOS INICIAIS */

const seedResources = [
  {
    id: 'r1',
    title: 'Planificação de aula',
    category: 'Planeamento',
    description:
      'Estrutura de identificação, objetivos, conteúdos, métodos, recursos e avaliação.',
    symbol: '✎'
  },
  {
    id: 'r2',
    title: 'Metodologias pedagógicas',
    category: 'Didática',
    description:
      'Estratégias de ensino, participação dos alunos e aprendizagem ativa.',
    symbol: '◈'
  },
  {
    id: 'r3',
    title: 'Avaliação das aprendizagens',
    category: 'Avaliação',
    description:
      'Instrumentos de avaliação diagnóstica, formativa e sumativa.',
    symbol: '✓'
  },
  {
    id: 'r4',
    title: 'Desenvolvimento infantil',
    category: 'Pré-escolar',
    description:
      'Referências para observar o desenvolvimento infantil.',
    symbol: '◎'
  },
  {
    id: 'r5',
    title: 'Gestão da sala de aula',
    category: 'Organização',
    description:
      'Rotinas e organização do ambiente de aprendizagem.',
    symbol: '▦'
  },
  {
    id: 'r6',
    title: 'Recursos didáticos',
    category: 'Materiais',
    description:
      'Ideias para utilizar cartazes, jogos e materiais locais.',
    symbol: '▣'
  }
];

/* 3. FUNÇÕES GERAIS */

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

  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }

  return parsed.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function makeId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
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

  setTimeout(() => {
    element.classList.remove('show');
  }, 3000);
}

function showError(message) {
  console.error(message);
  toast(message);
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

/* 4. BASE DE DADOS LOCAL */

function openDB() {
  return new Promise((resolve, reject) => {
    const requestDB = indexedDB.open(
      DB_NAME,
      DB_VERSION
    );

    requestDB.onupgradeneeded = event => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains('plans')) {
        const plans = database.createObjectStore(
          'plans',
          { keyPath: 'id' }
        );

        plans.createIndex(
          'updatedAt',
          'updatedAt'
        );
      }

      if (!database.objectStoreNames.contains('settings')) {
        database.createObjectStore(
          'settings',
          { keyPath: 'key' }
        );
      }

      if (!database.objectStoreNames.contains('resources')) {
        database.createObjectStore(
          'resources',
          { keyPath: 'id' }
        );
      }
    };

    requestDB.onsuccess = () => {
      resolve(requestDB.result);
    };

    requestDB.onerror = () => {
      reject(requestDB.error);
    };

    requestDB.onblocked = () => {
      reject(
        new Error('A base de dados local está bloqueada.')
      );
    };
  });
}

function store(name, mode = 'readonly') {
  if (!db) {
    throw new Error(
      'A base de dados local ainda não foi aberta.'
    );
  }

  return db.transaction(name, mode)
    .objectStore(name);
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
  return request(
    store(name, 'readwrite').put(value)
  );
}

async function remove(name, id) {
  return request(
    store(name, 'readwrite').delete(id)
  );
}

/* 5. CONFIGURAÇÕES DO PERFIL */

async function loadSettings() {
  const saved = await request(
    store('settings').get('profile')
  );

  if (saved?.value) {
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
/* =====================================================
   EDUNEXA — PARTE 2 DE 5
   PERFIL, LIGAÇÃO E NAVEGAÇÃO
   ===================================================== */

/* 6. ATUALIZAÇÃO DO PERFIL */

function updateProfile() {
  const schoolLabel = $('#schoolLabel');
  const profileLabel = $('#profileLabel');
  const profileBtn = $('#profileBtn');

  if (schoolLabel) {
    schoolLabel.textContent =
      profile.school || 'Minha escola';
  }

  if (profileLabel) {
    profileLabel.textContent =
      profile.role || 'Professor';
  }

  if (profileBtn) {
    profileBtn.textContent =
      (profile.name || 'JM')
        .split(/\s+/)
        .map(part => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
  }
}

/* 7. ESTADO DA LIGAÇÃO */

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

  if (dot?.parentElement) {
    dot.parentElement.classList.toggle(
      'online',
      online
    );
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

/* 8. NAVEGAÇÃO */

async function setPage(page) {
  const allowedPages = [
    'dashboard',
    'planner',
    'plans',
    'library',
    'management',
    'about',
    'profile'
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
    about: 'Sobre a EduNexa',
    profile: 'Meu perfil'
  };

  const heading = $('#pageHeading');

  if (heading) {
    heading.textContent = names[page];
  }

  $('#sidebar')?.classList.remove('open');

  await render();
}

/* 9. APRESENTAÇÃO DAS PÁGINAS */

async function render() {
  const root = $('#content');

  if (!root) {
    console.error('Elemento #content não encontrado.');
    return;
  }

  try {
    if (currentPage === 'dashboard') {
      await dashboard(root);
    } else if (currentPage === 'planner') {
      await planner(root);
    } else if (currentPage === 'plans') {
      await plansPage(root);
    } else if (currentPage === 'library') {
      libraryPage(root);
    } else if (currentPage === 'management') {
      await management(root);
       } else if (currentPage === 'about') {
  about(root);
} else if (currentPage === 'profile') {
  await profilePage(root);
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

/* 10. PAINEL INICIAL */

async function dashboard(root) {
  const all = (await getAll('plans'))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const recent = all.slice(0, 4);

  root.innerHTML = `
    <div class="welcome">
      <div>
        <span class="eyebrow">
          O SEU ESPAÇO DE TRABALHO
        </span>

        <h1>
          Bom trabalho${profile.name
            ? ', ' + esc(profile.name.split(' ')[0])
            : ''}.
        </h1>

        <p class="sub">
          Organize o ensino, prepare as aulas e acompanhe
          o trabalho pedagógico.
        </p>
      </div>

      <button class="btn primary" id="newPlan">
        ＋ Nova planificação
      </button>
    </div>

    <div class="grid stats">
      <div class="card">
        <span class="stat-label">
          Planificações guardadas
        </span>
        <div class="stat-value">${all.length}</div>
        <span class="stat-foot">
          Disponíveis neste dispositivo
        </span>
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
        <span class="stat-foot">
          Guias pedagógicos de referência
        </span>
      </div>
    </div>

    <div class="grid two-col">
      <div class="card">
        <div class="section-head">
          <h3>Planificações recentes</h3>
          <button class="btn" id="allPlans">
            Ver todas
          </button>
        </div>

        ${recent.length ? recent.map(plan => `
          <div class="quick"
            data-open-plan="${esc(plan.id)}">

            <div class="quick-icon">✎</div>

            <div style="flex:1">
              <strong>${esc(plan.topic || 'Sem título')}</strong>
              <small>
                ${esc(plan.grade || '')} ·
                ${esc(plan.subject || '')}
              </small>
            </div>

            <span class="tag">
              ${date(plan.updatedAt)}
            </span>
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
// ==========================================
// EDUNEXA — PARTE 3 DE 5
// PLANIFICAÇÃO E MINHAS PLANIFICAÇÕES
// ==========================================

async function planner(root) {
  const plans = await getAll('plans');

  root.innerHTML = `
    <section class="welcome">
      <h2>Planificar aula</h2>
      <p>Preencha os dados para organizar a sua aula.</p>
    </section>

    <section class="card">
      <form id="planForm">

        <div class="field">
          <label for="planTitle">Tema da aula</label>
          <input id="planTitle" required
            placeholder="Ex.: Os seres vivos">
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="planLevel">Nível de ensino</label>
            <select id="planLevel" required>
              <option value="">Selecione</option>
              <option>Creche</option>
              <option>Iniciação</option>
              <option>Ensino Primário</option>
              <option>1.º Ciclo</option>
            </select>
          </div>

          <div class="field">
            <label for="planGrade">Classe</label>
            <input id="planGrade"
              placeholder="Ex.: 3.ª classe">
          </div>
        </div>

        <div class="field">
          <label for="planSubject">Disciplina</label>
          <input id="planSubject" required
            placeholder="Nome da disciplina">
        </div>

        <div class="field">
          <label for="planObjectives">Objectivos</label>
          <textarea id="planObjectives" required
            placeholder="O que os alunos deverão aprender?"></textarea>
        </div>

        <div class="field">
          <label for="planContent">Conteúdos</label>
          <textarea id="planContent"
            placeholder="Conteúdos a desenvolver"></textarea>
        </div>

        <div class="field">
          <label for="planMethodology">Metodologia</label>
          <textarea id="planMethodology"
            placeholder="Como será conduzida a aula?"></textarea>
        </div>

        <div class="field">
          <label for="planResources">Recursos didácticos</label>
          <textarea id="planResources"
            placeholder="Materiais necessários"></textarea>
        </div>

        <div class="field">
          <label for="planAssessment">Avaliação</label>
          <textarea id="planAssessment"
            placeholder="Como será avaliada a aprendizagem?"></textarea>
        </div>

        <div class="form-actions">
          <button type="submit" class="primary">
            Guardar planificação
          </button>
        </div>

      </form>
    </section>
  `;

  $('#planForm').addEventListener('submit', async event => {
    event.preventDefault();

    const plan = {
      id: makeId(),
      title: $('#planTitle').value.trim(),
      level: $('#planLevel').value,
      grade: $('#planGrade').value.trim(),
      subject: $('#planSubject').value.trim(),
      objectives: $('#planObjectives').value.trim(),
      content: $('#planContent').value.trim(),
      methodology: $('#planMethodology').value.trim(),
      resources: $('#planResources').value.trim(),
      assessment: $('#planAssessment').value.trim(),
      status: 'draft',
      createdAt: new Date().toISOString()
    };

    try {
      await put('plans', plan);
      toast('Planificação guardada com sucesso.');
      setPage('plans');
    } catch (error) {
      showError('Não foi possível guardar a planificação.');
      console.error(error);
    }
  });
}

async function plansPage(root) {
  const plans = await getAll('plans');

  root.innerHTML = `
    <section class="welcome">
      <h2>Minhas planificações</h2>
      <p>Consulte as planificações que guardou.</p>
    </section>

    <section class="card">
      <button id="newPlanBtn" class="primary">
        + Nova planificação
      </button>
    </section>

    <section class="grid">
      ${
        plans.length
          ? plans.map(plan => `
              <article class="card">
                <h3>${esc(plan.title || 'Sem título')}</h3>
                <p>${esc(plan.subject || 'Sem disciplina')}</p>
                <p>${esc(plan.level || '')} ${esc(plan.grade || '')}</p>
                <span class="tag">
                  ${esc(plan.status || 'draft')}
                </span>
              </article>
            `).join('')
          : `
            <article class="card empty">
              <p>Ainda não existem planificações guardadas.</p>
            </article>
          `
      }
    </section>
  `;

  $('#newPlanBtn').addEventListener('click', () => {
    setPage('planner');
  });
}
// ==========================================
// EDUNEXA — PARTE 4 DE 5
// BIBLIOTECA E GESTÃO PEDAGÓGICA
// ==========================================

async function libraryPage(root) {
  const resources = await getAll('resources');

  root.innerHTML = `
    <section class="welcome">
      <h2>Biblioteca pedagógica</h2>
      <p>Explore materiais de apoio ao ensino e à aprendizagem.</p>
    </section>

    <section class="card">
      <h3>Sugestão de conteúdo</h3>
      <p>Quando estiver ligado à internet, poderá pesquisar novos conteúdos pedagógicos.</p>
      <p class="tag">Disponível com internet</p>
    </section>

    <section class="card">
      <h3>Livros angolanos</h3>
      <p>Espaço destinado aos livros e materiais escolares de Angola.</p>
      <p class="tag">Consulta offline após transferência</p>
    </section>

    <section class="welcome">
      <h3>Materiais disponíveis</h3>
    </section>

    <section class="grid">
      ${
        resources.length
          ? resources.map(resource => `
              <article class="card">
                <h3>${esc(resource.title || 'Material pedagógico')}</h3>
                <p>${esc(resource.description || '')}</p>
                <span class="tag">${esc(resource.category || 'Pedagogia')}</span>
              </article>
            `).join('')
          : `
            <article class="card empty">
              <p>A biblioteca ainda não possui materiais.</p>
            </article>
          `
      }
    </section>
  `;
}

async function managementPage(root) {
  root.innerHTML = `
    <section class="welcome">
      <h2>Gestão pedagógica</h2>
      <p>Acompanhe o trabalho pedagógico da escola.</p>
    </section>

    <section class="card">
      <h3>Área de gestão</h3>
      <p>Esta área será utilizada pela direcção pedagógica para acompanhar as planificações dos professores.</p>
      <p class="tag">Área em desenvolvimento</p>
    </section>

    <section class="card">
      <h3>Revisão de planificações</h3>
      <p>O acompanhamento, a devolução com observações e a aprovação das planificações serão integrados nesta área.</p>
    </section>
  `;
}

// ==========================================
// PERFIL DO UTILIZADOR
// ==========================================

async function profilePage(root) {
  root.innerHTML = `
    <section class="welcome">
      <h2>Meu perfil</h2>
      <p>Consulte e actualize os seus dados.</p>
    </section>

    <section class="card">
      <form id="profileForm">

        <div class="field">
          <label for="profileName">Nome completo</label>
          <input id="profileName"
            value="${esc(profile.name || '')}"
            required>
        </div>

        <div class="field">
          <label for="profileSchool">Escola</label>
          <input id="profileSchool"
            value="${esc(profile.school || '')}">
        </div>

        <div class="field">
          <label for="profileRole">Tipo de conta</label>
          <select id="profileRole">
            <option value="Professor"
              ${profile.role === 'Professor' ? 'selected' : ''}>
              Professor
            </option>
            <option value="Direcção pedagógica"
              ${profile.role === 'Direcção pedagógica' ? 'selected' : ''}>
              Direcção pedagógica
            </option>
          </select>
        </div>

        <button type="submit" class="primary">
          Guardar alterações
        </button>

      </form>
    </section>
  `;

  $('#profileForm').addEventListener('submit', async event => {
    event.preventDefault();

    profile.name = $('#profileName').value.trim();
    profile.school = $('#profileSchool').value.trim();
    profile.role = $('#profileRole').value;

    try {
      await saveSettings();
      updateProfile();
      toast('Perfil actualizado com sucesso.');
      render();
    } catch (error) {
      showError('Não foi possível actualizar o perfil.');
      console.error(error);
    }
  });
}
// ==========================================
// EDUNEXA — PARTE 5 DE 5
// INICIALIZAÇÃO E AUTENTICAÇÃO
// ==========================================

async function startApp(user) {
  if (!user) return;

  currentUser = user;

  if (appStarted) return;
  appStarted = true;

  document.getElementById('authScreen')?.remove();
  document.body.classList.remove('auth-mode');

try {
  if (!db) {
    db = await openDB();
    await loadSettings();

    const existingResources = await getAll('resources');

    if (existingResources.length === 0) {
      for (const resource of seedResources) {
        await put('resources', resource);
      }
    }
  }

    const metadata = user.user_metadata || {};

    if (!profile.name) {
      profile.name = metadata.full_name || '';
    }

    updateProfile();
    connection();
    await render();

  } catch (error) {
    appStarted = false;
    console.error('Erro ao iniciar a EduNexa:', error);
    showError('Erro ao iniciar: ' + error.message);
  }
}


async function initEduNexa() {
  const root = document.getElementById('content');

  try {
    if (!supabaseClient) {
      throw new Error('Cliente Supabase não encontrado.');
    }

    root.innerHTML = `
      <section class="welcome">
        <h2>Bem-vindo à EduNexa</h2>
        <p>Entre na sua conta para continuar.</p>
      </section>

      <section class="card">
        <form id="loginForm">
          <div class="field">
            <label for="loginEmail">Email</label>
            <input id="loginEmail" type="email"
              required placeholder="O seu email">
          </div>

          <div class="field">
            <label for="loginPassword">Palavra-passe</label>
            <input id="loginPassword" type="password"
              required placeholder="A sua palavra-passe">
          </div>

          <button class="primary" type="submit">
            Entrar
          </button>

          <button class="btn" type="button" id="registerBtn">
            Criar conta
          </button>

          <p id="authMessage"></p>
        </form>
      </section>
    `;

    const loginForm = document.getElementById('loginForm');
    const message = document.getElementById('authMessage');

    loginForm.addEventListener('submit', async event => {
      event.preventDefault();

      message.textContent = 'A verificar os dados...';

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

      if (error) {
        message.textContent = 'Erro: ' + error.message;
        return;
      }

      if (data.session?.user) {
        await startApp(data.session.user);
      }
    });

    document.getElementById('registerBtn')
      .addEventListener('click', async () => {

        message.textContent = 'A criar conta...';

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
          message.textContent =
            'Preencha o email e a palavra-passe.';
          return;
        }

        const { data, error } =
          await supabaseClient.auth.signUp({
            email,
            password
          });

        if (error) {
          message.textContent = 'Erro: ' + error.message;
          return;
        }

        if (data.session?.user) {
          await startApp(data.session.user);
        } else {
          message.textContent =
            'Conta criada. Se for necessário, confirme o email antes de entrar.';
        }
      });

    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await startApp(data.session.user);
    }

    supabaseClient.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user && !appStarted) {
          await startApp(session.user);
        }

        if (event === 'SIGNED_OUT') {
          currentUser = null;
          appStarted = false;
          location.reload();
        }
      }
    );

  } catch (error) {
    console.error('Erro de inicialização:', error);

    root.innerHTML = `
      <section class="card">
        <h2>Erro ao iniciar a EduNexa</h2>
        <p>${esc(error.message)}</p>
      </section>
    `;
  }
}


document.addEventListener('DOMContentLoaded', () => {
  initEduNexa();

  const profileButton = document.getElementById('profileBtn');

  if (profileButton) {
    profileButton.addEventListener('click', () => {
      setPage('profile');
    });
  }
});

// ==========================================
// FIM DO CÓDIGO DA EDUNEXA
// ==========================================
