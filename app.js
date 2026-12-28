const SUPABASE_URL = 'https://rcasluwylfkjxnasrisi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_15HVjxmCRbUvlpz_DnpigQ_M2DI816C';
const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

console.log('Estado da ligação Supabase:', !!supabaseClient);
const DB_NAME='edunexa-local';const DB_VERSION=1;let db;let currentPage='dashboard';let profile={name:'',school:'Minha escola',role:'Professor'};
const seedResources=[{id:'r1',title:'Planificação de aula',category:'Planeamento',description:'Estrutura de identificação, objetivos, conteúdos, métodos, recursos e avaliação.',symbol:'✎'},{id:'r2',title:'Metodologias pedagógicas',category:'Didática',description:'Estratégias de ensino, participação dos alunos e aprendizagem ativa.',symbol:'◈'},{id:'r3',title:'Avaliação das aprendizagens',category:'Avaliação',description:'Instrumentos de avaliação diagnóstica, formativa e sumativa.',symbol:'✓'},{id:'r4',title:'Desenvolvimento infantil',category:'Pré-escolar',description:'Referências para observar o desenvolvimento e adequar experiências de aprendizagem.',symbol:'◎'},{id:'r5',title:'Gestão da sala de aula',category:'Organização',description:'Rotinas, organização do ambiente e acompanhamento da turma.',symbol:'▦'},{id:'r6',title:'Recursos didáticos',category:'Materiais',description:'Ideias para utilizar cartazes, objetos concretos, jogos e materiais locais.',symbol:'▣'}];
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('plans')){const s=d.createObjectStore('plans',{keyPath:'id'});s.createIndex('updatedAt','updatedAt')}if(!d.objectStoreNames.contains('settings'))d.createObjectStore('settings',{keyPath:'key'});if(!d.objectStoreNames.contains('resources'))d.createObjectStore('resources',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function store(name,mode='readonly'){return db.transaction(name,mode).objectStore(name)}function request(req){return new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})}async function getAll(name){return request(store(name).getAll())}async function put(name,value){return request(store(name,'readwrite').put(value))}async function remove(name,id){return request(store(name,'readwrite').delete(id))}
const $=s=>document.querySelector(s);function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function date(v){return new Date(v).toLocaleDateString('pt-PT',{day:'2-digit',month:'short',year:'numeric'})}
async function loadSettings(){const x=await request(store('settings').get('profile'));if(x?.value)profile=x.value;updateProfile()}function updateProfile(){$('#schoolLabel').textContent=profile.school||'Minha escola';$('#profileLabel').textContent=profile.role;$('#profileBtn').textContent=(profile.name||'JM').split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()} async function setPage(page){
  currentPage = page;

  document.querySelectorAll('.nav-item').forEach(b=>{
    b.classList.toggle('active', b.dataset.page === page);
  });

  const names = {
    dashboard: 'Painel inicial',
    planner: 'Planificador',
    plans: 'Minhas planificações',
    library: 'Biblioteca pedagógica',
    management: 'Gestão pedagógica',
    about: 'Sobre a EduNexa'
  };

  $('#pageHeading').textContent = names[page];
  $('#sidebar').classList.remove('open');

  await render();
}
async function render(){const root=$('#content');if(currentPage==='dashboard')return dashboard(root);if(currentPage==='planner')return planner(root);if(currentPage==='plans')return plansPage(root);if(currentPage==='library')return library(root);if(currentPage==='management')return management(root);if(currentPage==='about')return about(root)}
async function dashboard(root){const all=await getAll('plans');const recent=all.sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,4);root.innerHTML=`<div class="welcome"><div><span class="eyebrow">O SEU ESPAÇO DE TRABALHO</span><h1>Bom trabalho${profile.name?', '+esc(profile.name.split(' ')[0]):''}.</h1><p class="sub">Organize o ensino, prepare as aulas e acompanhe o trabalho pedagógico.</p></div><button class="btn primary" id="newPlan">＋ Nova planificação</button></div><div class="grid stats"><div class="card"><span class="stat-label">Planificações guardadas</span><div class="stat-value">${all.length}</div><span class="stat-foot">Disponíveis neste dispositivo</span></div><div class="card"><span class="stat-label">Estado da ligação</span><div class="stat-value" style="font-size:20px">${navigator.onLine?'Online':'Offline'}</div><span class="stat-foot">A aplicação mantém funções locais</span></div><div class="card"><span class="stat-label">Biblioteca inicial</span><div class="stat-value">${seedResources.length}</div><span class="stat-foot">Guias pedagógicos demonstrativos</span></div></div><div class="grid two-col"><div class="card"><div class="section-head"><h3>Planificações recentes</h3><button class="btn" id="allPlans">Ver todas</button></div>${recent.length?recent.map(p=>`<div class="quick" data-open-plan="${p.id}"><div class="quick-icon">✎</div><div style="flex:1"><strong>${esc(p.topic)}</strong><small>${esc(p.grade)} · ${esc(p.subject)}</small></div><span class="tag">${date(p.updatedAt)}</span></div>`).join(''):'<div class="empty">Ainda não existem planificações.<br>Crie a primeira para começar.</div>'}</div><div class="card"><h3>Acesso rápido</h3><button class="quick" id="quickPlanner"><span class="quick-icon">＋</span><span><strong>Criar uma planificação</strong><small>Preparar uma nova aula</small></span></button><button class="quick" id="quickLibrary"><span class="quick-icon">▣</span><span><strong>Consultar biblioteca</strong><small>Explorar orientações pedagógicas</small></span></button><div class="notice">Modo offline: os seus planos são guardados neste dispositivo. A sincronização com a escola será ativada numa próxima versão ligada ao servidor.</div></div></div>`;$('#newPlan').onclick=$('#quickPlanner').onclick=()=>setPage('planner');$('#allPlans').onclick=()=>setPage('plans');$('#quickLibrary').onclick=()=>setPage('library');root.querySelectorAll('[data-open-plan]').forEach(x=>x.onclick=()=>{setPage('plans');setTimeout(()=>viewPlan(x.dataset.openPlan),0)})}
function planner(root){root.innerHTML=`<div class="welcome"><div><span class="eyebrow">PREPARAÇÃO PEDAGÓGICA</span><h1>Planificador de aulas</h1><p class="sub">Preencha os elementos essenciais. O plano ficará guardado neste dispositivo.</p></div></div><div class="card"><form id="planForm"><div class="form-grid"><div class="field"><label for="country">País / sistema educativo</label><select id="country"><option>Angola</option><option>Outro sistema (configuração futura)</option></select></div><div class="field"><label for="level">Nível de ensino</label><select id="level"><option>Educação pré-escolar</option><option selected>Ensino Primário</option><option>Ensino Secundário – I ciclo</option></select></div><div class="field"><label for="grade">Classe / grupo</label><select id="grade"><option>Creche</option><option>Jardim de infância</option><option>Iniciação</option><option selected>1.ª classe</option><option>2.ª classe</option><option>3.ª classe</option><option>4.ª classe</option><option>5.ª classe</option><option>6.ª classe</option><option>7.ª classe</option><option>8.ª classe</option><option>9.ª classe</option></select></div><div class="field"><label for="subject">Disciplina / área</label><input id="subject" required placeholder="Ex.: Estudo do Meio"></div><div class="field full"><label for="topic">Tema / conteúdo</label><input id="topic" required placeholder="Ex.: O meu corpo"></div><div class="field"><label for="duration">Duração</label><select id="duration"><option>30 minutos</option><option selected>45 minutos</option><option>60 minutos</option><option>90 minutos</option></select></div><div class="field"><label for="date">Data da aula</label><input id="date" type="date"></div><div class="field full"><label for="objective">Objetivos de aprendizagem</label><textarea id="objective" placeholder="O que se espera que os alunos saibam ou consigam fazer?"></textarea></div><div class="field"><label for="methods">Métodos e estratégias</label><textarea id="methods" placeholder="Ex.: observação, elaboração conjunta, demonstração"></textarea></div><div class="field"><label for="resources">Meios de ensino</label><textarea id="resources" placeholder="Ex.: quadro, cartazes, objetos concretos"></textarea></div><div class="field full"><label for="activities">Atividades / desenvolvimento da aula</label><textarea id="activities" placeholder="Motivação, desenvolvimento, consolidação e avaliação…"></textarea></div><div class="field full"><label for="evaluation">Avaliação das aprendizagens</label><textarea id="evaluation" placeholder="Como verificará se os objetivos foram alcançados?"></textarea></div></div><div class="form-actions"><button type="reset" class="btn">Limpar</button><button class="btn primary" type="submit">Guardar planificação</button></div></form></div>`;$('#level').onchange=()=>{const l=$('#level').value;const vals=l.includes('pré-escolar')?['Creche','Jardim de infância','Iniciação']:l.includes('Primário')?['1.ª classe','2.ª classe','3.ª classe','4.ª classe','5.ª classe','6.ª classe']:['7.ª classe','8.ª classe','9.ª classe'];$('#grade').innerHTML=vals.map(v=>`<option>${v}</option>`).join('')};$('#planForm').onsubmit=async e=>{e.preventDefault();const p={id:crypto.randomUUID(),country:$('#country').value,level:$('#level').value,grade:$('#grade').value,subject:$('#subject').value.trim(),topic:$('#topic').value.trim(),duration:$('#duration').value,date:$('#date').value,objective:$('#objective').value.trim(),methods:$('#methods').value.trim(),resources:$('#resources').value.trim(),activities:$('#activities').value.trim(),evaluation:$('#evaluation').value.trim(),createdAt:Date.now(),updatedAt:Date.now(),syncStatus:'local'};await put('plans',p);toast('Planificação guardada neste dispositivo.');setPage('plans')}}
async function plansPage(root){const all=(await getAll('plans')).sort((a,b)=>b.updatedAt-a.updatedAt);root.innerHTML=`<div class="welcome"><div><span class="eyebrow">ARQUIVO DO PROFESSOR</span><h1>Minhas planificações</h1><p class="sub">Consulte, edite, imprima ou elimine os seus planos guardados.</p></div><button class="btn primary" id="addPlan">＋ Nova planificação</button></div><div class="card">${all.length?`<div class="table-wrap"><table class="plans-table"><thead><tr><th>TEMA</th><th>CLASSE</th><th>DISCIPLINA</th><th>ATUALIZADO</th><th>ESTADO</th><th>AÇÕES</th></tr></thead><tbody>${all.map(p=>`<tr><td><strong>${esc(p.topic)}</strong></td><td>${esc(p.grade)}</td><td>${esc(p.subject)}</td><td>${date(p.updatedAt)}</td><td><span class="tag">Neste dispositivo</span></td><td><button class="btn" data-view="${p.id}">Abrir</button> <button class="btn" data-delete="${p.id}">Eliminar</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Não existem planos guardados neste dispositivo.</div>'}</div><div id="planDetail"></div>`;$('#addPlan').onclick=()=>setPage('planner');root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewPlan(b.dataset.view));root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Eliminar esta planificação deste dispositivo?')){await remove('plans',b.dataset.delete);toast('Planificação eliminada.');plansPage(root)}})}
async function viewPlan(id){const p=await request(store('plans').get(id));if(!p)return;const d=$('#planDetail');if(!d)return;d.innerHTML=`<div class="plan-preview"><div class="section-head"><h2>${esc(p.topic)}</h2><button class="btn" id="printPlan">Imprimir / Guardar PDF</button></div><p><strong>${esc(p.country)} · ${esc(p.level)} · ${esc(p.grade)}</strong></p><p>Disciplina: ${esc(p.subject)} · Duração: ${esc(p.duration)} ${p.date?' · Data: '+esc(p.date):''}</p>${[['Objetivos de aprendizagem',p.objective],['Métodos e estratégias',p.methods],['Meios de ensino',p.resources],['Atividades e desenvolvimento',p.activities],['Avaliação',p.evaluation]].map(([h,v])=>`<h3>${h}</h3><p>${esc(v||'Não preenchido.').replace(/\n/g,'<br>')}</p>`).join('')}</div>`;$('#printPlan').onclick=()=>window.print()}
function library(root){root.innerHTML=`<div class="welcome"><div><span class="eyebrow">RECURSOS PARA O ENSINO</span><h1>Biblioteca pedagógica</h1><p class="sub">Guias de referência disponíveis nesta versão inicial.</p></div></div><div class="grid library-grid">${seedResources.map(r=>`<article class="resource"><div class="symbol">${r.symbol}</div><span class="tag">${r.category}</span><strong style="margin-top:10px">${r.title}</strong><p>${r.description}</p></article>`).join('')}</div><div class="notice" style="margin-top:17px">Estes materiais são orientações gerais, não substituem os programas curriculares oficiais. A biblioteca curricular angolana validada será integrada após recolha e verificação dos documentos oficiais.</div>`}
function management(root){root.innerHTML=`<div class="welcome"><div><span class="eyebrow">AMBIENTE INSTITUCIONAL</span><h1>Gestão pedagógica</h1><p class="sub">Área reservada à coordenação e direção pedagógica.</p></div></div><div class="notice">Nesta versão, a gestão é apenas demonstrativa. A criação de escolas, convites a professores, permissões, revisão de planos e sincronização central dependem da implementação do servidor e da autenticação segura.</div><div class="grid library-grid" style="margin-top:17px"><div class="card"><div class="quick-icon">♙</div><h3>Equipa docente</h3><p class="sub">Associar professores à escola e atribuir funções.</p></div><div class="card"><div class="quick-icon">▤</div><h3>Revisão de planos</h3><p class="sub">Consultar, comentar e acompanhar planificações.</p></div><div class="card"><div class="quick-icon">▥</div><h3>Relatórios</h3><p class="sub">Acompanhar a execução e a atividade pedagógica.</p></div><div class="card"><div class="quick-icon">⚙</div><h3>Configuração escolar</h3><p class="sub">Organizar turmas, disciplinas e ano letivo.</p></div></div>`}
function about(root){root.innerHTML=`<div class="about-hero"><span class="eyebrow">SOBRE O PROJETO</span><h1>EduNexa</h1><p>Uma plataforma de apoio à planificação, orientação e gestão pedagógica. Concebida para apoiar professores e direções pedagógicas, incluindo escolas em zonas com conectividade limitada.</p></div><div class="grid two-col"><div class="card"><h3>Identidade</h3><p class="sub"><strong>Nome:</strong> EduNexa<br><strong>Categoria:</strong> Tecnologia educativa<br><strong>Mercado inicial:</strong> Angola<br><strong>Plataformas:</strong> Web, Android e iOS<br><strong>Conectividade:</strong> Online e offline</p></div><div class="card"><h3>Autoria</h3><p class="sub"><strong>Criador e fundador</strong></p><h2>Josué Madalena Chindunda</h2><p class="sub">Projeto educativo e tecnológico.</p></div></div><div class="card" style="margin-top:16px"><h3>Missão</h3><p class="sub">Facilitar o trabalho pedagógico através de ferramentas acessíveis, apoiar a qualidade da planificação e aproximar professores e direções pedagógicas.</p><h3>Princípio de funcionamento</h3><p class="sub">As funções essenciais devem permanecer disponíveis sem internet. Os serviços online, como inteligência artificial e sincronização central, serão ativados quando existir conectividade.</p></div>`}
function profileDialog(){const dlg=$('#profileDialog');$('#teacherName').value=profile.name||'';$('#schoolName').value=profile.school||'';$('#userRole').value=profile.role||'Professor';dlg.showModal()}
$('#profileBtn').onclick=profileDialog;$('#saveProfile').onclick=async()=>{profile={name:$('#teacherName').value.trim(),school:$('#schoolName').value.trim()||'Minha escola',role:$('#userRole').value};await put('settings',{key:'profile',value:profile});updateProfile();$('#profileDialog').close();toast('Perfil guardado neste dispositivo.')};$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)setPage(b.dataset.page)});
function connection(){const on=navigator.onLine;$('#connectionText').textContent=on?'Ligação disponível':'Sem internet · modo local';$('#connectionDot').parentElement.classList.toggle('online',on);$('#statusPill').textContent=on?'● Ligação disponível':'● Modo offline'}window.addEventListener('online',connection);window.addEventListener('offline',connection);
let currentUser = null;
let appStarted = false;

function showAuth(message = '') {
  document.body.classList.add('auth-mode');

  let screen = document.getElementById('authScreen');

  if (!screen) {
    screen = document.createElement('section');
    screen.id = 'authScreen';
    document.body.prepend(screen);
  }

  screen.innerHTML = `
    <div class="auth-card">
      <div class="auth-brand">
        <div class="brand-logo">E</div>
        <h1>EduNexa</h1>
        <p>Educação e tecnologia</p>
      </div>

      <h2 id="authTitle">Entrar na EduNexa</h2>

      <div class="auth-switch">
        <button type="button" id="loginMode" class="btn primary">
          Entrar
        </button>
        <button type="button" id="registerMode" class="btn">
          Criar conta
        </button>
      </div>

      <form id="authForm">
        <div class="field" id="nameField" hidden>
          <label>Nome completo</label>
          <input id="authName" type="text"
            placeholder="Nome completo">
        </div>

        <div class="field">
          <label>Endereço de e-mail</label>
          <input id="authEmail" type="email"
            required placeholder="exemplo@email.com">
        </div>

        <div class="field">
          <label>Palavra-passe</label>
          <input id="authPassword" type="password"
            required minlength="6" placeholder="Mínimo de 6 caracteres">
        </div>

        <div class="field" id="accountTypeField" hidden>
          <label>Tipo de conta</label>
          <select id="accountType">
            <option value="teacher">Professor</option>
            <option value="school">Responsável de escola</option>
          </select>
        </div>

        <div class="field" id="schoolField" hidden>
          <label>Nome da escola</label>
          <input id="authSchool" type="text"
            placeholder="Nome da instituição">
        </div>

        <button class="btn primary auth-submit" type="submit">
          Entrar
        </button>
      </form>

      <p id="authMessage" class="notice" hidden></p>
    </div>
  `;

  const form = document.getElementById('authForm');
  const nameField = document.getElementById('nameField');
  const typeField = document.getElementById('accountTypeField');
  const schoolField = document.getElementById('schoolField');
  const submit = form.querySelector('button[type="submit"]');
  const title = document.getElementById('authTitle');
  const msg = document.getElementById('authMessage');

  let mode = 'login';

  function setAuthMode(nextMode) {
    mode = nextMode;
    const registering = mode === 'register';

    title.textContent = registering
      ? 'Criar conta na EduNexa'
      : 'Entrar na EduNexa';

    nameField.hidden = !registering;
    typeField.hidden = !registering;

    schoolField.hidden = !registering ||
      document.getElementById('accountType').value !== 'school';

    submit.textContent = registering ? 'Criar conta' : 'Entrar';

    document.getElementById('loginMode').classList.toggle(
      'primary', !registering
    );

    document.getElementById('registerMode').classList.toggle(
      'primary', registering
    );
  }

  document.getElementById('loginMode').onclick =
    () => setAuthMode('login');

  document.getElementById('registerMode').onclick =
    () => setAuthMode('register');

  document.getElementById('accountType').onchange = () => {
    schoolField.hidden =
      document.getElementById('accountType').value !== 'school';
  };

  if (message) {
    msg.hidden = false;
    msg.textContent = message;
  }

  form.onsubmit = async (event) => {
    event.preventDefault();

    if (!supabaseClient) {
      msg.hidden = false;
      msg.textContent = 'Não foi possível ligar ao Supabase.';
      return;
    }

    submit.disabled = true;
    submit.textContent = 'A processar...';
    msg.hidden = true;

    try {
      const email = document.getElementById('authEmail').value.trim();
      const password = document.getElementById('authPassword').value;

      if (mode === 'register') {
        const name = document.getElementById('authName').value.trim();
        const type = document.getElementById('accountType').value;
        const schoolName = document.getElementById('authSchool').value.trim();

        if (!name) throw new Error('Introduza o seu nome completo.');

        if (type === 'school' && !schoolName) {
          throw new Error('Introduza o nome da escola.');
        }

        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
              account_type: type,
              school_name: type === 'school' ? schoolName : ''
            }
          }
        });

        if (error) throw error;

        if (data.session) {
          await startApp(data.session.user);
        } else {
          msg.hidden = false;
          msg.textContent =
            'Conta criada. Confirme o seu e-mail, se solicitado, e depois entre na EduNexa.';
          setAuthMode('login');
        }

      } else {
        const { data, error } =
          await supabaseClient.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        await startApp(data.user);
      }

    } catch (error) {
      msg.hidden = false;
      msg.textContent = error.message || 'Ocorreu um erro.';
    } finally {
      submit.disabled = false;
      submit.textContent = mode === 'register'
        ? 'Criar conta'
        : 'Entrar';
    }
  };
}

async function startApp(user) {
  currentUser = user;

  if (appStarted) return;
  appStarted = true;

  document.getElementById('authScreen')?.remove();
  document.body.classList.remove('auth-mode');

  try {
    if (!db) {
      db = await openDB();
      await loadSettings();
    }

    const metadata = user.user_metadata || {};

    if (!profile.name) {
      profile.name = metadata.full_name || '';
    }

    if (metadata.account_type === 'school') {
      const { data: memberships, error: memberError } =
        await supabaseClient
          .from('school_members')
          .select('school_id')
          .eq('user_id', user.id)
          .eq('role', 'owner')
          .eq('status', 'active')
          .limit(1);

      if (memberError) throw memberError;

      if (!memberships || memberships.length === 0) {
        const { error: schoolError } = await supabaseClient.rpc(
          'create_school_with_owner',
          { p_school_name: metadata.school_name }
        );

        if (schoolError) throw schoolError;
      }

      profile.role = 'Responsável de escola';

      const { data: schoolData } = await supabaseClient
        .from('school_members')
        .select('school_id')
        .eq('user_id', user.id)
        .eq('role', 'owner')
        .eq('status', 'active')
        .limit(1);

      if (schoolData && schoolData.length) {
        const { data: school } = await supabaseClient
          .from('schools')
          .select('name')
          .eq('id', schoolData[0].school_id)
          .maybeSingle();

        if (school) profile.school = school.name;
      }
    } else {
      profile.role = 'Professor';
    }

    await put('settings', {
      key: 'profile',
      value: profile
    });

    updateProfile();
    connection();
    await setPage('dashboard');

    let logout = document.getElementById('logoutBtn');

    if (!logout) {
      logout = document.createElement('button');
      logout.id = 'logoutBtn';
      logout.className = 'btn';
      logout.textContent = 'Terminar sessão';
      $('#connectionBar')?.appendChild(logout);

      if (!$('#connectionBar')) {
        $('.connection-bar').appendChild(logout);
      }

      logout.onclick = async () => {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
          toast('Não foi possível terminar a sessão.');
          return;
        }

        currentUser = null;
        appStarted = false;
        logout.remove();
        showAuth('Sessão terminada.');
      };
    }

    const oldNotice = $('#content .auth-success');
    if (oldNotice) oldNotice.remove();

    const notice = document.createElement('div');
    notice.className = 'notice auth-success';
    notice.textContent = 'Sessão iniciada com sucesso na EduNexa.';
    $('#content').prepend(notice);

  } catch (error) {
    appStarted = false;
    showAuth('Erro ao preparar a conta: ' + error.message);
    console.error('Erro ao iniciar a EduNexa:', error);
  }
}(async () => {
  try {
    if (!('indexedDB' in window)) {
      throw new Error('Este navegador não suporta armazenamento local.');
    }

    if (!supabaseClient) {
      throw new Error('A ligação ao Supabase não está disponível.');
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session) {
      await startApp(data.session.user);
    } else {
      showAuth();
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        currentUser = null;
        appStarted = false;
        showAuth('Sessão terminada.');
      }
    });

    if ('serviceWorker' in navigator &&
        location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js')
        .catch(error => console.error(error));
    }

  } catch (error) {
    console.error(error);
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<div class="notice">Erro ao iniciar a EduNexa: ' +
      esc(error.message) +
      '</div>'
    );
  }
})();
