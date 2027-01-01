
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
