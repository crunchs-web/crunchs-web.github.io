/* ==========================================================================
   CRUNCH'S 점주 포털 — 화면 로직
   데이터는 모두 data.js의 `DB` 어댑터를 통해 읽고 씁니다.
   (localStorage → Supabase 전환 시 이 파일은 수정하지 않아도 됩니다.)
   ========================================================================== */
(function () {
  'use strict';

  const { DB, ORDER_STATUS, STORE_PROFILES } = window.CRUNCHS;

  const state = {
    role: 'owner',
    storeId: 'yangsan',
    userId: '',
    userName: '',
    storeTitle: '',
    view: 'dashboard',
    cart: {},
    catalogCat: '전체',
    catalogSearch: '',
    statusFilter: 'all',
    storeFilter: 'all',
    noticeCat: 'all',
    notices: [],
    readIds: [],
    orders: [],
    posts: [],
    applications: [],
    invites: [],
    members: [],
    memberRole: 'all',
    memberSearch: '',
    checklist: {},
    /* 관리자 편집 데이터 */
    categories: [],
    catalog: [],
    manuals: { manual: [], recipe: [], open: [], close: [] },
    manualCat: '전체',
    manualSearch: '',
    adminTab: 'categories',
    adminItemCat: 'all',
    adminSearch: '',
    /* 일매출 */
    sales: [],
    salesDash: [],
    salesMonth: '',
    salesStoreFilter: 'all',
    salesLoading: false,
    /* sales issue (SI) */
    siIssues: [],
    siReads: [],
    siStoreFilter: 'all',
    siPopupShown: false,
    /* 거래명세서 · 미수금 */
    statements: [],
    stReads: [],
    stStoreFilter: 'all',
    stFilter: 'all',
    stUrls: {},
    stPopupShown: false,
    stLoading: false,
    /* 점별서류등록 */
    docs: [],
    docUrls: {},
    docTypeFilter: 'all',
    docStoreFilter: 'all',
    docsLoading: false,
    /* Ops (매장 운영 단축·연장) */
    ops: [],
    opsTypeFilter: 'all',
    opsStoreFilter: 'all',
    opsLoading: false,
    /* 조리 레시피 카테고리 */
    recipeCat: '전체'
  };

  /* ---------- 유틸 ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
  const fmtDate = (iso) => {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  };
  const fmtDateTime = (iso) => {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return fmtDate(iso) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };
  const storeName = (id) => (STORE_PROFILES.find((s) => s.id === id) || {}).name || '전체 매장';
  const isHQ = () => state.role === 'hq';
  const scopeStore = () => (isHQ() ? 'all' : state.storeId);
  const totalOf = (order) => order.items.reduce((sum, it) => sum + it.price * it.qty, 0);

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    $('#toastText').textContent = message;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => { el.hidden = true; }, 220);
    }, 2400);
  }

  /* ---------- 모달 ---------- */
  function openModal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modal').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    $('#modal').hidden = true;
    $('#modalBody').innerHTML = '';
    document.body.style.overflow = '';
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-modal]')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    const lb = $('#lightbox');
    if (lb && !lb.hidden) {
      if (e.key === 'Escape') { closeLightbox(); return; }
      if (e.key === 'ArrowLeft') { stepLightbox(-1); return; }
      if (e.key === 'ArrowRight') { stepLightbox(1); return; }
    }
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
  });

  /* ---------- 공지 첨부 사진 크게 보기 (라이트박스) ---------- */
  const lightbox = { images: [], index: 0, title: '' };

  function renderLightbox() {
    const total = lightbox.images.length;
    const img = $('#lightboxImg');
    if (!img || !total) return;
    img.src = lightbox.images[lightbox.index];
    img.alt = (lightbox.title ? lightbox.title + ' ' : '') + '사진 ' + (lightbox.index + 1);
    $('#lightboxLabel').textContent = lightbox.title || '첨부 사진';
    $('#lightboxCount').textContent = (lightbox.index + 1) + ' / ' + total;
    $('#lightboxPrev').hidden = total < 2;
    $('#lightboxNext').hidden = total < 2;
  }

  function openLightbox(images, index, title) {
    const list = (images || []).filter(Boolean);
    const el = $('#lightbox');
    if (!el || !list.length) return;
    lightbox.images = list;
    lightbox.index = Math.min(Math.max(Number(index) || 0, 0), list.length - 1);
    lightbox.title = title || '';
    renderLightbox();
    el.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function stepLightbox(delta) {
    const total = lightbox.images.length;
    if (total < 2) return;
    lightbox.index = (lightbox.index + delta + total) % total;
    renderLightbox();
  }

  function closeLightbox() {
    const el = $('#lightbox');
    if (!el || el.hidden) return;
    el.hidden = true;
    const img = $('#lightboxImg');
    if (img) img.removeAttribute('src');
    if ($('#modal').hidden) document.body.style.overflow = '';
  }

  /* ==========================================================================
     세션 · 로그인 (Supabase Auth)
     ========================================================================== */
  function applySession(session) {
    state.role = session.role;
    state.userId = session.userId || '';
    state.storeId = session.role === 'hq' ? 'all' : session.storeId;
    state.userName = session.ownerName || '';
    state.storeTitle = session.storeName || storeName(session.storeId);
    /* 계정 전환 시 이전 계정의 숫자가 잠시 보이지 않도록 초기화 */
    ['#kpiYesterdaySales', '#kpiYesterdayFoot', '#kpiMonthDelivery', '#kpiMonthDeliveryFoot', '#kpiUnread', '#kpiPosts', '#dashDate']
      .forEach((sel) => { const el = $(sel); if (el) el.textContent = sel === '#dashDate' ? '' : '—'; });
    /* 이전 계정(본사)의 글·발주 목록이 새 계정 화면에 잠깐 남지 않도록 목록도 비웁니다 */
    ['#postList', '#dashOrders', '#dashNotices', '#siList', '#docList', '#opsList', '#stList', '#stSummary'].forEach((sel) => { const el = $(sel); if (el) el.innerHTML = ''; });
    state.docs = [];
    state.docUrls = {};
    state.docStoreFilter = 'all';
    state.docTypeFilter = 'all';
    state.ops = [];
    state.opsStoreFilter = 'all';
    state.opsTypeFilter = 'all';
    state.statements = [];
    state.stReads = [];
    state.stUrls = {};
    state.stPopupShown = false;
    state.stStoreFilter = 'all';
    state.stFilter = 'all';
    $('#appView').hidden = false;
    $('#loginView').hidden = true;
    const label = session.role === 'hq'
      ? '본사 · 전체 매장'
      : (session.storeName || storeName(session.storeId)) + ' 점주';
    if ($('#storeLabel')) $('#storeLabel').textContent = label;
    updateChrome();
  }

  function updateChrome() {
    const hq = isHQ();
    const name = hq ? '본사 관리자' : storeName(state.storeId);
    /* 로그인한 사람(profiles.owner_name)을 화면 곳곳에서 같은 이름으로 보여 줍니다. */
    const scope = hq ? '본사' : name;
    const person = state.userName || '';
    const accountName = person || (hq ? '본사 관리자' : name);
    const avatarText = person ? person.slice(0, 1) : (hq ? '본' : name.slice(0, 1));
    $('#userName').textContent = accountName;
    $('#userRole').textContent = hq ? '본사 관리자' : name + ' 점주';
    $('#userAvatar').textContent = avatarText;
    /* 대시보드 인사말: 장성진님 (본사·양산점), 오늘도 좋은 하루입니다. (이름 없으면 지점명만)
       owner_name이 이미 지점명을 품고 있으면('김해진영비앤비점 점주' 등) 괄호를 붙이지 않습니다. */
    const nameHasScope = person && (person.indexOf(scope) >= 0 || person.length > 8);
    if ($('#dashName')) $('#dashName').textContent = person ? person + '님' : scope;
    if ($('#dashStore')) $('#dashStore').textContent = person && !nameHasScope ? ' (' + scope + ')' : '';
    /* 모바일 햄버거 메뉴 상단 계정 카드 */
    if ($('#sideAvatar')) $('#sideAvatar').textContent = avatarText;
    if ($('#sideName')) $('#sideName').textContent = accountName;
    if ($('#sideRole')) $('#sideRole').textContent = hq ? '본사 관리자 · 전체 매장' : name + ' 점주';
    $('#newNoticeBtn').hidden = !hq;
    $('#navOrders').hidden = hq;
    $('#newPostBtn').hidden = hq;
    if ($('#navAdmin')) $('#navAdmin').hidden = !hq;
    if ($('#adminLabel')) $('#adminLabel').hidden = !hq;
    const dashOrderBtn = $('#dashActions [data-nav="orders"]');
    if (dashOrderBtn) dashOrderBtn.hidden = hq;
    if ($('#newOrderBtn')) $('#newOrderBtn').hidden = hq;
    const roleHint = $('#roleHint');
    if (roleHint) roleHint.hidden = hq;
    if (hq && state.view === 'orders') navigate('history');
    if (!hq && state.view === 'admin') navigate('dashboard');
    $('#historySub').textContent = hq
      ? '전체 매장의 발주를 확인하고 접수대기 → 본사확인 → 출고완료로 처리합니다.'
      : '접수대기 → 본사확인 → 출고완료 순서로 진행됩니다.';
  }

  async function logout() {
    try { await DB.auth.signOut(); } catch (e) { /* 이미 끊긴 세션이면 그대로 진행 */ }
    state.cart = {};
    state.orders = [];
    state.notices = [];
    state.posts = [];
    state.applications = [];
    state.invites = [];
    state.sales = [];
    state.salesDash = [];
    state.siIssues = [];
    state.siReads = [];
    state.siPopupShown = false;
    state.statements = [];
    state.stReads = [];
    state.stUrls = {};
    state.stPopupShown = false;
    state.stStoreFilter = 'all';
    state.stFilter = 'all';
    $('#appView').hidden = true;
    $('#loginView').hidden = false;
    const pw = $('#loginPassword');
    if (pw) pw.value = '';
    setAuthMode('owner');
    window.scrollTo(0, 0);
    closeModal();
  }

  /* ---------- 로그인 화면: 점주 / 본사 임직원 탭 ---------- */
  const AUTH_META = {
    owner: { title: '점주 로그인', sub: '본사에서 받은 계정 또는 초대 코드로 시작하세요.' },
    hq: { title: '본사 임직원 전용', sub: '본사 관리자 계정으로 로그인합니다.' }
  };
  let authMode = 'owner';
  let authView = 'login';

  function clearAuthErrors() {
    ['#loginError', '#signupError'].forEach((sel) => { const el = $(sel); if (el) el.textContent = ''; });
  }

  function setAuthMode(mode) {
    authMode = mode === 'hq' ? 'hq' : 'owner';
    authView = 'login';
    $$('[data-auth-tab]').forEach((b) => {
      const on = b.dataset.authTab === authMode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if ($('#loginForm')) $('#loginForm').dataset.mode = authMode;
    if ($('#loginForm')) $('#loginForm').hidden = false;
    if ($('#signupForm')) $('#signupForm').hidden = true;
    if ($('#signupSwitch')) $('#signupSwitch').hidden = false;
    if ($('#hqNotice')) $('#hqNotice').hidden = authMode !== 'hq';
    if ($('#ownerNotice')) $('#ownerNotice').hidden = authMode !== 'owner';
    if ($('#authTitle')) $('#authTitle').textContent = AUTH_META[authMode].title;
    if ($('#authSub')) $('#authSub').textContent = AUTH_META[authMode].sub;
    clearAuthErrors();
    const pw = $('#loginPassword'); if (pw) pw.value = '';
    const focus = $('#loginId'); if (focus && document.activeElement !== focus) focus.focus();
  }

  function setAuthView(view) {
    authView = view === 'signup' ? 'signup' : 'login';
    const signingUp = authView === 'signup';
    if ($('#loginForm')) $('#loginForm').hidden = signingUp;
    if ($('#signupForm')) $('#signupForm').hidden = !signingUp;
    if ($('#authTitle')) $('#authTitle').textContent = signingUp ? '회원가입 (초대 코드)' : AUTH_META[authMode].title;
    if ($('#authSub')) $('#authSub').textContent = signingUp
      ? '본사에서 받은 초대 코드로 계정을 만듭니다. 점주·본사 관리자 모두 같은 화면에서 가입합니다.'
      : AUTH_META[authMode].sub;
    clearAuthErrors();
    if (signingUp) {
      fillStoreOptions();
      applySignupRole(null);
      /* 적어 둔 초대 코드가 있으면 다시 검증해 역할(점주/본사)에 맞춰 화면을 되돌립니다. */
      if ($('#signupCode') && $('#signupCode').value.trim()) checkInviteCode();
      else setSignupHint('', null);
      const code = $('#signupCode'); if (code) code.focus();
    } else {
      const id = $('#loginId'); if (id) id.focus();
    }
  }

  function fillStoreOptions() {
    const sel = $('#signupStore');
    if (!sel) return;
    const current = sel.value;
    sel.innerHTML = '<option value="">지점을 선택하세요</option>' +
      STORE_PROFILES.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('');
    if (current) sel.value = current;
    /* 지점 목록은 DB(stores)를 우선 사용 */
    DB.auth.storeOptions().then((list) => {
      if (!list || !list.length) return;
      const keep = sel.value;
      sel.innerHTML = '<option value="">지점을 선택하세요</option>' +
        list.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('');
      if (keep) sel.value = keep;
    }).catch(() => {});
  }

  function setSignupHint(text, tone) {
    const el = $('#signupCodeHint');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-ok', tone === 'ok');
    el.classList.toggle('is-bad', tone === 'bad');
  }

  async function checkInviteCode() {
    const raw = ($('#signupCode').value || '').trim();
    if (!raw) { setSignupHint('', null); applySignupRole(null); return null; }
    try {
      const check = await DB.auth.verifyInvite(raw);
      if (!check.valid) {
        applySignupRole(null);
        setSignupHint('유효하지 않거나 이미 사용된 초대 코드입니다.', 'bad');
        return null;
      }
      if (check.role === 'hq') {
        /* 본사 관리자 코드 — 지점 선택 없이 가입 */
        applySignupRole('hq');
        setSignupHint('「본사 관리자」 전용 코드입니다. 지점 선택 없이 본사 관리자 계정으로 가입됩니다.', 'ok');
      } else if (check.allow_store_choice) {
        applySignupRole('owner');
        setSignupHint('지점 선택이 가능한 코드입니다. 가입할 지점을 직접 선택하세요.', 'ok');
      } else {
        applySignupRole('owner');
        setSignupHint('「' + (check.store_name || '지정 지점') + '」 전용 코드입니다. 지점이 자동으로 선택되었습니다.', 'ok');
        const sel = $('#signupStore');
        if (sel && check.store_id) sel.value = check.store_id;
      }
      return check;
    } catch (err) {
      setSignupHint('초대 코드를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.', 'bad');
      return null;
    }
  }

  /* 초대 코드 역할에 맞춰 지점 선택 영역·버튼 문구를 바꿉니다. (hq 코드면 지점 숨김) */
  function applySignupRole(role) {
    const isHqCode = role === 'hq';
    if ($('#signupStoreField')) $('#signupStoreField').hidden = isHqCode;
    if ($('#signupSubmitLabel')) $('#signupSubmitLabel').textContent = isHqCode ? '본사 관리자로 가입하기' : '가입하고 시작하기';
  }

  /* ==========================================================================
     데이터 로드 & 렌더
     ========================================================================== */
  async function reloadAll() {
    const [orders, categories, catalog, manuals] = await Promise.all([
      isHQ() ? DB.listAllOrders() : DB.listOrders(state.storeId),
      DB.listCategories(),
      DB.listItems(),
      DB.getManuals()
    ]);
    state.orders = orders;
    state.categories = categories;
    state.catalog = catalog;
    state.manuals = manuals;
    state.notices = await DB.listNotices();
    state.readIds = await DB.readState(isHQ() ? 'hq' : state.storeId);
    state.siIssues = await DB.listSalesIssues();
    state.siReads = await DB.listSalesIssueReads();
    await loadDocs();
    await loadOps();
    state.posts = isHQ() ? await DB.listAllPosts() : await DB.listPosts(state.storeId);
    state.applications = isHQ() ? await DB.listApplications() : [];
    state.invites = isHQ() ? await DB.listInviteCodes() : [];
    state.members = [];
    if (isHQ()) {
      try { state.members = await DB.listMembers(); } catch (err) { state.members = []; }
    }
    await loadStatements();
    state.checklist = await DB.getChecklist(isHQ() ? 'hq' : state.storeId);
    await loadDashboardSales();

    pruneCart();
    renderBadges();
    renderDashboard();
    renderManualList();
    renderRecipes();
    renderCatalog();
    renderCart();
    renderHistory();
    renderNotices();
    renderSi();
    renderPosts();
    renderChecklist();
    renderChecklistProgress();
    renderAdmin();
  }

  function renderBadges() {
    const pending = state.orders.filter((o) => o.status === 'pending').length;
    const unread = state.notices.filter((n) => !state.readIds.includes(n.id)).length;
    const waiting = state.posts.filter((p) => p.comments.length === 0).length;
    /* sales issue (SI) — 점주는 내 안읽음 글, 본사는 점주가 아직 안 읽은 글 수 */
    const siUnread = isHQ()
      ? state.siIssues.filter((i) => siHasOwner(i.storeId) && !siOwnerRead(i)).length
      : siUnreadMine().length;

    const set = (id, value) => {
      const el = $(id);
      if (!el) return;
      el.hidden = !value;
      el.textContent = value ? String(value) : '';
    };
    set('#badgeOrders', pending);
    set('#badgeNotices', unread);
    set('#badgeBoard', waiting);
    set('#badgeSi', siUnread);
    set('#badgeStatements', isHQ() ? stUnpaid(state.statements).length : stUnreadMine().length);
    $('#bellDot').hidden = unread === 0;
  }

  /* ---------- 대시보드 ---------- */
  /* 대시보드 KPI(어제 매출·이번 달 배달 매출)용 매출 로드:
     이번 달 + (어제가 지난 달이면) 지난 달 데이터를 함께 불러옵니다. */
  async function loadDashboardSales() {
    const now = new Date();
    const thisYm = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
    const y = new Date(now.getTime());
    y.setDate(y.getDate() - 1);
    const prevYm = y.getFullYear() + '-' + pad2(y.getMonth() + 1);
    const storeId = isHQ() ? 'all' : state.storeId;
    try {
      let rows = await DB.listDailySales({ month: thisYm, storeId });
      if (prevYm !== thisYm) {
        const prev = await DB.listDailySales({ month: prevYm, storeId });
        rows = prev.concat(rows);
      }
      state.salesDash = rows;
    } catch (err) {
      state.salesDash = [];
    }
  }

  const dashYesterdayISO = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  };

  function renderDashboard() {
    const now = new Date();
    const ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const unread = state.notices.filter((n) => !state.readIds.includes(n.id)).length;
    const waiting = state.posts.filter((p) => p.comments.length === 0).length;

    /* 어제 매출 · 이번 달 딜리버리(배민+쿠팡이츠, 크런치·타코 합) 매출 */
    const dashRows = state.salesDash || [];
    const yISO = dashYesterdayISO();
    const yRows = dashRows.filter((r) => r.date === yISO);
    const yStat = salesStats(yRows);
    const mRows = dashRows.filter((r) => String(r.date).slice(0, 7) === ym);
    const mShipBaemin = mRows.reduce((s, r) => s + Number(r.baemin || 0) + Number(r.tacoBaemin || 0), 0);
    const mShipCoupang = mRows.reduce((s, r) => s + Number(r.coupang || 0) + Number(r.tacoCoupang || 0), 0);
    const mShipOrders = mRows.reduce((s, r) => s + Number(r.baeminOrders || 0) + Number(r.coupangOrders || 0) + Number(r.tacoBaeminOrders || 0) + Number(r.tacoCoupangOrders || 0), 0);
    const mShipSales = mShipBaemin + mShipCoupang;

    $('#dashDate').textContent = now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' +
      ['일', '월', '화', '수', '목', '금', '토'][now.getDay()] + '요일 · ' + (isHQ() ? '전체 매장 기준' : storeName(state.storeId) + ' 기준');

    $('#kpiYesterdaySales').textContent = won(yStat.total);
    $('#kpiYesterdayFoot').textContent = yRows.length
      ? '배민 ' + won(yStat.baemin) + ' · 쿠팡이츠 ' + won(yStat.coupang) + ' · 홀·포장 ' + won(yStat.hall)
      : '어제 매출 기록 없음';
    $('#kpiMonthDelivery').textContent = won(mShipSales);
    $('#kpiMonthDeliveryFoot').textContent = mShipOrders
      ? '배민 ' + won(mShipBaemin) + ' · 쿠팡이츠 ' + won(mShipCoupang) + ' · ' + mShipOrders.toLocaleString('ko-KR') + '건'
      : '이번 달 배달 주문 없음';
    $('#kpiUnread').textContent = unread;
    $('#kpiUnreadFoot').textContent = unread ? '확인하지 않은 본사 공지' : '모든 공지를 확인했습니다';
    $('#kpiPosts').textContent = state.posts.length;
    $('#kpiPostsFoot').textContent = isHQ()
      ? '답변 대기 ' + waiting + '건'
      : '내가 쓴 글 · 답변 대기 ' + waiting + '건';

    /* 미수잔액 — 미입금 명세서 금액의 합계.
       본사가 「입금완료 처리」를 누르면 그 금액이 빠져 0원이 됩니다. */
    const unpaidRows = isHQ()
      ? stUnpaid(state.statements)
      : stUnpaid(state.statements.filter((s) => s.storeId === state.storeId));
    const unpaidSum = stUnpaidSum(unpaidRows);
    if ($('#kpiUnpaid')) $('#kpiUnpaid').textContent = won(unpaidSum);
    if ($('#kpiUnpaidFoot')) {
      $('#kpiUnpaidFoot').textContent = unpaidSum
        ? '미입금 ' + unpaidRows.length + '건 · 입금완료 처리하면 0원'
        : '미수금 없음';
    }

    /* 최근 발주 */
    const recent = state.orders.slice(0, 3);
    $('#dashOrders').innerHTML = recent.length
      ? recent.map((o) => {
          const st = ORDER_STATUS[o.status];
          return '<button class="mini-row" data-open-order="' + esc(o.id) + '">' +
            '<span class="mini-tag status-pill" data-tone="' + st.tone + '">' + st.label + '</span>' +
            '<span class="mini-main"><strong>' + esc(o.items[0].name) + (o.items.length > 1 ? ' 외 ' + (o.items.length - 1) + '건' : '') + '</strong>' +
            '<small>' + esc(o.id) + ' · ' + fmtDate(o.createdAt) + '</small></span>' +
            '<span class="mini-date">' + won(totalOf(o)) + '</span></button>';
        }).join('')
      : '<p class="empty-line">아직 발주 내역이 없습니다.</p>';

    /* 중요 공지 */
    const notices = state.notices.filter((n) => n.important).slice(0, 3);
    $('#dashNotices').innerHTML = notices.length
      ? notices.map((n) => {
          const unreadItem = !state.readIds.includes(n.id);
          return '<button class="mini-row" data-open-notice="' + esc(n.id) + '">' +
            '<span class="mini-tag' + (unreadItem ? ' mini-tag--important' : '') + '">' + esc(n.cat) + '</span>' +
            '<span class="mini-main"><strong>' + esc(n.title) + '</strong><small>' + fmtDate(n.date) + '</small></span>' +
            (unreadItem ? '<span class="bell-dot" style="position:static"></span>' : '') +
            '</button>';
        }).join('')
      : '<p class="empty-line">등록된 공지가 없습니다.</p>';
  }

  /* ---------- 발주 배송 요청일 규칙 (한국 표준시 KST = UTC+9 기준) ----------
     · 오전 12시(12:00) 이전 주문: 내일(+1일)부터 배송 요청일 선택 가능
     · 오후 12시(12:00) 이후 주문: 이틀 뒤(+2일)부터 배송 요청일 선택 가능 */
  const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
  const DELIVERY_CUTOFF_HOUR = 12;
  let deliveryDateTouched = false;

  function deliveryKstParts(nowMs) {
    const kst = new Date((nowMs == null ? Date.now() : nowMs) + KST_OFFSET_MS);
    return {
      year: kst.getUTCFullYear(),
      month: kst.getUTCMonth(),
      day: kst.getUTCDate(),
      hour: kst.getUTCHours()
    };
  }

  function deliveryMinDate(nowMs) {
    const k = deliveryKstParts(nowMs);
    const p2 = (n) => String(n).padStart(2, '0');
    const d = new Date(Date.UTC(k.year, k.month, k.day + (k.hour >= DELIVERY_CUTOFF_HOUR ? 2 : 1)));
    return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
  }

  function deliveryDateLabel(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? Number(m[2]) + '/' + Number(m[3]) : String(iso || '');
  }

  /* 날짜 입력의 min·안내 문구를 최신 규칙으로 맞추고, 입력을 건드리지 않은 기본값이
     최소 선택일보다 이르면 최소 선택일로 자동 갱신합니다. */
  function applyDeliveryDateRule(nowMs) {
    const input = $('#deliveryDate');
    if (!input) return null;
    const now = nowMs == null ? Date.now() : nowMs;
    const minDate = deliveryMinDate(now);
    input.min = minDate;
    const note = $('#deliveryDateNote');
    if (note) {
      note.textContent = '오후 12시 이후 주문은 이틀 뒤부터 배송 요청 가능합니다. ' +
        '지금은 ' + deliveryDateLabel(minDate) + '부터 선택할 수 있습니다.';
    }
    if (!input.value || (!deliveryDateTouched && input.value < minDate)) input.value = minDate;
    return minDate;
  }

  /* ---------- 발주 카탈로그 ---------- */
  function renderCatalog() {
    if (state.catalogCat !== '전체' && !state.categories.includes(state.catalogCat)) state.catalogCat = '전체';
    const chips = ['전체'].concat(state.categories);
    $('#catChips').innerHTML = chips.map((c) =>
      '<button class="chip' + (state.catalogCat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '" role="tab" aria-selected="' + (state.catalogCat === c) + '">' + esc(c) + '</button>'
    ).join('');

    const q = state.catalogSearch.trim().toLowerCase();
    const items = state.catalog.filter((it) =>
      (state.catalogCat === '전체' || it.cat === state.catalogCat) &&
      (!q || it.name.toLowerCase().includes(q))
    );

    $('#catalogList').innerHTML = items.length ? items.map((it) => {
      const inCart = state.cart[it.id] ? state.cart[it.id].qty : 0;
      const soldOut = !!it.soldOut;
      return '<article class="item-card' + (soldOut ? ' is-soldout' : '') + '" data-item="' + esc(it.id) + '">' +
        '<div class="item-top"><span class="item-cat">' + esc(it.cat) + '</span><span class="item-note">' + esc(it.note) + '</span></div>' +
        '<div><p class="item-name">' + esc(it.name) + (soldOut ? ' <span class="soldout-badge">품절</span>' : '') + '</p><p class="item-meta">' + esc(it.unit) + '</p></div>' +
        '<div class="item-bottom">' +
          '<span class="item-price">' + won(it.price) + '</span>' +
          (soldOut
            ? '<button type="button" class="add-btn" disabled aria-label="품절된 품목">품절</button>'
            : '<span class="stepper">' +
                '<button type="button" data-step="-1" aria-label="수량 줄이기">−</button>' +
                '<span data-qty>' + inCart + '</span>' +
                '<button type="button" data-step="1" aria-label="수량 늘리기">+</button>' +
              '</span>' +
              '<button type="button" class="add-btn' + (inCart ? ' is-added' : '') + '" data-add>' + (inCart ? '담김' : '담기') + '</button>') +
        '</div>' +
      '</article>';
    }).join('') : '<p class="empty-line">조건에 맞는 품목이 없습니다.</p>';
  }

  function addToCart(id, qty) {
    const item = state.catalog.find((i) => i.id === id);
    if (!item) return;
    if (item.soldOut) { toast('품절된 품목입니다.'); return; }
    const current = state.cart[id] ? state.cart[id].qty : 0;
    const next = Math.max(0, current + qty);
    if (next === 0) delete state.cart[id];
    else state.cart[id] = { ...item, qty: next };
    renderCatalog();
    renderCart();
  }

  function pruneCart() {
    Object.keys(state.cart).forEach((id) => {
      const item = state.catalog.find((i) => i.id === id);
      if (!item || item.soldOut) { delete state.cart[id]; return; }
      state.cart[id] = { ...item, qty: state.cart[id].qty };
    });
  }

  function renderCart() {
    const lines = Object.values(state.cart);
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const count = lines.reduce((s, l) => s + l.qty, 0);

    $('#cartTotal').textContent = won(total);
    $('#fabTotal').textContent = won(total);
    $('#fabCount').textContent = count;

    $('#cartList').innerHTML = lines.length ? lines.map((l) =>
      '<div class="cart-line" data-cart-line="' + esc(l.id) + '">' +
        '<span class="cart-line-main"><strong>' + esc(l.name) + '</strong><small>' + l.qty + ' × ' + won(l.price) + '</small></span>' +
        '<span class="stepper">' +
          '<button type="button" data-step="-1" aria-label="수량 줄이기">−</button>' +
          '<span data-qty>' + l.qty + '</span>' +
          '<button type="button" data-step="1" aria-label="수량 늘리기">+</button>' +
        '</span>' +
        '<span class="cart-line-total">' + won(l.price * l.qty) + '</span>' +
        '<button type="button" class="cart-remove" data-remove aria-label="삭제">×</button>' +
      '</div>'
    ).join('') : '<p class="cart-empty">담긴 품목이 없습니다.<br>목록에서 품목을 추가하세요.</p>';

    $('#submitOrder').disabled = lines.length === 0;
  }

  /* ---------- 발주 내역 ---------- */
  function renderHistory() {
    const scoped = (isHQ() && state.storeFilter !== 'all')
      ? state.orders.filter((o) => o.storeId === state.storeFilter)
      : state.orders;
    const list = state.statusFilter === 'all'
      ? scoped
      : scoped.filter((o) => o.status === state.statusFilter);

    $$('#statusFilter .filter').forEach((b) => b.classList.toggle('is-active', b.dataset.status === state.statusFilter));

    const storeFilter = $('#storeFilter');
    if (storeFilter) {
      storeFilter.hidden = !isHQ();
      if (isHQ()) {
        storeFilter.innerHTML = '<button class="filter' + (state.storeFilter === 'all' ? ' is-active' : '') + '" data-store="all">전체 매장</button>' +
          STORE_PROFILES.map((s) => '<button class="filter' + (state.storeFilter === s.id ? ' is-active' : '') + '" data-store="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('');
      }
    }

    $('#orderList').innerHTML = list.length ? list.map((o) => {
      const st = ORDER_STATUS[o.status];
      const steps = Object.keys(ORDER_STATUS).map((key) => {
        const active = key === o.status;
        const done = Object.keys(ORDER_STATUS).indexOf(key) < Object.keys(ORDER_STATUS).indexOf(o.status);
        return '<span class="step-pip' + (active ? ' is-current' : done ? ' is-done' : '') + '">' + ORDER_STATUS[key].label + '</span>';
      }).join('');

      const items = o.items.map((it) =>
        '<div class="order-item"><span>' + esc(it.name) + ' × ' + it.qty + '</span><span>' + won(it.price * it.qty) + '</span></div>'
      ).join('');

      const nextKey = st.next;
      const advance = (isHQ() && nextKey)
        ? '<button class="btn btn-primary btn-sm" data-advance="' + esc(o.id) + '" data-next="' + nextKey + '">' +
          (nextKey === 'confirmed' ? '본사 확인 처리' : '출고 완료 처리') + '</button>'
        : (isHQ() && !nextKey ? '<span class="order-note">출고가 완료된 발주입니다.</span>' : '');

      return '<article class="order-card">' +
        '<button class="order-head" data-toggle-order="' + esc(o.id) + '">' +
          '<span class="status-pill" data-tone="' + st.tone + '">' + st.label + '</span>' +
          '<span class="order-main"><strong>' + esc(o.items[0].name) + (o.items.length > 1 ? ' 외 ' + (o.items.length - 1) + '건' : '') + '</strong>' +
          '<span class="order-meta">' + esc(o.id) + ' · ' + fmtDateTime(o.createdAt) + (isHQ() ? ' · ' + esc(storeName(o.storeId)) : '') + '</span></span>' +
          '<span class="order-amount">' + won(totalOf(o)) + '</span>' +
        '</button>' +
        '<div class="order-detail" hidden>' +
          '<div class="order-items">' + items +
            '<div class="order-item" style="font-weight:800;border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>합계</span><span>' + won(totalOf(o)) + '</span></div>' +
          '</div>' +
          (o.memo ? '<p class="order-note">요청 사항: ' + esc(o.memo) + '</p>' : '') +
          '<div class="order-steps">' + steps + '</div>' +
          '<div class="order-actions">' + advance + '</div>' +
        '</div>' +
      '</article>';
    }).join('') : '<div class="empty-line">해당 상태의 발주가 없습니다.</div>';
  }

  /* ---------- 공지 ---------- */
  function renderNotices() {
    $$('#noticeFilter .filter').forEach((b) => b.classList.toggle('is-active', b.dataset.cat === state.noticeCat));
    const list = state.noticeCat === 'all'
      ? state.notices
      : state.notices.filter((n) => n.cat === state.noticeCat);

    $('#noticeList').innerHTML = list.length ? list.map((n) => {
      const unread = !state.readIds.includes(n.id);
      const imgs = Array.isArray(n.images) ? n.images.filter(Boolean) : [];
      const thumb = imgs.length
        ? '<span class="notice-thumb">' +
            '<img src="' + esc(imgs[0]) + '" alt="" loading="lazy" decoding="async">' +
            (imgs.length > 1 ? '<span class="notice-photo-count">사진 ' + imgs.length + '</span>' : '') +
          '</span>'
        : '';
      return '<button class="notice-card' + (n.important ? ' is-important' : '') + (unread ? ' is-unread' : '') + '" data-open-notice="' + esc(n.id) + '">' +
        '<span class="notice-tag" data-cat="' + esc(n.cat) + '">' + esc(n.cat) + '</span>' +
        '<span class="notice-body-main">' +
          '<span class="notice-title">' + esc(n.title) + '</span>' +
          '<span class="notice-snippet">' + esc(n.body.replace(/\n/g, ' ').slice(0, 90)) + '</span>' +
        '</span>' +
        thumb +
        '<span class="notice-date">' + fmtDate(n.date) + '</span>' +
      '</button>';
    }).join('') : '<div class="empty-line">등록된 공지가 없습니다.</div>';
  }

  /* 상세 모달 안의 첨부 사진 그리드 — 사진을 누르면 라이트박스로 크게 봅니다. */
  function noticeGalleryHtml(n) {
    const imgs = Array.isArray(n.images) ? n.images.filter(Boolean) : [];
    if (!imgs.length) return '';
    return '<div class="notice-gallery-head">' +
        '<span class="notice-gallery-title">첨부 사진 <em>' + imgs.length + '장</em></span>' +
        '<small>사진을 누르면 크게 볼 수 있습니다.</small>' +
      '</div>' +
      '<div class="notice-gallery' + (imgs.length === 1 ? ' is-single' : '') + '">' +
        imgs.map((src, i) =>
          '<button class="notice-photo" type="button" data-photo-index="' + i + '" aria-label="사진 ' + (i + 1) + ' 크게 보기">' +
            '<img src="' + esc(src) + '" alt="' + esc(n.title) + ' 사진 ' + (i + 1) + '" loading="lazy" decoding="async">' +
            '<span class="notice-photo-no">' + (i + 1) + '</span>' +
          '</button>'
        ).join('') +
      '</div>';
  }

  async function openNotice(id) {
    const n = state.notices.find((x) => x.id === id);
    if (!n) return;
    if (!state.readIds.includes(id)) {
      state.readIds = await DB.markNoticeRead(isHQ() ? 'hq' : state.storeId, id);
      renderNotices();
      renderBadges();
      renderDashboard();
    }
    /* 본사 관리자에게만 수정·삭제 버튼을 보입니다. 점주 화면에는 절대 노출하지 않습니다. */
    const actions = isHQ()
      ? '<div class="form-actions">' +
          '<button class="btn btn-ghost is-danger" id="deleteNoticeBtn" type="button">삭제</button>' +
          '<button class="btn btn-ghost" id="editNoticeBtn" type="button">수정</button>' +
          '<button class="btn btn-primary" data-close-modal type="button">닫기</button></div>'
      : '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">닫기</button></div>';

    openModal('공지사항', '' +
      '<div class="notice-article-meta">' +
        '<span class="notice-tag" data-cat="' + esc(n.cat) + '">' + esc(n.cat) + '</span>' +
        (n.important ? '<span class="mini-tag mini-tag--important">중요</span>' : '') +
        '<span class="notice-date">' + fmtDateTime(n.date) + '</span>' +
        (n.updatedAt ? '<span class="notice-date notice-edited">수정 ' + fmtDateTime(n.updatedAt) + '</span>' : '') +
      '</div>' +
      '<h3 style="font-size:17px;font-weight:800;letter-spacing:-.02em;margin-bottom:14px;line-height:1.45">' + esc(n.title) + '</h3>' +
      '<div class="notice-article">' + esc(n.body) + '</div>' +
      noticeGalleryHtml(n) +
      actions);

    const gallery = $('#modalBody .notice-gallery');
    if (gallery) {
      gallery.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-photo-index]');
        if (!btn) return;
        openLightbox(n.images, Number(btn.dataset.photoIndex) || 0, n.title);
      });
    }

    if (isHQ()) {
      $('#editNoticeBtn').addEventListener('click', () => openNoticeForm(n));
      $('#deleteNoticeBtn').addEventListener('click', () => confirmDeleteNotice(n));
    }
  }

  /* 공지 작성 · 수정 모달 (본사 관리자 전용) */
  const NOTICE_CATS = ['신메뉴', '단가변동', '위생점검', '일반'];

  function noticeImageRowHtml(src) {
    return '<div class="image-field">' +
      '<input class="text-input image-url" type="text" inputmode="url" spellcheck="false" placeholder="assets/notices/beef-burger-1.jpg" value="' + esc(src || '') + '">' +
      '<button class="icon-btn image-remove" type="button" aria-label="사진 삭제" title="사진 삭제">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
      '</button></div>';
  }

  function openNoticeForm(notice) {
    const editing = !!notice;
    const cats = NOTICE_CATS.slice();
    if (editing && notice.cat && cats.indexOf(notice.cat) < 0) cats.unshift(notice.cat);
    const options = (editing && !notice.cat ? [''] : []).concat(cats);

    openModal(editing ? '공지 수정' : '새 공지 작성', '' +
      '<div class="form-grid">' +
        '<label class="field-label" for="noticeTitle">제목</label>' +
        '<input class="text-input" id="noticeTitle" maxlength="80" placeholder="예) 신메뉴 출시 안내" value="' + esc(editing ? notice.title : '') + '">' +
        '<label class="field-label" for="noticeCat">분류</label>' +
        '<select id="noticeCat">' + options.map((c) =>
          '<option value="' + esc(c) + '"' + (editing && c === (notice.cat || '') ? ' selected' : '') + '>' + (c ? esc(c) : '분류 없음') + '</option>'
        ).join('') + '</select>' +
        '<label class="check-item" style="margin-top:10px"><input type="checkbox" id="noticeImportant"' + (editing && notice.important ? ' checked' : '') + '><span>중요 공지로 상단 고정</span></label>' +
        '<label class="field-label" for="noticeBody">내용</label>' +
        '<textarea class="text-input" id="noticeBody" rows="6" placeholder="점주가 알아야 할 내용을 입력하세요.">' + esc(editing ? notice.body : '') + '</textarea>' +
        '<label class="field-label" style="margin-top:12px">첨부 사진 (선택)</label>' +
        '<div class="image-fields" id="noticeImages">' +
          (editing && Array.isArray(notice.images) && notice.images.length ? notice.images.map(noticeImageRowHtml).join('') : noticeImageRowHtml('')) +
        '</div>' +
        '<button class="btn btn-ghost btn-sm add-image-btn" id="addNoticeImage" type="button">+ 사진 주소 추가</button>' +
        '<p class="field-hint">포털에 올린 사진 경로(예: <code>assets/notices/beef-burger-1.jpg</code>)나 https 주소를 넣으면 목록 카드와 상세 화면에 표시됩니다.</p>' +
        '<p class="form-error" id="noticeError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="saveNotice" type="button">' + (editing ? '수정 저장' : '공지 등록') + '</button></div>');

    $('#noticeTitle').focus();

    /* 사진 주소 입력칸 추가·삭제 */
    $('#addNoticeImage').addEventListener('click', () => {
      $('#noticeImages').insertAdjacentHTML('beforeend', noticeImageRowHtml(''));
      const inputs = $$('#noticeImages .image-url');
      const last = inputs[inputs.length - 1];
      if (last) last.focus();
    });
    $('#noticeImages').addEventListener('click', (e) => {
      const btn = e.target.closest('.image-remove');
      if (!btn) return;
      const rows = $$('#noticeImages .image-field');
      if (rows.length <= 1) {
        const only = rows[0] && rows[0].querySelector('.image-url');
        if (only) { only.value = ''; only.focus(); }
        return;
      }
      const row = btn.closest('.image-field');
      if (row) row.remove();
    });

    $('#saveNotice').addEventListener('click', async () => {
      const title = $('#noticeTitle').value.trim();
      const body = $('#noticeBody').value.trim();
      if (title.length < 4 || body.length < 4) {
        $('#noticeError').textContent = '제목과 내용을 4자 이상 입력해 주세요.';
        return;
      }
      const cat = $('#noticeCat').value;
      const important = $('#noticeImportant').checked;
      const images = $$('#noticeImages .image-url').map((el) => el.value.trim()).filter(Boolean);
      const saveBtn = $('#saveNotice');
      saveBtn.disabled = true;
      saveBtn.textContent = '저장 중…';
      try {
        if (editing) {
          await DB.updateNotice(notice.id, { title, body, category: cat, pinned: important, images });
        } else {
          await DB.createNotice({ title, body, cat, important, images });
        }
        closeModal();
        await reloadAll();
        if (editing) {
          toast('공지를 수정했습니다.');
          await openNotice(notice.id);
        } else {
          toast('공지를 등록했습니다.');
        }
      } catch (err) {
        saveBtn.disabled = false;
        saveBtn.textContent = editing ? '수정 저장' : '공지 등록';
        $('#noticeError').textContent = err.message;
      }
    });
  }

  function confirmDeleteNotice(notice) {
    openConfirm('공지 삭제',
      '「' + esc(notice.title) + '」 공지를 삭제합니다.<br>점주 화면에서도 바로 사라지고, 삭제한 공지는 되돌릴 수 없습니다.',
      '공지 삭제', async () => {
        await DB.deleteNotice(notice.id);
        closeModal();
        await reloadAll();
        toast('공지를 삭제했습니다.');
      }, true);
  }

  /* ---------- sales issue (SI) — 지점별 영업 이슈 ---------- */
  /* 점주 화면: 내 지점 글 중 내가 안 읽은 것. 본사 화면: 지점 점주가 아직 안 읽은 것. */
  function siReadMine(issueId) {
    return state.siReads.some((r) => r.issueId === issueId && r.userId === state.userId);
  }
  function siUnreadMine() {
    if (isHQ()) return [];
    return state.siIssues.filter((i) => i.storeId === state.storeId && !siReadMine(i.id));
  }
  /* 해당 지점 점주(role='owner') 계정의 읽음 기록만 골라냅니다.
     본사 계정이 글을 열어본 기록은 '점주 읽음'으로 잡히지 않도록 반드시 분리합니다. */
  function siOwnerReads(issue) {
    const ownerIds = (state.members || [])
      .filter((m) => m.role === 'owner' && m.storeId === issue.storeId)
      .map((m) => m.id);
    return state.siReads.filter((r) => r.issueId === issue.id && (
      ownerIds.length ? ownerIds.indexOf(r.userId) >= 0
                      : (r.storeId === issue.storeId && r.userId !== state.userId)
    ));
  }
  function siHasOwner(storeId) {
    return (state.members || []).some((m) => m.role === 'owner' && m.storeId === storeId);
  }
  function siOwnerRead(issue) {
    const found = siOwnerReads(issue);
    if (!found.length) return null;
    const latest = found.slice().sort((a, b) => new Date(b.readAt) - new Date(a.readAt))[0];
    const owner = (state.members || []).find((m) => m.id === latest.userId);
    return { readAt: latest.readAt, name: (owner && owner.ownerName) || '점주' };
  }
  /* 본사 지점 카테고리 — 지점 4곳을 글이 없는 곳까지 항상 보여 줍니다. */
  function siStoreTabs() {
    return STORE_PROFILES.map((s) => ({ id: s.id, name: s.name }));
  }

  function renderSi() {
    const host = $('#siList');
    if (!host) return;
    const hq = isHQ();
    const sub = $('#siSub');
    if (sub) sub.textContent = hq
      ? '지점별로 올린 영업 이슈와 각 지점 점주의 확인(읽음) 여부를 확인하세요.'
      : '본사가 올린 우리 지점 영업 이슈입니다. 확인한 글은 「읽음」으로 바뀝니다.';
    const addBtn = $('#siAddBtn');
    if (addBtn) addBtn.hidden = !hq;

    /* 본사: 지점별 카테고리(탭) */
    const chipHost = $('#siStoreChips');
    if (chipHost) {
      chipHost.hidden = !hq;
      if (hq) {
        const tabs = [{ id: 'all', name: '전체' }].concat(siStoreTabs());
        if (!tabs.some((t) => t.id === state.siStoreFilter)) state.siStoreFilter = 'all';
        chipHost.innerHTML = tabs.map((t) => {
          const count = t.id === 'all'
            ? state.siIssues.length
            : state.siIssues.filter((i) => i.storeId === t.id).length;
          return '<button type="button" class="filter' + (t.id === state.siStoreFilter ? ' is-active' : '') + '" data-si-store="' + esc(t.id) + '" role="tab" aria-selected="' + (t.id === state.siStoreFilter) + '">' +
            esc(t.name) + (count ? ' <em class="si-chip-count">' + count + '</em>' : '') + '</button>';
        }).join('');
      }
    }

    const list = hq
      ? (state.siStoreFilter === 'all' ? state.siIssues : state.siIssues.filter((i) => i.storeId === state.siStoreFilter))
      : state.siIssues.filter((i) => i.storeId === state.storeId);

    if (!list.length) {
      host.innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">📋</span>' +
        '<p class="empty-title">' + (hq
          ? (state.siStoreFilter === 'all' ? '아직 등록된 영업 이슈가 없습니다.' : '이 지점에 올린 영업 이슈가 없습니다.')
          : '우리 지점에 올라온 영업 이슈가 없습니다.') + '</p>' +
        '<p class="empty-text">' + (hq ? '「새 글 작성」으로 지점별 영업 이슈를 올릴 수 있습니다.' : '본사가 영업 이슈를 올리면 로그인할 때 알려 드립니다.') + '</p></div>';
      return;
    }

    host.innerHTML = list.map((i) => {
      const ownRead = hq ? siOwnerRead(i) : null;
      const noOwner = hq && !siHasOwner(i.storeId);
      const unread = hq ? (!noOwner && !ownRead) : !siReadMine(i.id);
      const badge = hq
        ? (noOwner
            ? '<span class="si-status">점주 계정 없음</span>'
            : (ownRead
                ? '<span class="si-status is-read">점주 읽음</span>'
                : '<span class="si-status is-unread">점주 안읽음</span>'))
        : (unread
            ? '<span class="si-status is-unread">안읽음</span>'
            : '<span class="si-status is-read">읽음</span>');
      const foot = hq
        ? (noOwner
            ? '<span class="si-meta-item">본사 운영 지점 — 등록된 점주 계정이 없습니다.</span>'
            : (ownRead
                ? '<span class="si-meta-item">' + esc(ownRead.name) + ' · ' + fmtDateTime(ownRead.readAt) + '</span>'
                : '<span class="si-meta-item">점주가 아직 확인하지 않았습니다.</span>'))
        : (unread ? '<span class="si-meta-item">확인 전</span>' : '<span class="si-meta-item">확인 완료</span>');
      return '<button type="button" class="si-card' + (unread ? ' is-unread' : '') + '" data-open-si="' + esc(i.id) + '">' +
        '<span class="si-card-top">' +
          badge +
          (hq ? '<span class="mini-tag">' + esc(storeName(i.storeId)) + '</span>' : '') +
          '<span class="si-date">' + esc(i.date ? i.date.replace(/-/g, '.') : '') + '</span>' +
        '</span>' +
        '<span class="si-title">' + esc(i.title) + '</span>' +
        '<span class="si-snippet">' + esc(String(i.body || '').replace(/\n/g, ' ').slice(0, 90)) + '</span>' +
        '<span class="si-card-foot">' + foot + '</span>' +
      '</button>';
    }).join('');
  }

  async function markSiRead(issue) {
    if (isHQ()) return;
    if (siReadMine(issue.id)) return;
    state.siReads = await DB.markSalesIssueRead(issue);
    renderSi();
    renderBadges();
  }

  async function openSiDetail(id) {
    const issue = state.siIssues.find((x) => x.id === id);
    if (!issue) return;
    if (!isHQ()) await markSiRead(issue);
    const hq = isHQ();
    const ownRead = hq ? siOwnerRead(issue) : null;
    const noOwner = hq && !siHasOwner(issue.storeId);
    const edited = issue.updatedAt && issue.createdAt
      && (new Date(issue.updatedAt) - new Date(issue.createdAt)) > 5000;
    const actions = hq
      ? '<div class="form-actions">' +
          '<button class="btn btn-ghost is-danger" id="deleteSiBtn" type="button">삭제</button>' +
          '<button class="btn btn-ghost" id="editSiBtn" type="button">수정</button>' +
          '<button class="btn btn-primary" data-close-modal type="button">닫기</button></div>'
      : '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">닫기</button></div>';
    openModal('sales issue (SI)', '' +
      '<div class="si-article-meta">' +
        '<span class="mini-tag">' + esc(storeName(issue.storeId)) + '</span>' +
        '<span class="si-date">대상일 ' + esc(issue.date ? issue.date.replace(/-/g, '.') : '-') + '</span>' +
        (hq
          ? (noOwner
              ? '<span class="si-status">점주 계정 없음</span>'
              : (ownRead
                  ? '<span class="si-status is-read">점주 읽음</span><span class="si-date">' + esc(ownRead.name) + ' · ' + fmtDateTime(ownRead.readAt) + '</span>'
                  : '<span class="si-status is-unread">점주 안읽음</span>'))
          : '<span class="si-status is-read">읽음 처리됨</span>') +
        (edited ? '<span class="si-date">수정 ' + fmtDateTime(issue.updatedAt) + '</span>' : '') +
      '</div>' +
      '<h3 class="si-article-title">' + esc(issue.title) + '</h3>' +
      '<div class="si-article-body">' + esc(issue.body) + '</div>' +
      actions);
    if (hq) {
      $('#editSiBtn').addEventListener('click', () => openSiForm(issue));
      $('#deleteSiBtn').addEventListener('click', () => confirmDeleteSi(issue));
    }
  }

  /* 로그인 직후 팝업 — 우리 지점 안 읽은 글이 있으면 한 번 띄웁니다. */
  async function maybeShowSiPopup() {
    if (isHQ() || state.siPopupShown) return false;
    const unread = siUnreadMine();
    if (!unread.length) return false;
    state.siPopupShown = true;
    openModal('sales issue (SI) 확인', '' +
      '<p class="si-popup-lead">본사에서 올린 <b>우리 지점 영업 이슈 ' + unread.length + '건</b>을 아직 확인하지 않았습니다.</p>' +
      '<div class="si-popup-list">' + unread.map((i) =>
        '<article class="si-popup-item">' +
          '<div class="si-article-meta"><span class="si-date">대상일 ' + esc(i.date ? i.date.replace(/-/g, '.') : '-') + '</span>' +
            '<span class="si-status is-unread">안읽음</span></div>' +
          '<h3 class="si-article-title">' + esc(i.title) + '</h3>' +
          '<div class="si-article-body">' + esc(i.body) + '</div>' +
        '</article>'
      ).join('') + '</div>' +
      '<div class="form-actions">' +
        '<button class="btn btn-ghost" id="siPopupAll" type="button">전체 보기</button>' +
        '<button class="btn btn-primary" id="siPopupConfirm" type="button">확인했습니다 (읽음 처리)</button>' +
      '</div>');

    const readAll = async () => {
      for (const i of unread) {
        if (!siReadMine(i.id)) state.siReads = await DB.markSalesIssueRead(i);
      }
      renderSi();
      renderBadges();
    };

    $('#siPopupConfirm').addEventListener('click', async () => {
      const btn = $('#siPopupConfirm');
      btn.disabled = true;
      btn.textContent = '처리 중…';
      try {
        await readAll();
        closeModal();
        toast('영업 이슈 ' + unread.length + '건을 읽음 처리했습니다.');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '확인했습니다 (읽음 처리)';
        toast(err.message || '읽음 처리에 실패했습니다.');
      }
    });
    $('#siPopupAll').addEventListener('click', async () => {
      try { await readAll(); } catch (err) { /* 이동은 그대로 */ }
      closeModal();
      navigate('si');
    });
    return true;
  }

  /* 본사 글 작성·수정 모달 */
  function openSiForm(issue) {
    const editing = !!issue;
    const today = new Date();
    const todayISO = today.getFullYear() + '-' + pad2(today.getMonth() + 1) + '-' + pad2(today.getDate());
    const storeId = editing ? issue.storeId : (state.siStoreFilter !== 'all' ? state.siStoreFilter : STORE_PROFILES[0].id);
    openModal(editing ? 'SI 글 수정' : '새 SI 글 작성', '' +
      '<div class="form-grid">' +
        '<label class="field-label" for="siStore">지점</label>' +
        '<select id="siStore">' + STORE_PROFILES.map((s) =>
          '<option value="' + esc(s.id) + '"' + (s.id === storeId ? ' selected' : '') + '>' + esc(s.name) + '</option>'
        ).join('') + '</select>' +
        '<label class="field-label" for="siDate">대상일</label>' +
        '<input class="text-input" type="date" id="siDate" value="' + esc(editing ? issue.date : todayISO) + '">' +
        '<label class="field-label" for="siTitle">제목</label>' +
        '<input class="text-input" id="siTitle" maxlength="120" placeholder="예) 12/1(월) 새벽 배송 지연 및 재고 확인 요청" value="' + esc(editing ? issue.title : '') + '">' +
        '<label class="field-label" for="siBody">내용</label>' +
        '<textarea class="text-input" id="siBody" rows="7" placeholder="점주가 확인해야 할 영업 이슈를 적어 주세요.">' + esc(editing ? issue.body : '') + '</textarea>' +
        '<p class="field-hint">이 글은 선택한 지점 점주만 볼 수 있고, 본사 화면에서 점주가 읽었는지 표시됩니다.</p>' +
        '<p class="form-error" id="siError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="saveSi" type="button">' + (editing ? '수정 저장' : '글 등록') + '</button></div>');
    $('#siTitle').focus();
    $('#saveSi').addEventListener('click', async () => {
      const err = $('#siError');
      const payload = {
        storeId: $('#siStore').value,
        date: $('#siDate').value || todayISO,
        title: $('#siTitle').value.trim(),
        body: $('#siBody').value.trim()
      };
      if (payload.title.length < 2) { err.textContent = '제목을 2자 이상 입력해 주세요.'; return; }
      if (!payload.body) { err.textContent = '내용을 입력해 주세요.'; return; }
      const btn = $('#saveSi');
      btn.disabled = true;
      btn.textContent = '저장 중…';
      try {
        if (editing) await DB.updateSalesIssue(issue.id, payload);
        else await DB.createSalesIssue(payload);
        closeModal();
        await reloadSi();
        toast(editing ? 'SI 글을 수정했습니다.' : 'SI 글을 등록했습니다.');
        if (editing) await openSiDetail(issue.id);
      } catch (saveErr) {
        btn.disabled = false;
        btn.textContent = editing ? '수정 저장' : '글 등록';
        err.textContent = saveErr.message;
      }
    });
  }

  function confirmDeleteSi(issue) {
    openConfirm('SI 글 삭제', '「' + esc(issue.title) + '」 글을 삭제합니다.<br>점주 화면에서도 바로 사라지고, 삭제한 글은 되돌릴 수 없습니다.', '삭제', async () => {
      await DB.deleteSalesIssue(issue.id);
      closeModal();
      await reloadSi();
      toast('SI 글을 삭제했습니다.');
    }, true);
  }

  async function reloadSi() {
    state.siIssues = await DB.listSalesIssues();
    state.siReads = await DB.listSalesIssueReads();
    renderSi();
    renderBadges();
  }

  /* ---------- 거래명세서 · 미수금 ---------- */
  /* 점주: 내가 아직 확인(읽음)하지 않은 명세서 / 본사: 점주가 아직 안 읽은 명세서 */
  function stReadMine(id) {
    return state.stReads.some((r) => r.statementId === id && r.userId === state.userId);
  }
  function stUnreadMine() {
    if (isHQ()) return [];
    return state.statements.filter((s) => s.storeId === state.storeId && !stReadMine(s.id));
  }
  function stOwnerReads(st) {
    const ownerIds = (state.members || [])
      .filter((m) => m.role === 'owner' && m.storeId === st.storeId)
      .map((m) => m.id);
    return state.stReads.filter((r) => r.statementId === st.id && (
      ownerIds.length ? ownerIds.indexOf(r.userId) >= 0
                      : (r.storeId === st.storeId && r.userId !== state.userId)
    ));
  }
  function stHasOwner(storeId) {
    return (state.members || []).some((m) => m.role === 'owner' && m.storeId === storeId);
  }
  function stOwnerRead(st) {
    const found = stOwnerReads(st);
    if (!found.length) return null;
    const latest = found.slice().sort((a, b) => new Date(b.readAt) - new Date(a.readAt))[0];
    const owner = (state.members || []).find((m) => m.id === latest.userId);
    return { readAt: latest.readAt, name: (owner && owner.ownerName) || '점주' };
  }
  const stUnpaid = (list) => (list || []).filter((s) => !s.isPaid);
  const stUnpaidSum = (list) => stUnpaid(list).reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const stIsImage = (f) => /^image\//.test(String((f && f.type) || ''));

  async function loadStatements() {
    state.stLoading = true;
    try {
      state.statements = await DB.listStatements();
      state.stReads = await DB.listStatementReads();
      const paths = [];
      state.statements.forEach((s) => (s.files || []).forEach((f) => {
        const p = f && f.path;
        if (p && paths.indexOf(p) < 0) paths.push(p);
      }));
      state.stUrls = paths.length ? await DB.statementFileUrls(paths) : {};
    } catch (err) {
      state.statements = [];
      state.stReads = [];
      state.stUrls = {};
      toast(err.message || '거래명세서를 불러오지 못했습니다.');
    } finally {
      state.stLoading = false;
    }
    renderStatements();
  }

  /* 첨부 파일 — 사진은 라이트박스, PDF는 새 탭에서 열기(거기서 다운로드 가능) */
  function stFileChips(st) {
    return (st.files || []).filter((f) => f && f.path).map((f) => {
      const url = state.stUrls[f.path] || '';
      const isImg = stIsImage(f);
      const name = String(f.name || (isImg ? '사진' : 'PDF'));
      const inner = '<span class="st-file-tag">' + (isImg ? '사진' : 'PDF') + '</span>' +
        '<span class="st-file-name">' + esc(name) + '</span>';
      if (isImg) {
        return '<button type="button" class="st-file is-img"' +
          (url ? ' data-st-file="' + esc(url) + '" data-st-image="1"' : ' disabled') +
          '>' + inner + '</button>';
      }
      if (!url) return '<span class="st-file is-muted">' + inner + '</span>';
      return '<a class="st-file" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"' +
        ' title="새 탭에서 열기 · 다운로드">' + inner + '</a>';
    }).join('');
  }

  function stCard(s, hq) {
    const ownRead = hq ? stOwnerRead(s) : null;
    const noOwner = hq && !stHasOwner(s.storeId);
    const unread = hq ? (!noOwner && !ownRead) : !stReadMine(s.id);
    const imgs = (s.files || []).filter((f) => f && f.path && stIsImage(f));
    const thumbUrl = imgs.length ? (state.stUrls[imgs[0].path] || '') : '';
    const thumb = thumbUrl
      ? '<button type="button" class="st-thumb" data-st-photo="' + esc(s.id) + '" aria-label="명세서 사진 크게 보기">' +
          '<img src="' + esc(thumbUrl) + '" alt="거래명세서" loading="lazy" decoding="async"></button>'
      : '<span class="st-thumb st-thumb--empty" aria-hidden="true">🧾</span>';
    const payBadge = s.isPaid
      ? '<span class="st-status is-paid">입금완료</span>'
      : '<span class="st-status is-unpaid">미입금</span>';
    const readBadge = hq
      ? (noOwner
          ? '<span class="st-read">점주 계정 없음</span>'
          : (ownRead
              ? '<span class="st-read is-read">점주 확인 ' + esc(ownRead.name) + ' · ' + fmtDateTime(ownRead.readAt) + '</span>'
              : '<span class="st-read is-unread">점주 미확인</span>'))
      : '';
    const actions = hq
      ? '<div class="st-actions">' +
          (s.isPaid
            ? '<button type="button" class="btn btn-ghost st-pay-cancel" data-st-unpay="' + esc(s.id) + '">입금취소</button>'
            : '<button type="button" class="btn btn-primary st-pay" data-st-pay="' + esc(s.id) + '">입금완료 처리</button>') +
          '<button type="button" class="st-del" data-st-delete="' + esc(s.id) + '">삭제</button>' +
        '</div>'
      : '';
    return '<article class="st-card' + (s.isPaid ? ' is-paid' : ' is-unpaid') + (unread ? ' is-unread' : '') + '">' +
      thumb +
      '<div class="st-main">' +
        '<div class="st-top">' + payBadge +
          (hq ? '<span class="mini-tag">' + esc(storeName(s.storeId)) + '</span>' : '') +
          '<span class="st-date">발행 ' + esc(String(s.date || '').replace(/-/g, '.')) + '</span>' + readBadge +
        '</div>' +
        '<p class="st-title">' + esc(s.title) + '</p>' +
        (s.memo ? '<p class="st-memo">' + esc(s.memo) + '</p>' : '') +
        '<p class="st-meta">' + (s.isPaid && s.paidAt ? '입금완료 ' + fmtDateTime(s.paidAt) : '입금 전 · 미수잔액에 포함') + '</p>' +
        '<div class="st-files">' + stFileChips(s) + '</div>' +
      '</div>' +
      '<div class="st-side"><p class="st-amount">' + won(s.amount) + '</p>' + actions + '</div>' +
    '</article>';
  }

  function renderStatements() {
    const host = $('#stList');
    if (!host) return;
    const hq = isHQ();
    const sub = $('#stSub');
    if (sub) sub.textContent = hq
      ? '지점별 거래명세서를 등록하고, 입금이 확인된 건은 「입금완료 처리」를 누르세요. 미입금 합계가 그 지점 미수잔액입니다.'
      : '본사가 발행한 거래명세서입니다. 입금이 확인되면 본사가 입금완료 처리해 미수잔액이 0원이 됩니다.';
    const addBtn = $('#stAddBtn');
    if (addBtn) addBtn.hidden = !hq;

    /* 본사: 지점 필터 (버튼에 미입금 건수 표시) */
    const chips = $('#stStoreChips');
    if (chips) {
      chips.hidden = !hq;
      if (hq) {
        const tabs = [{ id: 'all', name: '전체' }].concat(STORE_PROFILES.map((s) => ({ id: s.id, name: s.name })));
        if (!tabs.some((t) => t.id === state.stStoreFilter)) state.stStoreFilter = 'all';
        chips.innerHTML = tabs.map((t) => {
          const rows = t.id === 'all' ? state.statements : state.statements.filter((s) => s.storeId === t.id);
          const count = stUnpaid(rows).length;
          return '<button type="button" class="filter' + (t.id === state.stStoreFilter ? ' is-active' : '') + '" data-st-store="' + esc(t.id) + '" role="tab" aria-selected="' + (t.id === state.stStoreFilter) + '">' +
            esc(t.name) + (count ? ' <em class="si-chip-count">' + count + '</em>' : '') + '</button>';
        }).join('');
      }
    }
    $$('#stFilterChips .filter').forEach((b) => b.classList.toggle('is-active', b.dataset.stFilter === state.stFilter));

    /* 미수잔액 요약 — 점주: 본인 지점 미입금 합계 / 본사: 전체 + 지점별 */
    const summary = $('#stSummary');
    if (summary) {
      if (hq) {
        const total = stUnpaidSum(state.statements);
        summary.innerHTML = '<div class="st-summary-card">' +
          '<div class="st-summary-main">' +
            '<span class="st-summary-label">전체 미수잔액</span>' +
            '<strong class="st-summary-value' + (total ? ' is-unpaid' : '') + '" id="stTotalUnpaid">' + won(total) + '</strong>' +
            '<small class="st-summary-note">미입금 ' + stUnpaid(state.statements).length + '건 · 입금완료 ' + state.statements.filter((s) => s.isPaid).length + '건</small>' +
          '</div>' +
          '<div class="st-store-sums">' + STORE_PROFILES.map((sp) => {
            const sum = stUnpaidSum(state.statements.filter((s) => s.storeId === sp.id));
            return '<div class="st-store-sum' + (sum ? ' is-unpaid' : '') + '"><span>' + esc(sp.name) + '</span><strong>' + won(sum) + '</strong></div>';
          }).join('') + '</div>' +
        '</div>';
      } else {
        const mine = state.statements.filter((s) => s.storeId === state.storeId);
        const total = stUnpaidSum(mine);
        summary.innerHTML = '<div class="st-summary-card st-summary-card--owner' + (total ? ' is-unpaid' : '') + '">' +
          '<div class="st-summary-main">' +
            '<span class="st-summary-label">' + esc(storeName(state.storeId)) + ' 미수잔액</span>' +
            '<strong class="st-summary-value' + (total ? ' is-unpaid' : '') + '" id="stOwnerUnpaid">' + won(total) + '</strong>' +
            '<small class="st-summary-note">' + (total
              ? '미입금 ' + stUnpaid(mine).length + '건 · 입금이 확인되면 본사가 입금완료 처리하고 0원이 됩니다.'
              : '미수금 없음 — 모든 명세서가 입금완료 상태입니다.') + '</small>' +
          '</div>' +
        '</div>';
      }
    }

    const list = state.statements.filter((s) => {
      if (!hq && s.storeId !== state.storeId) return false;
      if (hq && state.stStoreFilter !== 'all' && s.storeId !== state.stStoreFilter) return false;
      if (state.stFilter === 'unpaid' && s.isPaid) return false;
      if (state.stFilter === 'paid' && !s.isPaid) return false;
      return true;
    });

    if (!list.length) {
      host.innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">🧾</span>' +
        '<p class="empty-title">' + (state.stLoading ? '불러오는 중…' : (hq ? '등록된 거래명세서가 없습니다.' : '발행된 거래명세서가 없습니다.')) + '</p>' +
        '<p class="empty-text">' + (hq
          ? '「명세서 등록」으로 지점에 거래명세서를 발행해 주세요.'
          : '본사가 명세서를 발행하면 로그인할 때 팝업으로 알려 드립니다.') + '</p></div>';
      return;
    }
    host.innerHTML = list.map((s) => stCard(s, hq)).join('');
  }

  /* 본사 — 명세서 등록 모달 (지점·발행일·품목·금액·메모·파일 첨부) */
  function openStForm() {
    const todayISO = (() => {
      const d = new Date();
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    })();
    const defaultStore = state.stStoreFilter !== 'all' ? state.stStoreFilter : STORE_PROFILES[0].id;
    openModal('거래명세서 등록', '' +
      '<div class="form-grid">' +
        '<label class="field-label" for="stStore">지점</label>' +
        '<select id="stStore">' + STORE_PROFILES.map((s) =>
          '<option value="' + esc(s.id) + '"' + (s.id === defaultStore ? ' selected' : '') + '>' + esc(s.name) + '</option>'
        ).join('') + '</select>' +
        '<label class="field-label" for="stDate" style="margin-top:10px">발행일</label>' +
        '<input class="text-input" type="date" id="stDate" value="' + esc(todayISO) + '">' +
        '<label class="field-label" for="stTitle" style="margin-top:10px">품목 · 제목</label>' +
        '<input class="text-input" id="stTitle" maxlength="200" placeholder="예) 버거용 화이트소스 4개 (택배비 반반 공제)">' +
        '<label class="field-label" for="stAmount" style="margin-top:10px">금액 (원)</label>' +
        '<input class="text-input" id="stAmount" inputmode="numeric" placeholder="예) 44900">' +
        '<label class="field-label" for="stMemo" style="margin-top:10px">메모 (선택)</label>' +
        '<input class="text-input" id="stMemo" maxlength="500" placeholder="예) 입금 계좌: 대구은행 504-10-6042-646">' +
        '<label class="field-label" style="margin-top:12px">첨부 파일</label>' +
        '<div class="sd-picker">' +
          '<input type="file" id="stFiles" accept=".pdf,image/png,image/jpeg,image/webp" multiple hidden>' +
          '<button type="button" class="btn btn-ghost sd-pick-btn" id="stPickBtn">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 15v4h16v-4"/></svg>' +
            'PDF · 사진 첨부' +
          '</button>' +
          '<small id="stPickHint">PDF·PNG·JPG 여러 개 선택할 수 있습니다.</small>' +
        '</div>' +
        '<div class="st-picked" id="stPicked"></div>' +
        '<p class="hint-box">등록하면 그 지점 점주가 포털에 들어올 때 <b>팝업으로 바로 확인</b>합니다. 입금이 확인되면 목록의 「입금완료 처리」를 누르세요.</p>' +
        '<p class="form-error" id="stError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="saveSt" type="button">등록</button></div>');

    const pending = [];
    function renderPicked() {
      const host = $('#stPicked');
      if (!host) return;
      host.innerHTML = pending.map((f, i) =>
        '<div class="st-picked-item"><span class="st-file-tag">' + (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? 'PDF' : '사진') + '</span>' +
          '<span class="st-file-name">' + esc(f.name) + '</span>' +
          '<span class="st-picked-size">' + Math.max(1, Math.round(f.size / 1024)) + 'KB</span>' +
          '<button type="button" class="sd-preview-remove" data-st-unpick="' + i + '" aria-label="파일 빼기">✕</button></div>'
      ).join('');
      const hint = $('#stPickHint');
      if (hint) hint.textContent = pending.length
        ? '첨부 ' + pending.length + '개 선택됨'
        : 'PDF·PNG·JPG 여러 개 선택할 수 있습니다.';
    }
    $('#stPickBtn').addEventListener('click', () => $('#stFiles').click());
    $('#stFiles').addEventListener('change', (e) => {
      Array.from(e.target.files || []).forEach((f) => {
        if (!/^(application\/pdf|image\/)/.test(f.type) && !/\.pdf$/i.test(f.name)) {
          $('#stError').textContent = 'PDF·PNG·JPG 파일만 올릴 수 있습니다.';
          return;
        }
        if (f.size > 10 * 1024 * 1024) {
          $('#stError').textContent = '파일 한 개는 10MB까지 올릴 수 있습니다.';
          return;
        }
        pending.push(f);
      });
      e.target.value = '';
      renderPicked();
    });
    $('#stPicked').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-st-unpick]');
      if (!btn) return;
      pending.splice(Number(btn.dataset.stUnpick), 1);
      renderPicked();
    });
    $('#stAmount').addEventListener('input', (e) => {
      const digits = e.target.value.replace(/[^0-9]/g, '');
      e.target.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
    });

    $('#saveSt').addEventListener('click', async () => {
      const err = $('#stError');
      err.textContent = '';
      const storeId = $('#stStore').value;
      const date = $('#stDate').value || todayISO;
      const title = $('#stTitle').value.trim();
      const amount = Number(($('#stAmount').value || '').replace(/[^0-9]/g, '')) || 0;
      const memo = $('#stMemo').value.trim();
      if (!storeId) { err.textContent = '지점을 선택해 주세요.'; return; }
      if (!title) { err.textContent = '품목(제목)을 입력해 주세요.'; return; }
      if (!(amount > 0)) { err.textContent = '금액을 1원 이상 입력해 주세요.'; return; }

      const btn = $('#saveSt');
      btn.disabled = true;
      const stId = newDocId();
      const uploaded = [];
      try {
        for (let i = 0; i < pending.length; i += 1) {
          btn.textContent = '파일 올리는 중… (' + (i + 1) + '/' + pending.length + ')';
          let file = pending[i];
          /* 사진은 1.5MB를 넘을 때만 줄입니다(명세서 글씨가 읽히도록 최대 1600px·품질 0.9). PDF는 그대로. */
          if (/^image\//.test(file.type) && file.size > 1500000) {
            const blob = await shrinkImage(file, 1600, 0.9);
            file = new File([blob], String(file.name).replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
          }
          uploaded.push(await DB.uploadStatementFile(storeId, stId, file, i));
        }
        btn.textContent = '등록 중…';
        await DB.createStatement({ id: stId, storeId, date, title, amount, memo, files: uploaded });
        closeModal();
        if (state.stStoreFilter !== 'all' && state.stStoreFilter !== storeId) state.stStoreFilter = storeId;
        await reloadAll();
        toast(storeName(storeId) + ' 거래명세서 ' + won(amount) + '을 등록했습니다.');
      } catch (e2) {
        btn.disabled = false;
        btn.textContent = '등록';
        err.textContent = e2.message || '등록에 실패했습니다.';
        if (uploaded.length) {
          try { await DB.deleteStatementFiles(uploaded.map((u) => u.path)); } catch (e3) { /* 남은 파일은 본사가 정리 */ }
        }
      }
    });
  }

  /* 본사 — 입금완료 / 입금취소 */
  function toggleStatementPaid(st, paid) {
    const label = paid ? '입금완료 처리' : '입금취소';
    openConfirm(label,
      '「' + esc(st.title) + '」 ' + won(st.amount) + '을 <b>' + (paid ? '입금완료' : '미입금') + '</b> 상태로 바꿉니다.<br>' +
      (paid
        ? '점주 화면의 미수잔액에서 ' + won(st.amount) + '이 빠집니다.'
        : '점주 화면 미수잔액에 ' + won(st.amount) + '이 다시 잡힙니다.'),
      label, async () => {
        await DB.setStatementPaid(st.id, paid);
        closeModal();
        await reloadAll();
        toast(paid ? '입금완료로 처리했습니다. 미수잔액이 차감됐습니다.' : '입금취소 — 미수잔액에 다시 잡았습니다.');
      }, !paid);
  }

  function confirmDeleteStatement(st) {
    openConfirm('거래명세서 삭제',
      '「' + esc(st.title) + '」 ' + won(st.amount) + ' 명세서를 삭제합니다.<br>첨부 파일도 함께 지워지고 되돌릴 수 없습니다.',
      '삭제', async () => {
        await DB.deleteStatement(st);
        closeModal();
        await reloadAll();
        toast('거래명세서를 삭제했습니다.');
      }, true);
  }

  /* 점주 로그인 직후 팝업 — 본사가 등록한 명세서를 바로 확인시킵니다. */
  async function maybeShowStatementPopup() {
    if (isHQ() || state.stPopupShown) return false;
    const unread = stUnreadMine();
    if (!unread.length) return false;
    state.stPopupShown = true;
    const total = stUnpaidSum(unread);
    openModal('거래명세서 확인', '' +
      '<p class="si-popup-lead">본사에서 <b>우리 지점 거래명세서 ' + unread.length + '건</b>을 발행했습니다.' +
        (total ? ' 미입금 합계 <b>' + won(total) + '</b>입니다.' : ' 모두 입금완료 처리되었습니다.') + '</p>' +
      '<div class="st-popup-list">' + unread.map((s) =>
        '<article class="st-popup-item">' +
          '<div class="st-top"><span class="st-status ' + (s.isPaid ? 'is-paid' : 'is-unpaid') + '">' + (s.isPaid ? '입금완료' : '미입금') + '</span>' +
            '<span class="st-date">발행 ' + esc(String(s.date || '').replace(/-/g, '.')) + '</span></div>' +
          '<p class="st-title">' + esc(s.title) + '</p>' +
          (s.memo ? '<p class="st-memo">' + esc(s.memo) + '</p>' : '') +
          '<p class="st-amount st-amount--popup">' + won(s.amount) + '</p>' +
          '<div class="st-files">' + stFileChips(s) + '</div>' +
        '</article>'
      ).join('') + '</div>' +
      '<div class="form-actions">' +
        '<button class="btn btn-ghost" id="stPopupAll" type="button">전체 보기</button>' +
        '<button class="btn btn-primary" id="stPopupConfirm" type="button">확인했어요</button>' +
      '</div>');

    const readAll = async () => {
      for (const s of unread) {
        if (!stReadMine(s.id)) state.stReads = await DB.markStatementRead(s);
      }
      renderStatements();
      renderBadges();
    };
    /* 명세서 팝업을 닫은 뒤 남은 SI 팝업이 있으면 이어서 보여 줍니다. */
    const thenSi = () => setTimeout(() => { maybeShowSiPopup().catch(() => {}); }, 260);

    $('#stPopupConfirm').addEventListener('click', async () => {
      const btn = $('#stPopupConfirm');
      btn.disabled = true;
      btn.textContent = '처리 중…';
      try {
        await readAll();
        closeModal();
        toast('거래명세서 ' + unread.length + '건을 확인했습니다.');
        thenSi();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '확인했어요';
        toast(err.message || '확인 처리에 실패했습니다.');
      }
    });
    $('#stPopupAll').addEventListener('click', async () => {
      try { await readAll(); } catch (err) { /* 이동은 그대로 */ }
      closeModal();
      navigate('statements');
      thenSi();
    });
    return true;
  }

  /* ---------- 점별서류등록 (보건증 · 크루파일) ---------- */
  const DOC_TYPES = [
    { id: 'health_cert', label: '보건증', desc: '건강진단결과서(보건증)' },
    { id: 'crew_file', label: '크루파일', desc: '크루 인적서류·계약서 등' }
  ];
  const docTypeLabel = (id) => (DOC_TYPES.find((t) => t.id === id) || {}).label || '서류';

  /* 사진을 올리기 전에 브라우저에서 줄입니다(최대 1400px, JPEG 0.82).
     휴대폰 원본(수 MB) 그대로 올려 무료 저장공간을 쓰지 않도록 합니다. */
  function shrinkImage(file, maxSide, quality) {
    const MAX = maxSide || 1400;
    const Q = quality || 0.82;
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, MAX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
          const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('사진 변환에 실패했습니다. 다른 사진으로 다시 시도해 주세요.'));
          }, 'image/jpeg', Q);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('사진을 읽지 못했습니다. JPG·PNG 사진으로 다시 선택해 주세요.'));
      };
      img.src = url;
    });
  }

  function newDocId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async function loadDocs() {
    state.docsLoading = true;
    try {
      state.docs = await DB.listStoreDocuments();
      const paths = [];
      state.docs.forEach((d) => (d.images || []).forEach((p) => { if (p && paths.indexOf(p) < 0) paths.push(p); }));
      state.docUrls = paths.length ? await DB.storeDocImageUrls(paths) : {};
    } catch (err) {
      state.docs = [];
      state.docUrls = {};
      toast(err.message || '서류 목록을 불러오지 못했습니다.');
    } finally {
      state.docsLoading = false;
    }
    renderDocs();
  }

  function renderDocs() {
    const host = $('#docList');
    if (!host) return;
    const hq = isHQ();
    const sub = $('#docsSub');
    if (sub) sub.textContent = hq
      ? '지점별로 등록된 보건증·크루파일을 확인하고, 지점을 골라 등록할 수 있습니다.'
      : '우리 지점의 보건증·크루파일을 사진으로 등록해 두면 언제든 확인할 수 있습니다.';

    /* 서류 종류 필터 */
    $$('#docTypeChips .filter').forEach((b) => b.classList.toggle('is-active', b.dataset.docType === state.docTypeFilter));

    /* 본사: 지점 필터 */
    const chips = $('#docStoreChips');
    if (chips) {
      chips.hidden = !hq;
      if (hq) {
        const tabs = [{ id: 'all', name: '전체' }].concat(STORE_PROFILES.map((s) => ({ id: s.id, name: s.name })));
        if (!tabs.some((t) => t.id === state.docStoreFilter)) state.docStoreFilter = 'all';
        chips.innerHTML = tabs.map((t) => {
          const count = t.id === 'all' ? state.docs.length : state.docs.filter((d) => d.storeId === t.id).length;
          return '<button type="button" class="filter' + (t.id === state.docStoreFilter ? ' is-active' : '') + '" data-doc-store="' + esc(t.id) + '" role="tab" aria-selected="' + (t.id === state.docStoreFilter) + '">' +
            esc(t.name) + (count ? ' <em class="si-chip-count">' + count + '</em>' : '') + '</button>';
        }).join('');
      }
    }

    const list = state.docs.filter((d) => {
      if (state.docTypeFilter !== 'all' && d.docType !== state.docTypeFilter) return false;
      if (hq && state.docStoreFilter !== 'all' && d.storeId !== state.docStoreFilter) return false;
      return true;
    });

    if (!list.length) {
      host.innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">📄</span>' +
        '<p class="empty-title">' + (state.docsLoading ? '불러오는 중…' : '등록된 서류가 없습니다.') + '</p>' +
        '<p class="empty-text">' + (hq
          ? '「등록」을 눌러 지점을 고르고 보건증·크루파일 사진을 올려 주세요.'
          : '「등록」을 눌러 보건증·크루파일 사진을 올려 주세요.') + '</p></div>';
      return;
    }

    host.innerHTML = list.map((d) => {
      const imgs = (d.images || []).map((p) => state.docUrls[p]).filter(Boolean);
      const thumb = imgs.length
        ? '<button type="button" class="sd-thumb" data-doc-photo="' + esc(d.id) + '" aria-label="사진 크게 보기">' +
            '<img src="' + esc(imgs[0]) + '" alt="' + esc(docTypeLabel(d.docType)) + ' 사진" loading="lazy" decoding="async">' +
            (imgs.length > 1 ? '<span class="sd-photo-count">사진 ' + imgs.length + '</span>' : '') +
          '</button>'
        : '<span class="sd-thumb sd-thumb--empty" aria-hidden="true">📷</span>';
      const typeClass = d.docType === 'health_cert' ? ' is-health' : ' is-crew';
      const line = d.crewName ? esc(d.crewName) : docTypeLabel(d.docType) + ' 사진';
      const memo = d.memo ? '<span class="sd-memo">' + esc(d.memo) + '</span>' : '';
      return '<article class="sd-card">' +
        thumb +
        '<div class="sd-main">' +
          '<div class="sd-top">' +
            '<span class="sd-type' + typeClass + '">' + esc(docTypeLabel(d.docType)) + '</span>' +
            (hq ? '<span class="mini-tag">' + esc(storeName(d.storeId)) + '</span>' : '') +
            '<span class="sd-date">' + fmtDate(d.createdAt) + '</span>' +
          '</div>' +
          '<p class="sd-name">' + line + memo + '</p>' +
          '<p class="sd-meta">등록 ' + esc(d.uploaderName || (hq ? '본사' : '점주')) + ' · ' + fmtDateTime(d.createdAt) + '</p>' +
        '</div>' +
        '<button type="button" class="sd-del" data-doc-delete="' + esc(d.id) + '" aria-label="서류 삭제">삭제</button>' +
      '</article>';
    }).join('');
  }

  function openDocForm() {
    const hq = isHQ();
    const defaultStore = hq
      ? (state.docStoreFilter !== 'all' ? state.docStoreFilter : STORE_PROFILES[0].id)
      : state.storeId;
    const storeField = hq
      ? '<label class="field-label" for="docStore">지점</label>' +
        '<select id="docStore">' + STORE_PROFILES.map((s) =>
          '<option value="' + esc(s.id) + '"' + (s.id === defaultStore ? ' selected' : '') + '>' + esc(s.name) + '</option>'
        ).join('') + '</select>'
      : '<p class="hint-box">' + esc(storeName(state.storeId)) + ' 명의로 등록됩니다. 다른 지점 서류는 볼 수 없습니다.</p>';

    openModal('서류 등록', '' +
      '<div class="form-grid">' +
        storeField +
        '<label class="field-label" style="margin-top:10px">서류 종류</label>' +
        '<div class="sd-type-pick" id="docTypePick">' +
          DOC_TYPES.map((t, i) =>
            '<label class="sd-type-opt">' +
              '<input type="radio" name="docType" value="' + esc(t.id) + '"' + (i === 0 ? ' checked' : '') + '>' +
              '<span class="sd-type-box"><strong>' + (i + 1) + '. ' + esc(t.label) + '</strong><small>' + esc(t.desc) + '</small></span>' +
            '</label>'
          ).join('') +
        '</div>' +
        '<label class="field-label" for="docCrew" style="margin-top:12px">이름 · 메모 (선택)</label>' +
        '<input class="text-input" id="docCrew" maxlength="40" placeholder="예) 김크루 / 2026-12-01 발급">' +
        '<label class="field-label" for="docFiles" style="margin-top:12px">사진</label>' +
        '<div class="sd-picker">' +
          '<input type="file" id="docFiles" accept="image/*" multiple hidden>' +
          '<button type="button" class="btn btn-ghost sd-pick-btn" id="docPickBtn">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>' +
            '사진 선택 · 촬영' +
          '</button>' +
          '<small id="docPickHint">여러 장 선택할 수 있습니다. (최대 10장)</small>' +
        '</div>' +
        '<div class="sd-previews" id="docPreviews"></div>' +
        '<p class="form-error" id="docError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="saveDoc" type="button">등록</button></div>');

    const pending = [];
    const MAX_IMAGES = 10;

    function renderPreviews() {
      const host = $('#docPreviews');
      if (!host) return;
      host.innerHTML = pending.map((p, i) =>
        '<div class="sd-preview">' +
          '<img src="' + esc(p.preview) + '" alt="선택한 사진 ' + (i + 1) + '">' +
          '<button type="button" class="sd-preview-remove" data-doc-unpick="' + i + '" aria-label="사진 빼기">✕</button>' +
        '</div>'
      ).join('');
      const hint = $('#docPickHint');
      if (hint) hint.textContent = pending.length
        ? '선택한 사진 ' + pending.length + '장 · 최대 ' + MAX_IMAGES + '장'
        : '여러 장 선택할 수 있습니다. (최대 ' + MAX_IMAGES + '장)';
    }

    $('#docPickBtn').addEventListener('click', () => $('#docFiles').click());
    $('#docFiles').addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []);
      const room = MAX_IMAGES - pending.length;
      files.slice(0, Math.max(0, room)).forEach((file) => {
        if (!/^image\//.test(file.type)) return;
        pending.push({ file, preview: URL.createObjectURL(file) });
      });
      if (files.length > room) $('#docError').textContent = '사진은 최대 ' + MAX_IMAGES + '장까지 올릴 수 있습니다.';
      else $('#docError').textContent = '';
      e.target.value = '';
      renderPreviews();
    });
    $('#docPreviews').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-doc-unpick]');
      if (!btn) return;
      const idx = Number(btn.dataset.docUnpick);
      const item = pending[idx];
      if (item) URL.revokeObjectURL(item.preview);
      pending.splice(idx, 1);
      renderPreviews();
    });

    $('#saveDoc').addEventListener('click', async () => {
      const err = $('#docError');
      err.textContent = '';
      const storeId = hq ? $('#docStore').value : state.storeId;
      const checked = $('#docTypePick input[name="docType"]:checked');
      const docType = checked ? checked.value : 'health_cert';
      const crewName = $('#docCrew').value.trim();
      if (!storeId) { err.textContent = '지점을 선택해 주세요.'; return; }
      if (!pending.length) { err.textContent = '사진을 1장 이상 선택해 주세요.'; return; }

      const btn = $('#saveDoc');
      btn.disabled = true;
      const docId = newDocId();
      const paths = [];
      try {
        for (let i = 0; i < pending.length; i += 1) {
          btn.textContent = '사진 올리는 중… (' + (i + 1) + '/' + pending.length + ')';
          const blob = await shrinkImage(pending[i].file, 1400, 0.82);
          const path = await DB.uploadStoreDocumentImage(storeId, docId, blob, i);
          paths.push(path);
        }
        btn.textContent = '등록 중…';
        await DB.createStoreDocument({ id: docId, storeId, docType, crewName, memo: '', images: paths });
        pending.forEach((p) => URL.revokeObjectURL(p.preview));
        closeModal();
        if (hq && state.docStoreFilter !== 'all' && state.docStoreFilter !== storeId) state.docStoreFilter = storeId;
        await loadDocs();
        toast(docTypeLabel(docType) + ' 사진을 등록했습니다.');
      } catch (e2) {
        btn.disabled = false;
        btn.textContent = '등록';
        err.textContent = e2.message || '등록에 실패했습니다.';
        if (paths.length) {
          try { await DB.deleteStoreDocFiles(paths); } catch (e3) { /* 남은 파일은 본사가 정리 */ }
        }
      }
    });
  }

  function confirmDeleteDoc(doc) {
    openConfirm('서류 삭제',
      '「' + esc(storeName(doc.storeId) + ' · ' + docTypeLabel(doc.docType)) + '」 서류 사진 ' + (doc.images || []).length + '장을 삭제합니다.<br>삭제한 사진은 되돌릴 수 없습니다.',
      '삭제', async () => {
        await DB.deleteStoreDocument(doc);
        closeModal();
        await loadDocs();
        toast('서류를 삭제했습니다.');
      }, true);
  }

  /* ---------- Ops (매장 운영 단축 · 연장) ---------- */
  /* 점주가 서식을 고르면 제목·내용이 그 서식으로 채워집니다.
     「ㅇ」 부분만 실제 날짜·시간으로 바꿔 등록하는 방식입니다. */
  const OPS_TEMPLATES = [
    {
      id: 'shorten',
      label: '매장운영단축',
      badge: '영업단축',
      desc: '영업을 일찍 마감할 때',
      title: 'ㅇ월ㅇ일 매장운영단축건',
      body: 'ㅇ월ㅇ일 ㅇ시ㅇ분 부터 ㅇ시ㅇ분까지 영업중단\n사유: '
    },
    {
      id: 'extend',
      label: '매장운영연장',
      badge: '영업연장',
      desc: '영업시간을 늘릴 때',
      title: 'ㅇ월ㅇ일 매장운영연장건',
      body: 'ㅇ월ㅇ일 ㅇ시ㅇ분 부터 ㅇ시ㅇ분까지 영업연장\n사유: '
    }
  ];
  const opsTemplate = (id) => OPS_TEMPLATES.find((t) => t.id === id) || OPS_TEMPLATES[0];

  async function loadOps() {
    state.opsLoading = true;
    try {
      state.ops = await DB.listOpsPosts();
    } catch (err) {
      state.ops = [];
      toast(err.message || 'Ops 글을 불러오지 못했습니다.');
    } finally {
      state.opsLoading = false;
    }
    renderOps();
  }

  function renderOps() {
    const host = $('#opsList');
    if (!host) return;
    const hq = isHQ();
    const sub = $('#opsSub');
    if (sub) sub.textContent = hq
      ? '지점에서 올린 매장 운영 단축·연장 건을 지점별로 확인합니다.'
      : '매장 운영 단축·연장 건을 서식으로 등록해 본사에 알립니다. 우리 지점 글만 보입니다.';

    /* 서식 필터 */
    $$('#opsTypeChips .filter').forEach((b) => b.classList.toggle('is-active', b.dataset.opsType === state.opsTypeFilter));

    /* 본사: 지점 필터 */
    const chips = $('#opsStoreChips');
    if (chips) {
      chips.hidden = !hq;
      if (hq) {
        const tabs = [{ id: 'all', name: '전체' }].concat(STORE_PROFILES.map((s) => ({ id: s.id, name: s.name })));
        if (!tabs.some((t) => t.id === state.opsStoreFilter)) state.opsStoreFilter = 'all';
        chips.innerHTML = tabs.map((t) => {
          const count = t.id === 'all' ? state.ops.length : state.ops.filter((o) => o.storeId === t.id).length;
          return '<button type="button" class="filter' + (t.id === state.opsStoreFilter ? ' is-active' : '') + '" data-ops-store="' + esc(t.id) + '" role="tab" aria-selected="' + (t.id === state.opsStoreFilter) + '">' +
            esc(t.name) + (count ? ' <em class="si-chip-count">' + count + '</em>' : '') + '</button>';
        }).join('');
      }
    }

    const list = state.ops.filter((o) => {
      if (state.opsTypeFilter !== 'all' && o.templateType !== state.opsTypeFilter) return false;
      if (hq && state.opsStoreFilter !== 'all' && o.storeId !== state.opsStoreFilter) return false;
      return true;
    });

    if (!list.length) {
      host.innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">🗓️</span>' +
        '<p class="empty-title">' + (state.opsLoading ? '불러오는 중…' : '등록된 Ops 글이 없습니다.') + '</p>' +
        '<p class="empty-text">' + (hq
          ? '지점에서 매장 운영 단축·연장 건을 등록하면 지점별로 모입니다.'
          : '「등록」을 눌러 서식을 고르고 우리 지점 운영 변동을 올려 주세요.') + '</p></div>';
      return;
    }

    host.innerHTML = list.map((o) => {
      const t = opsTemplate(o.templateType);
      const canDelete = hq || (o.authorId && o.authorId === state.userId);
      return '<article class="op-card">' +
        '<div class="op-top">' +
          '<span class="op-badge is-' + esc(t.id) + '">' + esc(t.badge) + '</span>' +
          '<span class="mini-tag">' + esc(o.storeName || storeName(o.storeId)) + '</span>' +
          '<span class="sd-date">' + fmtDate(o.createdAt) + '</span>' +
        '</div>' +
        '<p class="op-title">' + esc(o.title) + '</p>' +
        '<p class="op-body">' + esc(o.content) + '</p>' +
        '<div class="op-foot">' +
          '<span class="op-meta">작성 ' + esc(o.authorName || (hq ? '본사' : '점주')) + ' · ' + fmtDateTime(o.createdAt) + '</span>' +
          (canDelete ? '<button type="button" class="sd-del" data-ops-delete="' + esc(o.id) + '" aria-label="글 삭제">삭제</button>' : '') +
        '</div>' +
      '</article>';
    }).join('');
  }

  function openOpsForm() {
    const hq = isHQ();
    const defaultStore = hq
      ? (state.opsStoreFilter !== 'all' ? state.opsStoreFilter : STORE_PROFILES[0].id)
      : state.storeId;
    const storeField = hq
      ? '<label class="field-label" for="opsStore">지점</label>' +
        '<select id="opsStore">' + STORE_PROFILES.map((s) =>
          '<option value="' + esc(s.id) + '"' + (s.id === defaultStore ? ' selected' : '') + '>' + esc(s.name) + '</option>'
        ).join('') + '</select>'
      : '<p class="hint-box">' + esc(storeName(state.storeId)) + ' 명의로 등록됩니다. 다른 지점 글은 볼 수 없습니다.</p>';

    openModal('Ops 글 등록', '' +
      '<div class="form-grid">' +
        storeField +
        '<label class="field-label" style="margin-top:10px">서식 선택</label>' +
        '<div class="sd-type-pick" id="opsTypePick">' +
          OPS_TEMPLATES.map((t, i) =>
            '<label class="sd-type-opt">' +
              '<input type="radio" name="opsTemplate" value="' + esc(t.id) + '"' + (i === 0 ? ' checked' : '') + '>' +
              '<span class="sd-type-box"><strong>' + (i + 1) + '. ' + esc(t.label) + '</strong><small>' + esc(t.desc) + '</small></span>' +
            '</label>'
          ).join('') +
        '</div>' +
        '<label class="field-label" for="opsTitle" style="margin-top:12px">제목</label>' +
        '<input class="text-input" id="opsTitle" maxlength="120" placeholder="예) 12월 6일 매장운영단축건">' +
        '<label class="field-label" for="opsContent" style="margin-top:10px">내용</label>' +
        '<textarea id="opsContent" rows="6" maxlength="2000" placeholder="예) 12월 6일 18시00분 부터 20시00분까지 영업중단"></textarea>' +
        '<p class="field-hint">서식을 고르면 제목·내용이 자동으로 채워집니다. 「ㅇ」 부분을 실제 날짜·시간으로 바꿔 주세요.</p>' +
        '<p class="form-error" id="opsError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="saveOps" type="button">등록</button></div>');

    /* 서식 적용 — 서식을 바꾸면 제목·내용이 그 서식으로 바뀌고,
       이미 적어 둔 「사유」 뒷부분은 살립니다. */
    function applyTemplate(id) {
      const t = opsTemplate(id);
      const titleEl = $('#opsTitle');
      const bodyEl = $('#opsContent');
      const reasonMatch = String(bodyEl.value || '').match(/사유:\s*([\s\S]*)$/);
      const prevReason = (reasonMatch && reasonMatch[1] ? reasonMatch[1] : '').trim();
      titleEl.value = t.title;
      bodyEl.value = t.body + prevReason;
    }
    applyTemplate('shorten');

    $('#opsTypePick').addEventListener('change', (e) => {
      const picked = e.target.closest('input[name="opsTemplate"]');
      if (!picked) return;
      applyTemplate(picked.value);
      $('#opsError').textContent = '';
    });

    $('#saveOps').addEventListener('click', async () => {
      const err = $('#opsError');
      err.textContent = '';
      const storeId = hq ? $('#opsStore').value : state.storeId;
      const checked = $('#opsTypePick input[name="opsTemplate"]:checked');
      const templateType = checked ? checked.value : 'shorten';
      const title = $('#opsTitle').value.trim();
      const content = $('#opsContent').value.trim();
      if (!storeId) { err.textContent = '지점을 선택해 주세요.'; return; }
      if (!title) { err.textContent = '제목을 입력해 주세요.'; return; }
      if (!content) { err.textContent = '내용을 입력해 주세요.'; return; }

      const btn = $('#saveOps');
      btn.disabled = true;
      btn.textContent = '등록 중…';
      try {
        await DB.createOpsPost({ storeId, templateType, title, content });
        closeModal();
        if (hq && state.opsStoreFilter !== 'all' && state.opsStoreFilter !== storeId) state.opsStoreFilter = storeId;
        await loadOps();
        toast(opsTemplate(templateType).badge + ' 글을 등록했습니다.');
      } catch (e2) {
        btn.disabled = false;
        btn.textContent = '등록';
        err.textContent = e2.message || '등록에 실패했습니다.';
      }
    });
  }

  function confirmDeleteOps(post) {
    openConfirm('Ops 글 삭제',
      '「' + esc(post.storeName || storeName(post.storeId)) + ' · ' + esc(opsTemplate(post.templateType).badge) + '」 ' + esc(post.title) + ' 글을 삭제합니다.<br>삭제한 글은 되돌릴 수 없습니다.',
      '삭제', async () => {
        await DB.deleteOpsPost(post);
        closeModal();
        await loadOps();
        toast('Ops 글을 삭제했습니다.');
      }, true);
  }

  /* ---------- 매뉴얼 · 레시피 ---------- */
  const MANUAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3z"/><path d="M17 7h2v16"/></svg>';
  const RECIPE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18"/><path d="M6 8h9l-1.5 3L15 14H6z"/></svg>';

  /* 본문 표기 규칙 → HTML
     # 소제목 / 1. 단계 / - 불릿 / ! 주의 / * 팁 / | 표 */
  function manualTableHtml(rows) {
    const clean = rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
    if (!clean.length) return '';
    const head = clean[0];
    const rest = clean.slice(1);
    return '<div class="table-scroll"><table class="guide-table"><thead><tr>' +
      head.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      rest.map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }

  function renderManualBody(body) {
    const lines = String(body == null ? '' : body).split(/\r?\n/);
    const out = [];
    let list = null;
    const flush = () => { if (list) { out.push('</' + list + '>'); list = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) { flush(); continue; }
      if (line.charAt(0) === '|') {
        flush();
        const rows = [];
        while (i < lines.length && lines[i].trim().charAt(0) === '|') {
          const cells = lines[i].trim().split('|');
          rows.push(cells.slice(1, cells.length - 1).map((c) => c.trim()));
          i += 1;
        }
        i -= 1;
        out.push(manualTableHtml(rows));
        continue;
      }
      if (line.slice(0, 2) === '# ') { flush(); out.push('<h4 class="manual-h">' + esc(line.slice(2)) + '</h4>'); continue; }
      if (line.slice(0, 2) === '! ') { flush(); out.push('<p class="manual-caution">' + esc(line.slice(2)) + '</p>'); continue; }
      if (line.slice(0, 2) === '* ') { flush(); out.push('<p class="manual-note">' + esc(line.slice(2)) + '</p>'); continue; }
      if (line.slice(0, 2) === '- ') {
        if (list !== 'ul') { flush(); list = 'ul'; out.push('<ul class="manual-list">'); }
        out.push('<li>' + esc(line.slice(2)) + '</li>');
        continue;
      }
      const step = line.match(/^(\d+)\.\s+(.*)$/);
      if (step) {
        if (list !== 'ol') { flush(); list = 'ol'; out.push('<ol class="manual-steps">'); }
        out.push('<li>' + esc(step[2]) + '</li>');
        continue;
      }
      flush();
      out.push('<p class="manual-p">' + esc(line) + '</p>');
    }
    flush();
    return out.join('');
  }

  function manualCategories() {
    const seen = [];
    (state.manuals.manual || []).forEach((m) => {
      const c = m.category || '기타';
      if (seen.indexOf(c) < 0) seen.push(c);
    });
    return seen;
  }

  function manualArticleCard(m, group, open) {
    const isManual = group === 'manual';
    return '<details class="manual-card manual-article"' + (open ? ' open' : '') + '>' +
      '<summary>' +
        '<span class="manual-icon">' + (isManual ? MANUAL_ICON : RECIPE_ICON) + '</span>' +
        '<span class="manual-title"><strong>' + esc(m.title) + '</strong>' +
          (m.summary ? '<small>' + esc(m.summary) + '</small>' : '') + '</span>' +
        '<span class="manual-chev" aria-hidden="true">⌄</span>' +
      '</summary>' +
      '<div class="manual-body">' + renderManualBody(m.body) +
        (isHQ() ? '<div class="manual-body-foot"><button type="button" class="btn btn-ghost btn-sm" data-manual-edit="' + esc(m.id) + '" data-manual-group="' + group + '">이 글 수정</button></div>' : '') +
      '</div></details>';
  }

  function renderManualList() {
    const host = $('#manualList');
    if (!host) return;
    const cats = ['전체'].concat(manualCategories());
    if (cats.indexOf(state.manualCat) < 0) state.manualCat = '전체';
    const chipHost = $('#manualCatChips');
    if (chipHost) {
      chipHost.innerHTML = cats.map((c) =>
        '<button type="button" class="filter' + (c === state.manualCat ? ' is-active' : '') + '" data-manual-cat="' + esc(c) + '" role="tab" aria-selected="' + (c === state.manualCat) + '">' + esc(c) + '</button>'
      ).join('');
    }
    const q = state.manualSearch.trim().toLowerCase();
    const items = (state.manuals.manual || []).filter((m) => {
      /* 검색어가 있으면 카테고리 구분 없이 전체에서 찾습니다. */
      if (!q && state.manualCat !== '전체' && (m.category || '기타') !== state.manualCat) return false;
      if (!q) return true;
      return ((m.title || '') + ' ' + (m.summary || '') + ' ' + (m.body || '') + ' ' + (m.category || '')).toLowerCase().indexOf(q) >= 0;
    });
    if (!items.length) {
      host.innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">🔍</span>' +
        '<p class="empty-title">' + (q ? '검색 결과가 없습니다.' : '등록된 매뉴얼이 없습니다.') + '</p>' +
        '<p class="empty-text">' + (q ? '다른 검색어로 찾아보세요. (예: 손씻기, 173℃, 소분)' : '본사 관리자 설정에서 매뉴얼을 추가할 수 있습니다.') + '</p></div>';
      return;
    }
    const groups = [];
    items.forEach((m) => {
      const name = m.category || '기타';
      let g = groups.filter((x) => x.name === name)[0];
      if (!g) { g = { name: name, list: [] }; groups.push(g); }
      g.list.push(m);
    });
    let opened = false;
    host.innerHTML = groups.map((g) =>
      '<section class="manual-group">' +
        '<div class="section-head"><h2>' + esc(g.name) + '</h2><span class="section-count">' + g.list.length + '개</span></div>' +
        '<div class="manual-grid">' + g.list.map((m) => {
          const open = !opened && state.manualCat !== '전체' ? (opened = true) : false;
          return manualArticleCard(m, 'manual', open);
        }).join('') + '</div>' +
      '</section>'
    ).join('');
  }

  /* 조리 레시피 카테고리 — '버거'/'사이드'/'핫도그'는 레시피가 0건이어도 항상 칩·선택지에 보입니다. */
  const RECIPE_CATS = ['버거', '사이드', '핫도그'];
  function recipeCategories() {
    const seen = RECIPE_CATS.slice();
    (state.manuals.recipe || []).forEach((r) => {
      const c = r.category || '버거';
      if (seen.indexOf(c) < 0) seen.push(c);
    });
    return seen;
  }

  function renderRecipes() {
    const host = $('#recipeList');
    if (!host) return;
    const all = state.manuals.recipe || [];
    const empty = $('#recipeEmpty');
    if (empty) empty.hidden = all.length > 0;
    const btn = $('#recipeAdminBtn');
    if (btn) btn.hidden = !isHQ();

    const cats = ['전체'].concat(recipeCategories());
    if (cats.indexOf(state.recipeCat) < 0) state.recipeCat = '전체';
    const chipHost = $('#recipeCatChips');
    if (chipHost) {
      chipHost.innerHTML = cats.map((c) => {
        const count = c === '전체' ? all.length : all.filter((r) => (r.category || '버거') === c).length;
        return '<button type="button" class="filter' + (c === state.recipeCat ? ' is-active' : '') + '" data-recipe-cat="' + esc(c) + '" role="tab" aria-selected="' + (c === state.recipeCat) + '">' +
          esc(c) + (count ? ' <em class="si-chip-count">' + count + '</em>' : '') + '</button>';
      }).join('');
    }

    const list = state.recipeCat === '전체' ? all : all.filter((r) => (r.category || '버거') === state.recipeCat);
    if (!list.length) {
      host.innerHTML = all.length
        ? '<div class="empty-line">「' + esc(state.recipeCat) + '」 카테고리에 등록된 레시피가 없습니다.</div>'
        : '';
      return;
    }

    const groups = [];
    list.forEach((r) => {
      const name = r.category || '버거';
      let g = groups.filter((x) => x.name === name)[0];
      if (!g) { g = { name: name, list: [] }; groups.push(g); }
      g.list.push(r);
    });
    let opened = false;
    host.innerHTML = groups.map((g) =>
      '<section class="manual-group">' +
        '<div class="section-head"><h2>' + esc(g.name) + '</h2><span class="section-count">' + g.list.length + '개</span></div>' +
        '<div class="manual-grid">' + g.list.map((r) => {
          const open = !opened && state.recipeCat !== '전체' ? (opened = true) : false;
          return manualArticleCard(r, 'recipe', open);
        }).join('') + '</div>' +
      '</section>'
    ).join('');
  }

  function renderChecklist() {
    ['open', 'close'].forEach((group) => {
      const ul = $('[data-checklist="' + group + '"]');
      if (!ul) return;
      const items = state.manuals[group] || [];
      ul.innerHTML = items.map((item) => {
        const checked = !!state.checklist[item.id];
        return '<label class="check-item"><input type="checkbox" data-check="' + esc(item.id) + '"' + (checked ? ' checked' : '') + '><span>' + esc(item.label) + '</span></label>';
      }).join('') || '<li class="manual-empty">등록된 항목이 없습니다.</li>';
    });
    renderChecklistProgress();
  }

  function renderChecklistProgress() {
    const items = (state.manuals.open || []).concat(state.manuals.close || []);
    const done = items.filter((item) => !!state.checklist[item.id]).length;
    const p = $('#checkProgress');
    if (p) p.textContent = '오늘 체크 ' + done + '/' + items.length;
  }

  /* ---------- 게시판 (점주 글은 비공개) ---------- */
  function renderPosts() {
    const note = $('#boardPrivacyNote');
    if (note) note.hidden = isHQ();
    $('#postList').innerHTML = state.posts.length ? state.posts.map((p) => {
      const answered = p.comments.length > 0;
      return '<button class="post-card" data-open-post="' + esc(p.id) + '">' +
        '<div class="post-top">' +
          '<span class="state-pill' + (answered ? ' is-answered' : '') + '">' + (answered ? '답변완료' : '답변대기') + '</span>' +
          (isHQ()
            ? '<span class="mini-tag">' + esc(storeName(p.storeId)) + '</span>'
            : '<span class="mini-tag private-tag" title="본사 관리자와 작성자 본인만 볼 수 있습니다">비공개</span>') +
        '</div>' +
        '<p class="post-title">' + esc(p.title) + '</p>' +
        '<p class="post-snippet">' + esc(p.body.slice(0, 80)) + '</p>' +
        '<div class="post-foot">' +
          '<span class="post-date">' + fmtDate(p.date) + '</span>' +
          (answered ? '<span class="reply-count">답변 ' + p.comments.length + '</span>' : '') +
        '</div>' +
      '</button>';
    }).join('') : '<div class="empty-line">등록된 글이 없습니다. 첫 건의를 남겨보세요.</div>';
  }

  function openPost(id) {
    const p = state.posts.find((x) => x.id === id);
    if (!p) return;
    const comments = p.comments.length
      ? p.comments.map((c) => '<div class="comment' + (c.by === 'owner' ? ' is-mine' : '') + '">' +
          '<div class="comment-head"><strong>' + esc(c.name) + '</strong><span>' + fmtDateTime(c.date) + '</span></div>' +
          '<p>' + esc(c.body) + '</p></div>').join('')
      : '<p class="empty-line" style="padding:14px 0">아직 답변이 없습니다.</p>';

    openModal('건의 · 소통', '' +
      '<div class="post-top" style="margin-bottom:8px">' +
        '<span class="state-pill' + (p.comments.length ? ' is-answered' : '') + '">' + (p.comments.length ? '답변완료' : '답변대기') + '</span>' +
        (isHQ()
          ? '<span class="mini-tag">' + esc(storeName(p.storeId)) + '</span>'
          : '<span class="mini-tag private-tag">비공개</span>') +
        '<span class="post-date">' + (isHQ() ? esc(storeName(p.storeId)) + ' · ' : '') + fmtDateTime(p.date) + '</span>' +
      '</div>' +
      '<h3 style="font-size:16px;font-weight:800;letter-spacing:-.02em;margin-bottom:10px">' + esc(p.title) + '</h3>' +
      '<p class="thread-post" style="margin-bottom:16px">' + esc(p.body) + '</p>' +
      (isHQ() ? '' : '<p class="hint-box" style="margin-bottom:14px">이 글은 <strong>본사 관리자와 작성자 본인에게만</strong> 공개됩니다. 다른 지점 점주에게는 보이지 않습니다.</p>') +
      '<h4 style="font-size:12.5px;font-weight:800;color:var(--mute);margin-bottom:8px">본사 답변 ' + p.comments.length + '</h4>' +
      '<div class="thread">' + comments + '</div>' +
      (isHQ() ? '<div class="thread-form"><label class="field-label" for="replyBody">답변 작성</label>' +
        '<textarea class="text-input" id="replyBody" rows="3" placeholder="점주에게 전달할 답변을 입력하세요."></textarea>' +
        '<p class="form-error" id="replyError"></p>' +
        '<div class="form-actions"><button class="btn btn-danger btn-sm" type="button" data-delete-post="' + esc(p.id) + '" style="margin-right:auto">삭제</button>' +
        '<button class="btn btn-ghost" data-close-modal>닫기</button>' +
        '<button class="btn btn-primary" data-reply="' + esc(p.id) + '">답변 등록</button></div></div>'
        : '<div class="form-actions"><button class="btn btn-ghost" data-close-modal>닫기</button></div>'));
  }

  /* 본사(hq) 전용 — 건의 글 삭제 (본사 답변은 ON DELETE CASCADE 로 함께 삭제) */
  function confirmDeletePost(post) {
    if (!isHQ()) return;
    openConfirm('건의 글 삭제',
      '「' + esc(post.title) + '」 글을 삭제합니다.<br>본사 답변도 함께 삭제되고, 삭제한 글은 되돌릴 수 없습니다.',
      '글 삭제', async () => {
        await DB.deleteBoardPost(post.id);
        closeModal();
        await reloadAll();
        toast('건의 글을 삭제했습니다.');
      }, true);
  }

  /* ==========================================================================
     관리자 설정 (본사 관리자 전용)
     ========================================================================== */
  const MANUAL_GROUPS = ['manual', 'recipe', 'open', 'close'];
  const MANUAL_GROUP_META = {
    manual: { title: '매뉴얼 글', hint: '위생·온도·청소·응대 기준을 카테고리별로 관리합니다. 본문 줄바꿈 규칙(# 소제목, 1. 단계, - 불릿, ! 주의, * 팁, | 표)대로 화면에 서식이 잡힙니다.', addLabel: '매뉴얼 글 추가' },
    recipe: { title: '조리 레시피', hint: '레시피는 점주 화면의 레시피 메뉴에만 표시됩니다. 매뉴얼과 섞이지 않습니다.', addLabel: '레시피 추가' },
    open: { title: '오픈 체크리스트', hint: '영업 시작 전 확인 항목입니다.', addLabel: '항목 추가' },
    close: { title: '마감 체크리스트', hint: '영업 종료 후 확인 항목입니다.', addLabel: '항목 추가' }
  };
  const MANUAL_GROUPS_BY_TAB = { manuals: ['manual', 'open', 'close'], recipes: ['recipe'] };

  function renderAdmin() {
    if (!isHQ() || !$('#adminCatList')) return;
    const manualCount = (state.manuals.manual || []).length;
    const recipeCount = (state.manuals.recipe || []).length;
    const checkCount = (state.manuals.open || []).length + (state.manuals.close || []).length;
    $('#adminCatCount').textContent = state.categories.length;
    $('#adminItemCount').textContent = state.catalog.length;
    if ($('#adminManualCount')) $('#adminManualCount').textContent = manualCount;
    if ($('#adminRecipeCount')) $('#adminRecipeCount').textContent = recipeCount;
    if ($('#adminBackupCat')) $('#adminBackupCat').textContent = state.categories.length;
    if ($('#adminBackupItem')) $('#adminBackupItem').textContent = state.catalog.length;
    if ($('#adminBackupManual')) $('#adminBackupManual').textContent = manualCount;
    if ($('#adminBackupRecipe')) $('#adminBackupRecipe').textContent = recipeCount;
    if ($('#adminBackupCheck')) $('#adminBackupCheck').textContent = checkCount;
    if ($('#adminMemberCount')) $('#adminMemberCount').textContent = (state.members || []).length;

    $$('#adminTabs [data-admin-tab]').forEach((b) => {
      const on = b.dataset.adminTab === state.adminTab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    $$('[data-admin-panel]').forEach((p) => { p.hidden = p.dataset.adminPanel !== state.adminTab; });

    renderAdminCategories();
    renderAdminItems();
    renderAdminManuals();
    renderAdminApplications();
    renderAdminMembers();
    renderAdminInvites();
    renderAdminBackup();
  }

  /* ---------- 관리자 설정 → 회원 관리 ---------- */
  function renderAdminMembers() {
    const host = $('#memberList');
    if (!host) return;
    const all = state.members || [];
    const hqCount = all.filter((m) => m.role === 'hq').length;
    const ownerCount = all.length - hqCount;
    if ($('#memberTotal')) $('#memberTotal').textContent = all.length;
    if ($('#memberHq')) $('#memberHq').textContent = hqCount;
    if ($('#memberOwner')) $('#memberOwner').textContent = ownerCount;
    if ($('#memberCountLine')) $('#memberCountLine').textContent = all.length + '명';

    $$('#memberChips [data-member-role]').forEach((b) => {
      const on = b.dataset.memberRole === state.memberRole;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });

    const q = (state.memberSearch || '').trim().toLowerCase();
    const list = all.filter((m) => {
      if (state.memberRole !== 'all' && m.role !== state.memberRole) return false;
      if (!q) return true;
      return [m.ownerName, m.storeName, m.loginId, m.role === 'hq' ? '본사 관리자' : '점주']
        .join(' ').toLowerCase().indexOf(q) >= 0;
    });

    if (!list.length) {
      host.innerHTML = '<p class="empty-line">' + (all.length ? '조건에 맞는 회원이 없습니다.' : '아직 가입한 회원이 없습니다.') + '</p>';
      return;
    }

    host.innerHTML = list.map((m) => {
      const hq = m.role === 'hq';
      const name = m.ownerName || (hq ? '본사 관리자' : '이름 미등록');
      const roleLabel = hq ? '본사 관리자' : '점주';
      const store = hq ? '본사' : (m.storeName || '지점 미지정');
      const meta = [store, '아이디 ' + (m.loginId || '-'), '가입 ' + fmtDate(m.joinedAt)].join(' · ');
      /* 로그인한 본인 행에는 추방 버튼 대신 「본인」 배지를 보여 줍니다. */
      const isSelf = !!state.userId && m.id === state.userId;
      const action = isSelf
        ? '<span class="invite-badge is-self" title="현재 로그인한 계정">본인</span>'
        : '<div class="admin-row-actions"><button type="button" class="btn btn-danger btn-sm" data-member-kick="' +
            esc(m.id) + '">추방</button></div>';
      return '<div class="admin-row" data-member-id="' + esc(m.id) + '">' +
        '<span class="member-avatar' + (hq ? ' is-hq' : '') + '">' + esc(name.slice(0, 1)) + '</span>' +
        '<span class="admin-row-main"><strong>' + esc(name) +
          '<span class="invite-badge ' + (hq ? 'is-hq' : 'is-owner') + '">' + roleLabel + '</span></strong>' +
          '<small>' + esc(meta) + '</small></span>' +
        action +
      '</div>';
    }).join('');
  }

  function renderAdminInvites() {
    const host = $('#inviteList');
    if (!host) return;
    const list = state.invites || [];
    const now = Date.now();
    host.innerHTML = list.length ? list.map((c) => {
      const used = !!c.usedBy;
      const expired = c.expiresAt && new Date(c.expiresAt).getTime() < now;
      const badge = used ? 'is-used' : expired ? 'is-dead' : 'is-live';
      const label = used ? '사용됨' : expired ? '만료됨' : '사용 가능';
      const hqCode = c.role === 'hq';
      const roleTag = '<span class="invite-badge ' + (hqCode ? 'is-hq' : 'is-owner') + '">' + (hqCode ? '본사 관리자' : '점주') + '</span>';
      const store = hqCode ? '본사 (관리자)' : (c.storeName ? esc(c.storeName) : '가입 시 지점 선택');
      const meta = ['발급 ' + fmtDate(c.createdAt)].concat(
        c.expiresAt ? ['만료 ' + fmtDate(c.expiresAt)] : [],
        used && c.usedAt ? ['사용 ' + fmtDateTime(c.usedAt)] : []
      ).join(' · ');
      return '<div class="admin-row" data-invite-code="' + esc(c.code) + '">' +
        '<span class="admin-row-main"><strong>코드 ' + esc(c.code) + roleTag +
          '<span class="invite-badge ' + badge + '">' + label + '</span></strong>' +
          '<small>' + store + ' · ' + meta + (c.memo ? ' · ' + esc(c.memo) : '') + '</small></span>' +
        '<div class="admin-row-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm is-danger" data-invite-del="' + esc(c.code) + '">폐기</button>' +
        '</div>' +
      '</div>';
    }).join('') : '<p class="empty-line">발급된 초대 코드가 없습니다. 위에서 역할·지점을 고르고 코드를 발급해 주세요.</p>';
  }

  async function addInviteFromForm() {
    const role = $('#inviteRole') ? $('#inviteRole').value : 'owner';
    const storeId = role === 'hq' ? '' : ($('#inviteStore') ? $('#inviteStore').value : '');
    const memo = $('#inviteMemo') ? $('#inviteMemo').value.trim() : '';
    const code = $('#inviteCodeInput') ? $('#inviteCodeInput').value.trim() : '';
    const days = $('#inviteDays') ? $('#inviteDays').value : 14;
    try {
      state.invites = await DB.createInviteCode({ role, storeId, memo, code, days, allowChoice: !storeId });
      if ($('#inviteCodeInput')) $('#inviteCodeInput').value = '';
      if ($('#inviteMemo')) $('#inviteMemo').value = '';
      renderAdminInvites();
      toast(role === 'hq' ? '본사 관리자 초대 코드를 발급했습니다.' : '초대 코드를 발급했습니다.');
    } catch (err) { toast(err.message); }
  }

  function syncInviteRoleFields() {
    const hq = $('#inviteRole') && $('#inviteRole').value === 'hq';
    const store = $('#inviteStore');
    if (store) {
      store.disabled = !!hq;
      if (hq) store.value = '';
    }
    if ($('#inviteMemo')) $('#inviteMemo').placeholder = hq ? '메모 (예: 김기태 본사관리자)' : '메모 (선택)';
  }

  function renderAdminApplications() {
    const host = $('#adminAppList');
    if (!host) return;
    const list = state.applications || [];
    if ($('#adminAppCount')) $('#adminAppCount').textContent = list.length + '건';
    host.innerHTML = list.length ? list.map((a) =>
      '<div class="admin-row" data-app-id="' + esc(a.id) + '">' +
        '<span class="admin-row-main"><strong>' + esc(a.name) + ' · ' + esc(a.region) + '</strong>' +
          '<small>' + esc(a.phone) + ' · ' + fmtDateTime(a.date) + (a.receiptNo ? ' · 접수번호 ' + esc(a.receiptNo) : '') + '</small>' +
          (a.memo ? '<small class="app-memo">' + esc(a.memo) + '</small>' : '') + '</span>' +
      '</div>'
    ).join('') : '<p class="empty-line">아직 접수된 가맹 상담이 없습니다.</p>';
  }

  function renderAdminCategories() {
    const counts = {};
    state.catalog.forEach((it) => { counts[it.cat] = (counts[it.cat] || 0) + 1; });
    $('#adminCatList').innerHTML = state.categories.length ? state.categories.map((c) =>
      '<div class="admin-row" data-category="' + esc(c) + '">' +
        '<span class="admin-row-main"><strong>' + esc(c) + '</strong><small>품목 ' + (counts[c] || 0) + '개</small></span>' +
        '<div class="admin-row-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-cat-edit="' + esc(c) + '">이름 수정</button>' +
          '<button type="button" class="btn btn-ghost btn-sm is-danger" data-cat-del="' + esc(c) + '">삭제</button>' +
        '</div>' +
      '</div>'
    ).join('') : '<p class="empty-line">카테고리가 없습니다. 새 카테고리를 추가하세요.</p>';
  }

  function renderAdminItems() {
    const select = $('#adminItemCatFilter');
    if (select) {
      if (state.adminItemCat !== 'all' && !state.categories.includes(state.adminItemCat)) state.adminItemCat = 'all';
      select.innerHTML = ['<option value="all">전체 카테고리</option>']
        .concat(state.categories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>')).join('');
      select.value = state.adminItemCat;
    }
    const q = state.adminSearch.trim().toLowerCase();
    const rows = state.catalog.filter((it) =>
      (state.adminItemCat === 'all' || it.cat === state.adminItemCat) &&
      (!q || (it.name + ' ' + it.cat).toLowerCase().includes(q))
    );
    $('#adminItemList').innerHTML = rows.length ? rows.map((it) =>
      '<div class="admin-row admin-item-row' + (it.soldOut ? ' is-soldout' : '') + '" data-item-id="' + esc(it.id) + '">' +
        '<span class="item-cat">' + esc(it.cat) + '</span>' +
        '<span class="admin-row-main"><strong>' + esc(it.name) + (it.soldOut ? ' <span class="soldout-badge">품절</span>' : '') + '</strong>' +
          '<small>' + esc(it.unit || '규격 미지정') + ' · ' + won(it.price) + ' · ' + esc(it.note || '상온') + '</small></span>' +
        '<div class="admin-row-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-item-edit="' + esc(it.id) + '">수정</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-item-soldout="' + esc(it.id) + '">' + (it.soldOut ? '판매 재개' : '품절 처리') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm is-danger" data-item-del="' + esc(it.id) + '">삭제</button>' +
        '</div>' +
      '</div>'
    ).join('') : '<p class="empty-line">조건에 맞는 품목이 없습니다. 새 품목을 추가하세요.</p>';
  }

  function renderAdminManuals() {
    Object.keys(MANUAL_GROUPS_BY_TAB).forEach((tab) => {
      const host = $(tab === 'manuals' ? '#adminManualGroups' : '#adminRecipeGroups');
      if (!host) return;
      host.innerHTML = MANUAL_GROUPS_BY_TAB[tab].map((group) => {
        const meta = MANUAL_GROUP_META[group];
        const list = state.manuals[group] || [];
        const isDoc = group === 'manual' || group === 'recipe';
        const rows = list.map((m, i) =>
          '<div class="admin-row" data-manual-row="' + esc(m.id) + '">' +
            '<span class="admin-index">' + (i + 1) + '</span>' +
            (isDoc ? '<span class="item-cat">' + esc(m.category || (group === 'manual' ? '기타' : '버거')) + '</span>' : '' ) +
            '<span class="admin-row-main"><strong>' + esc(isDoc ? m.title : m.label) + '</strong>' +
              (isDoc && m.summary ? '<small>' + esc(m.summary) + '</small>' : '') + '</span>' +
            '<div class="admin-row-actions">' +
              '<button type="button" class="btn btn-ghost btn-sm" data-manual-edit="' + esc(m.id) + '" data-manual-group="' + group + '">수정</button>' +
              '<button type="button" class="btn btn-ghost btn-sm is-danger" data-manual-del="' + esc(m.id) + '" data-manual-group="' + group + '">삭제</button>' +
            '</div>' +
          '</div>'
        ).join('');
        const add = isDoc
          ? '<div class="admin-inline-form"><button type="button" class="btn btn-primary btn-sm" data-manual-add="' + group + '">+ ' + meta.addLabel + '</button></div>'
          : '<div class="admin-inline-form">' +
              '<input class="text-input" id="adminManualInput-' + group + '" maxlength="80" placeholder="새 체크 항목 입력">' +
              '<button type="button" class="btn btn-primary btn-sm" data-manual-add="' + group + '">' + meta.addLabel + '</button>' +
            '</div>';
        return '<section class="admin-group">' +
          '<div class="admin-group-head"><div><h3>' + meta.title + '</h3><p class="admin-hint">' + meta.hint + '</p></div>' +
            '<span class="admin-count">' + list.length + '개</span></div>' +
          add +
          '<div class="admin-list">' + (rows || '<p class="empty-line">등록된 항목이 없습니다.</p>') + '</div>' +
        '</section>';
      }).join('');
    });
  }

  async function renderAdminBackup() {
    const box = $('#adminBackupText');
    if (!box || box.dataset.dirty === 'true') return;
    const data = await DB.exportConfig();
    box.value = JSON.stringify(data, null, 2);
  }

  async function refreshCatalogData() {
    state.categories = await DB.listCategories();
    state.catalog = await DB.listItems();
    state.manuals = await DB.getManuals();
    if (state.catalogCat !== '전체' && !state.categories.includes(state.catalogCat)) state.catalogCat = '전체';
    if (state.adminItemCat !== 'all' && !state.categories.includes(state.adminItemCat)) state.adminItemCat = 'all';
    pruneCart();
    renderManualList();
    renderRecipes();
    renderCatalog();
    renderCart();
    renderChecklist();
    renderChecklistProgress();
    const box = $('#adminBackupText');
    if (box) box.dataset.dirty = 'false';
    renderAdmin();
  }

  function openConfirm(title, message, confirmLabel, onConfirm, danger) {
    openModal(title,
      '<p class="modal-text">' + message + '</p>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" id="confirmBtn" type="button">' + confirmLabel + '</button></div>');
    $('#confirmBtn').addEventListener('click', async () => {
      try { await onConfirm(); } catch (err) { toast(err.message); }
    });
  }

  async function addCategoryFromForm() {
    const input = $('#adminCatName');
    const name = input.value.trim();
    if (!name) { toast('카테고리 이름을 입력해 주세요.'); input.focus(); return; }
    try {
      await DB.createCategory(name);
      input.value = '';
      await refreshCatalogData();
      toast('카테고리 「' + name + '」를 추가했습니다.');
    } catch (err) { toast(err.message); }
  }

  function openCategoryRename(name) {
    openModal('카테고리 이름 수정',
      '<div class="form-grid">' +
        '<label class="field-label" for="catRename">카테고리 이름</label>' +
        '<input class="text-input" id="catRename" maxlength="20" value="' + esc(name) + '">' +
        '<p class="form-error" id="catRenameError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="catRenameSave" type="button">저장</button></div>');
    const save = async () => {
      const next = $('#catRename').value.trim();
      if (!next) { $('#catRenameError').textContent = '이름을 입력해 주세요.'; return; }
      if (next === name) { closeModal(); return; }
      try {
        await DB.updateCategory(name, next);
        closeModal();
        await refreshCatalogData();
        toast('카테고리 이름을 「' + next + '」로 변경했습니다.');
      } catch (err) { $('#catRenameError').textContent = err.message; }
    };
    $('#catRenameSave').addEventListener('click', save);
    $('#catRename').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $('#catRename').focus();
    $('#catRename').select();
  }

  function openCategoryDelete(name) {
    if (state.categories.length <= 1) { toast('카테고리는 최소 1개가 필요합니다.'); return; }
    const affected = state.catalog.filter((it) => it.cat === name);
    const others = state.categories.filter((c) => c !== name);
    const body = affected.length
      ? '<p class="modal-text">「' + esc(name) + '」 카테고리에 품목 <b>' + affected.length + '개</b>가 있습니다. 품목을 어떻게 처리할까요?</p>' +
        '<div class="form-grid">' +
          '<label class="radio-line"><input type="radio" name="catDelMode" value="move" checked><span>다른 카테고리로 이동</span></label>' +
          '<select id="catDelTarget">' + others.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select>' +
          '<label class="radio-line"><input type="radio" name="catDelMode" value="delete"><span>품목도 함께 삭제</span></label>' +
        '</div>'
      : '<p class="modal-text">「' + esc(name) + '」 카테고리를 삭제합니다. 등록된 품목이 없습니다.</p>';
    openModal('카테고리 삭제', body +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-danger" id="catDeleteSave" type="button">카테고리 삭제</button></div>');

    const target = $('#catDelTarget');
    if (target) {
      $$('input[name="catDelMode"]').forEach((radio) => {
        radio.addEventListener('change', () => { target.disabled = $('input[name="catDelMode"]:checked').value === 'delete'; });
      });
    }
    $('#catDeleteSave').addEventListener('click', async () => {
      const mode = affected.length ? $('input[name="catDelMode"]:checked').value : 'delete';
      try {
        const result = await DB.deleteCategory(name, { mode, to: target ? target.value : null });
        closeModal();
        await refreshCatalogData();
        toast('카테고리 「' + name + '」를 삭제했습니다.' + (result.removedItems ? ' 품목 ' + result.removedItems + '개 정리.' : ''));
      } catch (err) { toast(err.message); }
    });
  }

  function openItemModal(item) {
    const isNew = !item;
    if (!state.categories.length) {
      toast('먼저 카테고리를 추가해 주세요.');
      state.adminTab = 'categories';
      renderAdmin();
      return;
    }
    const selectedCat = item ? item.cat : (state.adminItemCat !== 'all' ? state.adminItemCat : state.categories[0]);
    const selectedNote = item ? item.note : '냉동';
    openModal(isNew ? '발주 품목 추가' : '품목 수정',
      '<div class="form-grid">' +
        '<label class="field-label" for="itemCat">카테고리</label>' +
        '<select id="itemCat">' + state.categories.map((c) => '<option' + (c === selectedCat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
        '<label class="field-label" for="itemName">품목명</label>' +
        '<input class="text-input" id="itemName" maxlength="40" placeholder="예) 콜라 1.25L" value="' + esc(item ? item.name : '') + '">' +
        '<div class="form-split">' +
          '<div><label class="field-label" for="itemUnit">규격 · 단위</label>' +
            '<input class="text-input" id="itemUnit" maxlength="30" placeholder="예) 1박스(24ea)" value="' + esc(item ? item.unit : '') + '"></div>' +
          '<div><label class="field-label" for="itemPrice">단가(원)</label>' +
            '<input class="text-input" id="itemPrice" type="number" min="0" step="100" placeholder="예) 18900" value="' + esc(item ? item.price : '') + '"></div>' +
        '</div>' +
        '<label class="field-label" for="itemNote">보관 구분</label>' +
        '<select id="itemNote">' + ['냉동', '냉장', '상온', '소모품'].map((n) => '<option' + (n === selectedNote ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
        '<label class="check-item" style="margin-top:8px"><input type="checkbox" id="itemSoldOut"' + (item && item.soldOut ? ' checked' : '') + '><span>품절(일시중지) 상태로 ' + (isNew ? '등록' : '유지') + '</span></label>' +
        '<p class="form-error" id="itemError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="itemSave" type="button">' + (isNew ? '추가' : '저장') + '</button></div>');

    const save = async () => {
      const priceRaw = $('#itemPrice').value.trim();
      const payload = {
        cat: $('#itemCat').value,
        name: $('#itemName').value.trim(),
        unit: $('#itemUnit').value.trim(),
        price: Number(priceRaw),
        note: $('#itemNote').value,
        soldOut: $('#itemSoldOut').checked
      };
      const err = $('#itemError');
      if (!payload.name) { err.textContent = '품목명을 입력해 주세요.'; return; }
      if (!payload.unit) { err.textContent = '규격 · 단위를 입력해 주세요.'; return; }
      if (!priceRaw || !Number.isFinite(payload.price) || payload.price < 0) { err.textContent = '단가를 0원 이상 숫자로 입력해 주세요.'; return; }
      try {
        if (isNew) await DB.createItem(payload);
        else await DB.updateItem(item.id, payload);
        closeModal();
        await refreshCatalogData();
        toast(isNew ? '품목을 추가했습니다. 발주 화면에 바로 반영됩니다.' : '품목 정보를 수정했습니다.');
      } catch (saveErr) { err.textContent = saveErr.message; }
    };
    $('#itemSave').addEventListener('click', save);
    $('#itemName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    $('#itemName').focus();
  }

  function openManualModal(group, item) {
    const isDoc = group === 'manual' || group === 'recipe';
    const isNew = !item;
    const inline = $('#adminManualInput-' + group);
    const prefill = isNew && inline ? inline.value.trim() : '';
    const label = group === 'manual' ? '매뉴얼 글' : group === 'recipe' ? '레시피' : '체크 항목';
    const title = (isNew ? label + ' 추가' : label + ' 수정');
    const cats = manualCategories();
    const catValue = item ? (item.category || '') : (state.manualCat !== '전체' ? state.manualCat : (cats[0] || '기본 수칙'));
    const recipeCatValue = item ? (item.category || '버거') : (state.recipeCat !== '전체' ? state.recipeCat : '버거');
    const fields = isDoc
      ? (group === 'manual'
          ? '<label class="field-label" for="manualCategory">카테고리</label>' +
            '<input class="text-input" id="manualCategory" list="manualCatOptions" maxlength="30" placeholder="예) 위생·교차오염" value="' + esc(catValue) + '">' +
            '<datalist id="manualCatOptions">' + cats.map((c) => '<option value="' + esc(c) + '"></option>').join('') + '</datalist>'
          : '<label class="field-label" for="manualCategory">카테고리</label>' +
            '<select id="manualCategory">' + recipeCategories().map((c) =>
              '<option value="' + esc(c) + '"' + (c === recipeCatValue ? ' selected' : '') + '>' + esc(c) + '</option>'
            ).join('') + '</select>') +
        '<label class="field-label" for="manualTitle">제목</label>' +
        '<input class="text-input" id="manualTitle" maxlength="60" placeholder="' + (group === 'manual' ? '예) 손 씻기 타이밍과 표준 수세법' : '예) 핫크런치 치킨버거 조립') + '" value="' + esc(item ? item.title : prefill) + '">' +
        '<label class="field-label" for="manualSummary">한 줄 요약</label>' +
        '<input class="text-input" id="manualSummary" maxlength="90" placeholder="목록에 함께 보여질 한 줄 설명" value="' + esc(item ? (item.summary || '') : '') + '">' +
        '<label class="field-label" for="manualBody">본문</label>' +
        '<textarea class="text-input manual-editor" id="manualBody" rows="12" spellcheck="false" placeholder="# 소제목 / 1. 단계 / - 불릿 / ! 주의 / * 팁 / | 표">' + esc(item ? (item.body || item.desc || '') : '') + '</textarea>' +
        '<p class="admin-hint">줄바꿈 기준: <b>#</b> 소제목 · <b>1.</b> 단계 · <b>-</b> 불릿 · <b>!</b> 주의(빨강) · <b>*</b> 팁(초록) · <b>|</b> 표(첫 줄이 머리행)</p>'
      : '<label class="field-label" for="manualLabel">체크 항목</label>' +
        '<input class="text-input" id="manualLabel" maxlength="80" placeholder="예) 아이스크림 냉동고 온도 확인" value="' + esc(item ? item.label : prefill) + '">';
    openModal(title, '<div class="form-grid">' + fields + '<p class="form-error" id="manualError"></p></div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="manualSave" type="button">' + (isNew ? '추가' : '저장') + '</button></div>');

    const save = async () => {
      const err = $('#manualError');
      let payload;
      if (isDoc) {
        const docTitle = $('#manualTitle').value.trim();
        const summary = $('#manualSummary').value.trim();
        const bodyText = $('#manualBody').value.trim();
        if (!docTitle) { err.textContent = '제목을 입력해 주세요.'; return; }
        payload = { title: docTitle, summary: summary, body: bodyText };
        if (group === 'manual') {
          const category = $('#manualCategory').value.trim();
          if (!category) { err.textContent = '카테고리를 입력해 주세요.'; return; }
          payload.category = category;
        } else {
          payload.category = $('#manualCategory').value || '버거';
        }
      } else {
        const itemLabel = $('#manualLabel').value.trim();
        if (!itemLabel) { err.textContent = '체크 항목을 입력해 주세요.'; return; }
        payload = { label: itemLabel };
      }
      try {
        if (isNew) await DB.createManualItem(group, payload);
        else await DB.updateManualItem(group, item.id, payload);
        closeModal();
        await refreshCatalogData();
        toast(isNew ? '항목을 추가했습니다.' : '항목을 수정했습니다.');
      } catch (saveErr) { err.textContent = saveErr.message; }
    };
    $('#manualSave').addEventListener('click', save);
    const first = $('#manualTitle') || $('#manualLabel');
    if (first) first.focus();
  }

  async function addManualFromInline(group) {
    if (group === 'manual' || group === 'recipe') { openManualModal(group, null); return; }
    const input = $('#adminManualInput-' + group);
    const label = input ? input.value.trim() : '';
    if (!label) { toast('추가할 체크 항목을 입력해 주세요.'); if (input) input.focus(); return; }
    try {
      await DB.createManualItem(group, { label });
      await refreshCatalogData();
      toast('체크 항목을 추가했습니다.');
    } catch (err) { toast(err.message); }
  }

  async function exportBackup() {
    const data = await DB.exportConfig();
    const json = JSON.stringify(data, null, 2);
    const box = $('#adminBackupText');
    if (box) { box.value = json; box.dataset.dirty = 'false'; }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'crunchs-portal-backup-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast('설정을 JSON으로 내보냈습니다.');
  }

  async function importBackup(text) {
    let summary;
    try {
      summary = await DB.importConfig(text);
    } catch (err) {
      toast(err.message);
      return false;
    }
    await refreshCatalogData();
    toast('설정을 가져왔습니다. 카테고리 ' + summary.categories + ' · 품목 ' + summary.items + ' · 매뉴얼 ' + summary.manuals + '개');
    return true;
  }

  /* ==========================================================================
     일매출
     ========================================================================== */
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const todayISO = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  };
  const thisMonth = () => todayISO().slice(0, 7);
  const saleDayLabel = (dateStr) => {
    const d = new Date(String(dateStr) + 'T00:00:00');
    if (isNaN(d.getTime())) return String(dateStr);
    return (d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' (' + dayNames[d.getDay()] + ')';
  };
  const salesScope = () => (isHQ() ? state.salesStoreFilter : state.storeId);

  /* 선택한 달의 1일~오늘(지난 달은 말일)을 최신 날짜부터 나열 */
  function salesDays() {
    const parts = String(state.salesMonth || '').split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    if (!y || !m) return [];
    const lastDay = new Date(y, m, 0).getDate();
    const now = new Date();
    const isCurrent = (y === now.getFullYear() && m === now.getMonth() + 1);
    const maxDay = isCurrent ? now.getDate() : lastDay;
    const out = [];
    for (let d = maxDay; d >= 1; d -= 1) out.push(y + '-' + pad2(m) + '-' + pad2(d));
    return out;
  }

  /* 두 번째 가게(타코 크런치·크런치스낵바) 브랜드가 있는 지점 — 전 지점 운영 */
  const TACO_STORE_IDS = ['yangsan', 'gimhae_bnb', 'busan_gwangan', 'pohang_idong'];
  const storeHasTaco = (id) => TACO_STORE_IDS.includes(String(id));

  function salesStats(rows) {
    return rows.reduce((a, r) => {
      const baemin = Number(r.baemin || 0);
      const coupang = Number(r.coupang || 0);
      const tacoBaemin = Number(r.tacoBaemin || 0);
      const tacoCoupang = Number(r.tacoCoupang || 0);
      const hall = Number(r.hall || 0);
      const bo = Number(r.baeminOrders || 0);
      const co = Number(r.coupangOrders || 0);
      const tbo = Number(r.tacoBaeminOrders || 0);
      const tco = Number(r.tacoCoupangOrders || 0);
      /* 브랜드별 */
      a.crunchBaemin += baemin; a.crunchCoupang += coupang;
      a.tacoBaemin += tacoBaemin; a.tacoCoupang += tacoCoupang;
      a.crunch += baemin + coupang;
      a.taco += tacoBaemin + tacoCoupang;
      /* 채널 합계 = 두 브랜드 합 */
      a.baemin += baemin + tacoBaemin;
      a.coupang += coupang + tacoCoupang;
      a.hall += hall;
      a.total += baemin + coupang + tacoBaemin + tacoCoupang + hall;
      a.baeminOrders += bo + tbo;
      a.coupangOrders += co + tco;
      a.crunchOrders += bo + co;
      a.tacoOrders += tbo + tco;
      a.crunchBaeminOrders += bo;
      a.crunchCoupangOrders += co;
      a.tacoBaeminOrders += tbo;
      a.tacoCoupangOrders += tco;
      a.hallOrders += Number(r.hallOrders || 0);
      return a;
    }, {
      total: 0, baemin: 0, coupang: 0, hall: 0, crunch: 0, taco: 0,
      crunchBaemin: 0, crunchCoupang: 0, tacoBaemin: 0, tacoCoupang: 0,
      baeminOrders: 0, coupangOrders: 0, hallOrders: 0, crunchOrders: 0, tacoOrders: 0,
      crunchBaeminOrders: 0, crunchCoupangOrders: 0, tacoBaeminOrders: 0, tacoCoupangOrders: 0
    });
  }

  async function loadSales() {
    if (!state.salesMonth) state.salesMonth = thisMonth();
    state.salesLoading = true;
    renderSales();
    try {
      state.sales = await DB.listDailySales({ month: state.salesMonth, storeId: salesScope() });
    } catch (err) {
      state.sales = [];
      toast(err.message || '매출을 불러오지 못했습니다.');
    } finally {
      state.salesLoading = false;
      renderSales();
    }
  }

  function renderSales() {
    if (!$('#salesTable')) return;
    const hq = isHQ();
    if (!state.salesMonth) state.salesMonth = thisMonth();
    if (saleMonthInput()) saleMonthInput().value = state.salesMonth;

    /* 지점 필터 (본사 전용) */
    const filter = $('#salesStoreFilter');
    if (filter) {
      filter.hidden = !hq;
      if (hq) {
        filter.innerHTML = '<button class="filter' + (state.salesStoreFilter === 'all' ? ' is-active' : '') + '" data-sale-store="all">전체 지점</button>' +
          STORE_PROFILES.map((s) => '<button class="filter' + (state.salesStoreFilter === s.id ? ' is-active' : '') + '" data-sale-store="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('');
      }
    }
    const addBtn = $('#salesAddBtn');
    if (addBtn) addBtn.hidden = !hq;
    const note = $('#salesOwnerNote');
    if (note) note.hidden = hq;
    const sub = $('#salesSub');
    if (sub) {
      sub.textContent = hq
        ? '지점·날짜별 매출을 등록·수정합니다. 배민 · 쿠팡이츠 · 홀·포장을 한 번에 넣을 수 있습니다.'
        : storeName(state.storeId) + ' 매출 조회 · 홀·포장 매출을 직접 입력할 수 있습니다.';
    }

    /* 타코 크런치 컬럼 노출 여부 — 두 번째 가게 운영 지점(전체 지점 조회 포함) */
    const showTaco = hq
      ? (state.salesStoreFilter === 'all' || storeHasTaco(state.salesStoreFilter))
      : storeHasTaco(state.storeId);

    /* 요약 카드 */
    const st = salesStats(state.sales);
    const monthLabel = (function () {
      const p = String(state.salesMonth).split('-');
      return Number(p[0]) + '년 ' + Number(p[1]) + '월';
    })();
    const scopeLabel = !hq ? storeName(state.storeId) : (state.salesStoreFilter === 'all' ? '전체 지점' : storeName(state.salesStoreFilter));
    if ($('#salesTotal')) $('#salesTotal').textContent = won(st.total);
    if ($('#salesTotalFoot')) $('#salesTotalFoot').textContent = monthLabel + ' · ' + scopeLabel;
    if ($('#salesBaemin')) $('#salesBaemin').textContent = won(st.baemin);
    if ($('#salesBaeminFoot')) {
      $('#salesBaeminFoot').textContent = showTaco
        ? '크런치 ' + won(st.crunchBaemin) + ' · 타코 ' + won(st.tacoBaemin) + ' / ' + st.baeminOrders.toLocaleString('ko-KR') + '건'
        : st.baeminOrders.toLocaleString('ko-KR') + '건';
    }
    if ($('#salesCoupang')) $('#salesCoupang').textContent = won(st.coupang);
    if ($('#salesCoupangFoot')) {
      $('#salesCoupangFoot').textContent = showTaco
        ? '크런치 ' + won(st.crunchCoupang) + ' · 타코 ' + won(st.tacoCoupang) + ' / ' + st.coupangOrders.toLocaleString('ko-KR') + '건'
        : st.coupangOrders.toLocaleString('ko-KR') + '건';
    }
    if ($('#salesHall')) $('#salesHall').textContent = won(st.hall);
    if ($('#salesHallFoot')) $('#salesHallFoot').textContent = st.hallOrders ? st.hallOrders.toLocaleString('ko-KR') + '건 · 현장 결제' : '현장 결제';

    /* 브랜드별 합계 카드 (가게 각각 + 합계) */
    const brandEl = $('#salesBrandSummary');
    if (brandEl) {
      brandEl.hidden = !showTaco;
      if (showTaco) {
        const brandCard = (kind, name, baemin, baeminOrders, coupang, coupangOrders, total, totalOrders) =>
          '<div class="sales-brand-card sales-brand-card--' + kind + '">' +
            '<div class="sales-brand-head"><strong>' + esc(name) + '</strong><small>' + esc(monthLabel) + ' · ' + totalOrders.toLocaleString('ko-KR') + '건</small></div>' +
            '<dl class="sales-brand-nums">' +
              '<div><dt>배민</dt><dd>' + won(baemin) + '<small>' + baeminOrders.toLocaleString('ko-KR') + '건</small></dd></div>' +
              '<div><dt>쿠팡이츠</dt><dd>' + won(coupang) + '<small>' + coupangOrders.toLocaleString('ko-KR') + '건</small></dd></div>' +
              '<div class="is-total"><dt>가게 합계</dt><dd>' + won(total) + '</dd></div>' +
            '</dl>' +
          '</div>';
        brandEl.innerHTML =
          brandCard('crunch', '크런치버거', st.crunchBaemin, st.crunchBaeminOrders, st.crunchCoupang, st.crunchCoupangOrders, st.crunch, st.crunchOrders) +
          brandCard('taco', '타코 크런치', st.tacoBaemin, st.tacoBaeminOrders, st.tacoCoupang, st.tacoCoupangOrders, st.taco, st.tacoOrders);
      }
    }

    /* 일별 목록 */
    const showStore = hq && state.salesStoreFilter === 'all';
    let rows;
    if (showStore) {
      rows = state.sales.slice().sort((a, b) => (a.date === b.date ? (a.storeId < b.storeId ? -1 : 1) : (a.date < b.date ? 1 : -1)));
    } else {
      const byDate = {};
      state.sales.forEach((r) => { byDate[r.date] = r; });
      const scopeId = salesScope();
      rows = salesDays().map((d) => byDate[d] || {
        date: d, storeId: scopeId, baemin: 0, baeminOrders: 0, coupang: 0, coupangOrders: 0,
        tacoBaemin: 0, tacoBaeminOrders: 0, tacoCoupang: 0, tacoCoupangOrders: 0,
        hall: 0, hallOrders: 0, total: 0, memo: '', empty: true
      });
    }

    const countEl = $('#salesCount');
    if (countEl) countEl.textContent = state.salesLoading ? '불러오는 중…' : (state.sales.length ? state.sales.length + '일 기록' : '기록 없음');

    if (!rows.length) {
      $('#salesTable').innerHTML = '<div class="empty-card"><span class="empty-emoji" aria-hidden="true">📊</span>' +
        '<p class="empty-title">이 달에 등록된 매출이 없습니다.</p>' +
        '<p class="empty-text">' + (hq ? '오른쪽 위 「매출 등록」으로 첫 매출을 입력해 주세요.' : '홀·포장 매출을 입력하면 본사와 함께 볼 수 있습니다.') + '</p></div>';
      return;
    }

    const head = '<thead>' +
      '<tr class="sales-group-row">' +
        '<th scope="col" rowspan="2">날짜</th>' +
        (showStore ? '<th scope="col" rowspan="2">지점</th>' : '') +
        (showTaco
          ? '<th scope="colgroup" colspan="2" class="sales-group sales-group--crunch">크런치버거</th>' +
            '<th scope="colgroup" colspan="2" class="sales-group sales-group--taco">타코 크런치</th>' +
            '<th scope="colgroup" colspan="2" class="sales-group sales-group--sum">배달 합계</th>'
          : '<th scope="col" rowspan="2" class="num">배민</th>' +
            '<th scope="col" rowspan="2" class="num">쿠팡이츠</th>') +
        '<th scope="col" rowspan="2" class="num">홀·포장</th>' +
        '<th scope="col" rowspan="2" class="num">총매출</th>' +
        (hq ? '<th scope="col" rowspan="2" class="sales-th-act"><span class="sr-only">수정</span></th>' : '') +
      '</tr>' +
      (showTaco
        ? '<tr class="sales-subhead-row">' +
            '<th scope="col" class="num">배민</th><th scope="col" class="num">쿠팡이츠</th>' +
            '<th scope="col" class="num">배민</th><th scope="col" class="num">쿠팡이츠</th>' +
            '<th scope="col" class="num">배민</th><th scope="col" class="num">쿠팡이츠</th>' +
          '</tr>'
        : '') +
      '</thead>';

    const body = rows.map((r) => {
      const isToday = r.date === todayISO();
      const canEditHall = !hq && r.date <= todayISO();
      const hallCell = canEditHall
        ? '<div class="sales-hall-edit">' +
            '<input class="text-input sales-input" type="number" inputmode="numeric" min="0" step="1000" ' +
              'data-hall-date="' + esc(r.date) + '" value="' + (r.empty ? '' : r.hall) + '" placeholder="0" ' +
              'aria-label="' + esc(saleDayLabel(r.date)) + ' 홀·포장 매출">' +
            '<button class="btn btn-sm btn-primary" data-sale-save="' + esc(r.date) + '" disabled>저장</button>' +
          '</div>'
        : '<span class="sales-amount">' + (r.empty ? '—' : won(r.hall)) + '</span>' +
          (r.hallOrders ? '<small class="sales-sub">' + r.hallOrders.toLocaleString('ko-KR') + '건</small>' : '');

      const act = hq
        ? '<button class="btn btn-sm btn-ghost" data-sale-edit="' + esc(r.date) + '" data-sale-store-id="' + esc(r.storeId) + '">' + (r.empty ? '입력' : '수정') + '</button>'
        : '';

      const amountCell = (label, amount, orders, extraClass) =>
        '<td data-label="' + esc(label) + '" class="num' + (extraClass ? ' ' + extraClass : '') + '">' +
          '<span class="sales-amount">' + (r.empty ? '—' : won(amount)) + '</span>' +
          (orders ? '<small class="sales-sub">' + Number(orders).toLocaleString('ko-KR') + '건</small>' : '') +
        '</td>';

      const platformCells = showTaco
        ? amountCell('크런치버거 배민', r.baemin, r.baeminOrders, 'sales-crunch') +
          amountCell('크런치버거 쿠팡이츠', r.coupang, r.coupangOrders, 'sales-crunch') +
          amountCell('타코 크런치 배민', r.tacoBaemin, r.tacoBaeminOrders, 'sales-taco') +
          amountCell('타코 크런치 쿠팡이츠', r.tacoCoupang, r.tacoCoupangOrders, 'sales-taco') +
          amountCell('배민 합계', Number(r.baemin || 0) + Number(r.tacoBaemin || 0), Number(r.baeminOrders || 0) + Number(r.tacoBaeminOrders || 0), 'sales-sum') +
          amountCell('쿠팡이츠 합계', Number(r.coupang || 0) + Number(r.tacoCoupang || 0), Number(r.coupangOrders || 0) + Number(r.tacoCoupangOrders || 0), 'sales-sum')
        : amountCell('배민', r.baemin, r.baeminOrders) + amountCell('쿠팡이츠', r.coupang, r.coupangOrders);

      return '<tr class="sales-tr' + (r.empty ? ' is-empty' : '') + (isToday ? ' is-today' : '') + '" data-sale-row="' + esc(r.date) + '">' +
        '<td data-label="날짜"><strong class="sales-date">' + esc(saleDayLabel(r.date)) + '</strong>' + (isToday ? '<span class="sales-today">오늘</span>' : '') +
          (r.memo ? '<small class="sales-sub sales-memo">' + esc(r.memo) + '</small>' : '') +
          (hq ? '' : '<button class="sales-memo-btn" data-sale-memo="' + esc(r.date) + '">' + (r.memo ? '메모 수정' : '+ 메모') + '</button>') + '</td>' +
        (showStore ? '<td data-label="지점">' + esc(storeName(r.storeId)) + '</td>' : '') +
        platformCells +
        '<td data-label="홀·포장" class="num">' + hallCell + '</td>' +
        '<td data-label="총매출" class="num"><strong class="sales-total" data-sale-total="' + esc(r.date) + '">' + (r.empty ? '—' : won(r.total)) + '</strong></td>' +
        (hq ? '<td class="sales-td-act">' + act + '</td>' : '') +
      '</tr>';
    }).join('');

    const foot = '<tfoot><tr><th scope="row">' + esc(monthLabel) + ' 합계</th>' +
      (showStore ? '<td></td>' : '') +
      (showTaco
        ? '<td class="num" data-label="크런치버거 배민">' + won(st.crunchBaemin) + '</td>' +
          '<td class="num" data-label="크런치버거 쿠팡이츠">' + won(st.crunchCoupang) + '</td>' +
          '<td class="num" data-label="타코 크런치 배민">' + won(st.tacoBaemin) + '</td>' +
          '<td class="num" data-label="타코 크런치 쿠팡이츠">' + won(st.tacoCoupang) + '</td>' +
          '<td class="num sales-sum" data-label="배민 합계">' + won(st.baemin) + '</td>' +
          '<td class="num sales-sum" data-label="쿠팡이츠 합계">' + won(st.coupang) + '</td>'
        : '<td class="num" data-label="배민">' + won(st.baemin) + '</td>' +
          '<td class="num" data-label="쿠팡이츠">' + won(st.coupang) + '</td>') +
      '<td class="num" data-label="홀·포장">' + won(st.hall) + '</td>' +
      '<td class="num" data-label="총매출"><strong>' + won(st.total) + '</strong></td>' +
      (hq ? '<td></td>' : '') + '</tr></tfoot>';

    $('#salesTable').innerHTML = '<table class="sales-table">' + head + '<tbody>' + body + '</tbody>' + foot + '</table>';
  }

  function saleMonthInput() { return $('#salesMonth'); }

  function rowTotal(date) {
    const row = state.sales.find((r) => r.date === date) || { baemin: 0, coupang: 0, hall: 0 };
    const input = $('[data-hall-date="' + date + '"]');
    const typed = input && input.value !== '' ? Math.max(0, Math.round(Number(input.value) || 0)) : Number(row.hall || 0);
    return Number(row.baemin || 0) + Number(row.coupang || 0) + Number(row.tacoBaemin || 0) + Number(row.tacoCoupang || 0) + typed;
  }

  /* 점주 — 날짜별 메모(선택). 홀·포장 금액은 그대로 두고 메모만 저장합니다. */
  function openSaleMemoModal(date) {
    const row = state.sales.find((r) => r.date === date) || { hall: 0, memo: '' };
    openModal(saleDayLabel(date) + ' 메모', '' +
      '<div class="form-grid">' +
        '<p class="hint-box">홀·포장 매출과 함께 본사에 전달되는 짧은 메모입니다(80자). 비워 두면 메모가 지워집니다.</p>' +
        '<label class="field-label" for="saleMemoText">메모</label>' +
        '<textarea class="text-input" id="saleMemoText" rows="3" maxlength="80" placeholder="예) 단체 주문 4건 포함">' + esc(row.memo || '') + '</textarea>' +
        '<p class="form-error" id="saleMemoError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal>취소</button>' +
      '<button class="btn btn-primary" id="saleMemoSave">저장</button></div>');

    $('#saleMemoSave').addEventListener('click', async () => {
      const btn = $('#saleMemoSave');
      btn.disabled = true;
      try {
        await DB.saveHallSales({ storeId: state.storeId, date, hall: Number(row.hall) || 0, memo: $('#saleMemoText').value.trim() });
        closeModal();
        await loadSales();
        toast('메모를 저장했습니다.');
      } catch (err) {
        $('#saleMemoError').textContent = err.message || '저장하지 못했습니다.';
        btn.disabled = false;
      }
    });
  }

  /* 본사 — 날짜·지점 매출 등록/수정 모달 */
  function openSaleModal(sale) {
    const s = sale || { storeId: (state.salesStoreFilter !== 'all' ? state.salesStoreFilter : STORE_PROFILES[0].id), date: todayISO() };
    const storeOpts = STORE_PROFILES.map((p) =>
      '<option value="' + esc(p.id) + '"' + (p.id === s.storeId ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('');
    const numVal = (v) => (v == null ? '' : String(v));
    const pair = (amountId, amountLabel, ordersId, ordersLabel, amountVal, ordersVal) =>
      '<div class="form-row">' +
        '<div><label class="field-label" for="' + amountId + '">' + amountLabel + ' (원)</label>' +
        '<input class="text-input" id="' + amountId + '" type="number" inputmode="numeric" min="0" step="1000" value="' + esc(numVal(amountVal)) + '" placeholder="0"></div>' +
        '<div><label class="field-label" for="' + ordersId + '">' + ordersLabel + ' (건)</label>' +
        '<input class="text-input" id="' + ordersId + '" type="number" inputmode="numeric" min="0" value="' + esc(numVal(ordersVal)) + '" placeholder="0"></div>' +
      '</div>';
    openModal(s.id ? '매출 수정' : '매출 등록', '' +
      '<div class="form-grid">' +
        '<p class="hint-box">배민 · 쿠팡이츠 매출은 <b>본사만</b> 입력·수정할 수 있습니다. 가게별 매출을 넣으면 합계(배민 합계 · 쿠팡이츠 합계 · 총매출)는 자동 계산됩니다.</p>' +
        '<label class="field-label" for="saleStore">지점</label>' +
        '<select id="saleStore">' + storeOpts + '</select>' +
        '<label class="field-label" for="saleDate">날짜</label>' +
        '<input class="text-input" id="saleDate" type="date" max="' + todayISO() + '" value="' + esc(s.date || todayISO()) + '">' +
        '<fieldset class="sale-brand-block sale-brand-block--crunch">' +
          '<legend>크런치버거</legend>' +
          pair('saleBaemin', '배민 매출', 'saleBaeminOrders', '배민 주문', s.baemin, s.baeminOrders) +
          pair('saleCoupang', '쿠팡이츠 매출', 'saleCoupangOrders', '쿠팡이츠 주문', s.coupang, s.coupangOrders) +
        '</fieldset>' +
        '<fieldset class="sale-brand-block sale-brand-block--taco" id="saleTacoBlock">' +
          '<legend>타코 크런치</legend>' +
          pair('saleTacoBaemin', '배민 매출', 'saleTacoBaeminOrders', '배민 주문', s.tacoBaemin, s.tacoBaeminOrders) +
          pair('saleTacoCoupang', '쿠팡이츠 매출', 'saleTacoCoupangOrders', '쿠팡이츠 주문', s.tacoCoupang, s.tacoCoupangOrders) +
          '<p class="hint-box">타코 크런치 칸에는 두 번째 가게(타코 크런치 · 크런치스낵바) 매출을 넣습니다.</p>' +
        '</fieldset>' +
        '<fieldset class="sale-brand-block sale-brand-block--hall">' +
          '<legend>홀·포장 (현장)</legend>' +
          pair('saleHall', '홀·포장 매출', 'saleHallOrders', '홀·포장 주문', s.hall, s.hallOrders) +
        '</fieldset>' +
        '<label class="field-label" for="saleMemo">메모 (선택)</label>' +
        '<input class="text-input" id="saleMemo" type="text" maxlength="80" value="' + esc(s.memo || '') + '" placeholder="예) 단체 주문 5건 포함">' +
        '<p class="sales-calc" id="saleCalc">합계 0원</p>' +
        '<p class="form-error" id="saleError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal>취소</button>' +
      '<button class="btn btn-primary" id="saleSave">저장</button></div>');

    const storeSel = $('#saleStore');
    const tacoBlock = $('#saleTacoBlock');
    const tacoInputs = ['#saleTacoBaemin', '#saleTacoBaeminOrders', '#saleTacoCoupang', '#saleTacoCoupangOrders'];
    const syncTaco = () => {
      if (!storeSel) return;
      const on = storeHasTaco(storeSel.value);
      if (tacoBlock) tacoBlock.hidden = !on;
      tacoInputs.forEach((sel) => { const el = $(sel); if (el) { el.disabled = !on; if (!on) el.value = ''; } });
    };
    if (storeSel) storeSel.addEventListener('change', () => { syncTaco(); calc(); });

    const calc = () => {
      const v = (id) => Math.max(0, Math.round(Number(($(id) || {}).value) || 0));
      const crunch = v('#saleBaemin') + v('#saleCoupang');
      const taco = v('#saleTacoBaemin') + v('#saleTacoCoupang');
      const hall = v('#saleHall');
      const baeminTotal = v('#saleBaemin') + v('#saleTacoBaemin');
      const coupangTotal = v('#saleCoupang') + v('#saleTacoCoupang');
      $('#saleCalc').innerHTML =
        '<span class="sales-calc-row"><b>크런치버거</b> ' + won(crunch) + ' <small>(배민 ' + won(v('#saleBaemin')) + ' · 쿠팡이츠 ' + won(v('#saleCoupang')) + ')</small></span>' +
        '<span class="sales-calc-row"><b>타코 크런치</b> ' + won(taco) + ' <small>(배민 ' + won(v('#saleTacoBaemin')) + ' · 쿠팡이츠 ' + won(v('#saleTacoCoupang')) + ')</small></span>' +
        '<span class="sales-calc-row"><b>배달 합계</b> ' + won(baeminTotal + coupangTotal) + ' <small>(배민 ' + won(baeminTotal) + ' · 쿠팡이츠 ' + won(coupangTotal) + ')</small></span>' +
        '<span class="sales-calc-row is-total"><b>총매출</b> ' + won(crunch + taco + hall) + '</span>';
    };
    syncTaco();
    ['#saleBaemin', '#saleCoupang', '#saleHall', '#saleTacoBaemin', '#saleTacoCoupang'].forEach((sel) => { const el = $(sel); if (el) el.addEventListener('input', calc); });
    calc();

    $('#saleSave').addEventListener('click', async () => {
      const storeId = $('#saleStore').value;
      const date = $('#saleDate').value;
      const errBox = $('#saleError');
      errBox.textContent = '';
      if (!date) { errBox.textContent = '날짜를 선택해 주세요.'; return; }
      if (date > todayISO()) { errBox.textContent = '오늘 이후 날짜는 입력할 수 없습니다.'; return; }
      const btn = $('#saleSave');
      btn.disabled = true;
      try {
        await DB.upsertDailySale({
          storeId, date,
          baemin: $('#saleBaemin').value, baeminOrders: $('#saleBaeminOrders').value,
          coupang: $('#saleCoupang').value, coupangOrders: $('#saleCoupangOrders').value,
          tacoBaemin: storeHasTaco(storeId) ? $('#saleTacoBaemin').value : 0,
          tacoBaeminOrders: storeHasTaco(storeId) ? $('#saleTacoBaeminOrders').value : 0,
          tacoCoupang: storeHasTaco(storeId) ? $('#saleTacoCoupang').value : 0,
          tacoCoupangOrders: storeHasTaco(storeId) ? $('#saleTacoCoupangOrders').value : 0,
          hall: $('#saleHall').value, hallOrders: $('#saleHallOrders').value,
          memo: $('#saleMemo').value.trim()
        });
        closeModal();
        state.salesMonth = date.slice(0, 7);
        if (state.salesStoreFilter !== 'all') state.salesStoreFilter = storeId;
        await loadSales();
        toast(storeName(storeId) + ' ' + saleDayLabel(date) + ' 매출을 저장했습니다.');
      } catch (err) {
        errBox.textContent = err.message || '저장하지 못했습니다.';
        btn.disabled = false;
      }
    });
  }

  /* ==========================================================================
     내비게이션
     ========================================================================== */
  function navigate(view) {
    if (view === 'orders' && isHQ()) {
      toast('발주 신청은 점주 모드에서 진행합니다.');
      view = 'history';
    }
    if (view === 'admin' && !isHQ()) {
      toast('관리자 설정은 본사 관리자 모드에서만 사용할 수 있습니다.');
      view = 'dashboard';
    }
    state.view = view;
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.dataset.view === view));
    $$('.side-link').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === view));
    $('#sidebar').classList.remove('is-open');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    if (view === 'manual') { renderManualList(); renderChecklist(); }
    if (view === 'recipe') renderRecipes();
    if (view === 'si') renderSi();
    if (view === 'statements') renderStatements();
    if (view === 'admin') renderAdmin();
    if (view === 'sales') loadSales();
    if (view === 'docs') loadDocs();
    if (view === 'ops') loadOps();
    if (view === 'dashboard') { loadDashboardSales().then(renderDashboard); }
    if (view === 'orders') applyDeliveryDateRule();
  }

  /* ==========================================================================
     이벤트
     ========================================================================== */
  function bindEvents() {
    /* 로그인 화면 탭 · 보기 전환 */
    $$('[data-auth-tab]').forEach((b) => {
      b.addEventListener('click', () => setAuthMode(b.dataset.authTab));
    });
    if ($('#toSignup')) $('#toSignup').addEventListener('click', () => setAuthView('signup'));
    if ($('#toLogin')) $('#toLogin').addEventListener('click', () => setAuthView('login'));
    if ($('#signupCode')) {
      $('#signupCode').addEventListener('blur', checkInviteCode);
      $('#signupCode').addEventListener('input', () => setSignupHint('', null));
    }

    /* 로그인 (아이디 + 비밀번호 · 역할 탭 일치 검사) */
    $('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('#loginId').value.trim();
      const password = $('#loginPassword').value;
      const errorBox = $('#loginError');
      const submitBtn = $('#loginSubmit');
      errorBox.textContent = '';
      if (!id) { errorBox.textContent = '아이디를 입력해 주세요.'; $('#loginId').focus(); return; }
      if (!password) { errorBox.textContent = '비밀번호를 입력해 주세요.'; $('#loginPassword').focus(); return; }

      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
      try {
        const profile = await DB.auth.signIn(id, password);
        const isHqAccount = profile.role === 'hq';
        if (authMode === 'hq' && !isHqAccount) {
          await DB.auth.signOut();
          errorBox.textContent = '본사 임직원 전용 로그인입니다. 점주 계정은 「점주 로그인」 탭에서 로그인해 주세요.';
          $('#loginPassword').value = '';
          return;
        }
        if (authMode === 'owner' && isHqAccount) {
          await DB.auth.signOut();
          errorBox.textContent = '점주 로그인이 아닌 본사 임직원 계정입니다. 「본사 임직원 전용」 탭에서 로그인해 주세요.';
          $('#loginPassword').value = '';
          return;
        }
        applySession(profile);
        await reloadAll();
        navigate('dashboard');
        toast(profile.role === 'hq' ? '본사 관리자로 로그인했습니다.' : (profile.storeName || storeName(profile.storeId)) + ' 점주로 로그인했습니다.');
        /* 로그인 직후: 새 거래명세서 → 안 읽은 sales issue(SI) 순서로 팝업합니다. */
        try {
          const stShown = await maybeShowStatementPopup();
          if (!stShown) await maybeShowSiPopup();
        } catch (err) { /* 팝업 실패해도 로그인은 유지 */ }
      } catch (err) {
        errorBox.textContent = err.message || '로그인에 실패했습니다.';
        $('#loginPassword').value = '';
        $('#loginPassword').focus();
      } finally {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
      }
    });

    ['#loginId', '#loginPassword'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('input', () => { $('#loginError').textContent = ''; });
    });

    /* 점주 회원가입 (초대 코드) */
    if ($('#signupForm')) $('#signupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errorBox = $('#signupError');
      const submitBtn = $('#signupSubmit');
      errorBox.textContent = '';

      const code = $('#signupCode').value.trim().toUpperCase();
      const storeId = $('#signupStore').value;
      const ownerName = $('#signupName').value.trim();
      const id = $('#signupId').value.trim().toLowerCase();
      const pw = $('#signupPassword').value;
      const pw2 = $('#signupPassword2').value;

      if (!code) { errorBox.textContent = '초대 코드를 입력해 주세요.'; $('#signupCode').focus(); return; }
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(id)) { errorBox.textContent = '아이디는 영문 소문자·숫자 3~30자로 입력해 주세요. (예: gimhae01)'; $('#signupId').focus(); return; }
      if (!ownerName) { errorBox.textContent = '이름을 입력해 주세요.'; $('#signupName').focus(); return; }
      if (pw.length < 8) { errorBox.textContent = '비밀번호는 8자 이상으로 입력해 주세요.'; $('#signupPassword').focus(); return; }
      if (pw !== pw2) { errorBox.textContent = '비밀번호가 서로 다릅니다. 다시 확인해 주세요.'; $('#signupPassword2').focus(); return; }

      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
      try {
        const check = await DB.auth.verifyInvite(code);
        if (!check.valid) throw new Error('유효하지 않거나 이미 사용된 초대 코드입니다.');
        if (check.role !== 'hq') {
          if (!storeId) { errorBox.textContent = '지점을 선택해 주세요.'; $('#signupStore').focus(); return; }
          if (!check.allow_store_choice && check.store_id && storeId !== check.store_id) {
            throw new Error('이 초대 코드는 「' + (check.store_name || '지정 지점') + '」 전용입니다. 지점을 다시 확인해 주세요.');
          }
        }

        const profile = await DB.auth.signUpWithInvite({ code, storeId, ownerName, id, password: pw });
        applySession(profile);
        await reloadAll();
        navigate('dashboard');
        toast(profile.role === 'hq' ? '본사 관리자로 가입되었습니다. 환영합니다!' : (profile.storeName || storeName(profile.storeId)) + ' 점주로 가입되었습니다. 환영합니다!');
      } catch (err) {
        errorBox.textContent = err.message || '가입에 실패했습니다.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
      }
    });

    ['#signupCode', '#signupId', '#signupName', '#signupPassword', '#signupPassword2'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('input', () => { $('#signupError').textContent = ''; });
    });
    $('#logoutBtn').addEventListener('click', logout);
    if ($('#pwChangeBtn')) $('#pwChangeBtn').addEventListener('click', openPasswordModal);
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-logout]')) logout();
    });
    $('#bellBtn').addEventListener('click', () => navigate('notices'));

    /* 사이드바 / data-nav 공통 */
    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        e.preventDefault();
        navigate(navBtn.dataset.nav);
      }
    });

    $('#menuBtn').addEventListener('click', () => {
      const open = $('#sidebar').classList.toggle('is-open');
      $('#menuBtn').setAttribute('aria-expanded', String(open));
    });

    /* 매뉴얼 카테고리·검색 */
    if ($('#manualCatChips')) $('#manualCatChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-manual-cat]');
      if (!chip) return;
      state.manualCat = chip.dataset.manualCat;
      renderManualList();
    });
    if ($('#manualSearch')) $('#manualSearch').addEventListener('input', (e) => {
      state.manualSearch = e.target.value;
      renderManualList();
    });
    /* 조리 레시피 카테고리 */
    if ($('#recipeCatChips')) $('#recipeCatChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-recipe-cat]');
      if (!chip) return;
      state.recipeCat = chip.dataset.recipeCat;
      renderRecipes();
    });
    if ($('#recipeAdminBtn')) $('#recipeAdminBtn').addEventListener('click', () => {
      state.adminTab = 'recipes';
      navigate('admin');
    });

    /* 카탈로그 */
    $('#catChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat]');
      if (!chip) return;
      state.catalogCat = chip.dataset.cat;
      renderCatalog();
    });

    $('#catalogSearch').addEventListener('input', (e) => {
      state.catalogSearch = e.target.value;
      renderCatalog();
    });

    $('#catalogList').addEventListener('click', (e) => {
      const card = e.target.closest('[data-item]');
      if (!card) return;
      const id = card.dataset.item;
      if (e.target.closest('[data-add]')) { addToCart(id, 1); return; }
      const step = e.target.closest('[data-step]');
      if (step) addToCart(id, Number(step.dataset.step));
    });

    /* 장바구니 */
    $('#cartList').addEventListener('click', (e) => {
      const line = e.target.closest('[data-cart-line]');
      if (!line) return;
      const id = line.dataset.cartLine;
      if (e.target.closest('[data-remove]')) { delete state.cart[id]; renderCatalog(); renderCart(); return; }
      const step = e.target.closest('[data-step]');
      if (step) addToCart(id, Number(step.dataset.step));
    });

    $('#cartFab').addEventListener('click', () => { applyDeliveryDateRule(); $('#cartPanel').classList.add('is-open'); });
    $('#cartClose').addEventListener('click', () => $('#cartPanel').classList.remove('is-open'));

    /* 배송 요청일: KST 오전 12시 이전 주문은 내일, 오후 12시 이후 주문은 이틀 뒤부터 선택 가능 */
    const deliveryDateInput = $('#deliveryDate');
    const deliveryDateError = $('#deliveryDateError');
    const clearDeliveryDateError = () => { if (deliveryDateError) deliveryDateError.hidden = true; };
    ['input', 'change'].forEach((ev) => deliveryDateInput.addEventListener(ev, () => {
      deliveryDateTouched = true;
      clearDeliveryDateError();
    }));
    applyDeliveryDateRule();
    /* 화면을 열어 둔 사이 오후 12시가 지나면 최소 선택일과 기본값을 다시 계산 */
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) applyDeliveryDateRule();
    });
    window.addEventListener('focus', () => applyDeliveryDateRule());

    $('#submitOrder').addEventListener('click', async () => {
      const lines = Object.values(state.cart);
      if (!lines.length) return;
      const memoParts = [];

      /* 제출 시점의 KST 시각으로 다시 계산·검증 (11:55에 열어 두고 12:05에 누르는 경우 방어) */
      const beforeDate = deliveryDateInput.value;
      const minDate = applyDeliveryDateRule();
      const date = deliveryDateInput.value || minDate;
      const bumpedByCutoff = !!beforeDate && date !== beforeDate;
      if (date < minDate) {
        if (deliveryDateError) {
          deliveryDateError.textContent = '오후 12시 이후 주문은 이틀 뒤부터 배송 요청 가능합니다. 배송 요청일을 ' +
            deliveryDateLabel(minDate) + ' 이후로 선택해 주세요.';
          deliveryDateError.hidden = false;
        }
        toast('오후 12시 이후 주문은 이틀 뒤부터 배송 요청 가능합니다.');
        deliveryDateInput.focus();
        return;
      }
      clearDeliveryDateError();
      memoParts.push('배송 요청일 ' + date);
      const memo = $('#orderMemo').value.trim();
      if (memo) memoParts.push(memo);

      const order = await DB.createOrder({
        storeId: state.storeId,
        memo: memoParts.join(' · '),
        items: lines.map((l) => ({ id: l.id, name: l.name, unit: l.unit, price: l.price, qty: l.qty }))
      });

      state.cart = {};
      $('#orderMemo').value = '';
      $('#cartPanel').classList.remove('is-open');
      deliveryDateTouched = false;
      applyDeliveryDateRule();
      renderCatalog();
      renderCart();
      await reloadAll();
      toast(bumpedByCutoff
        ? '오후 12시가 지나 배송 요청일을 ' + deliveryDateLabel(date) + '로 바꿔 접수했습니다. (' + order.id + ')'
        : '발주가 접수되었습니다. (' + order.id + ')');
      navigate('history');
    });

    /* 발주 내역 */
    $('#statusFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-status]');
      if (!b) return;
      state.statusFilter = b.dataset.status;
      renderHistory();
    });

    const storeFilter = $('#storeFilter');
    if (storeFilter) storeFilter.addEventListener('click', (e) => {
      const b = e.target.closest('[data-store]');
      if (!b) return;
      state.storeFilter = b.dataset.store;
      renderHistory();
    });

    $('#orderList').addEventListener('click', async (e) => {
      const toggle = e.target.closest('[data-toggle-order]');
      if (toggle) {
        const card = toggle.closest('.order-card');
        const detail = card.querySelector('.order-detail');
        detail.hidden = !detail.hidden;
        return;
      }
      const adv = e.target.closest('[data-advance]');
      if (adv) {
        await DB.updateOrderStatus(adv.dataset.advance, adv.dataset.next);
        await reloadAll();
        toast(ORDER_STATUS[adv.dataset.next].label + ' 처리했습니다.');
      }
    });

    /* 대시보드의 최근 발주 → 내역에서 열기 */
    document.addEventListener('click', (e) => {
      const open = e.target.closest('[data-open-order]');
      if (!open) return;
      navigate('history');
      state.statusFilter = 'all';
      renderHistory();
      const card = $('[data-toggle-order="' + open.dataset.openOrder + '"]');
      if (card) {
        const detail = card.closest('.order-card').querySelector('.order-detail');
        detail.hidden = false;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    /* sales issue (SI) */
    if ($('#siStoreChips')) $('#siStoreChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-si-store]');
      if (!chip) return;
      state.siStoreFilter = chip.dataset.siStore;
      renderSi();
    });
    if ($('#siAddBtn')) $('#siAddBtn').addEventListener('click', () => openSiForm(null));
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-si]');
      if (btn) openSiDetail(btn.dataset.openSi);
    });

    /* 거래명세서 · 미수금 */
    if ($('#stAddBtn')) $('#stAddBtn').addEventListener('click', openStForm);
    if ($('#stFilterChips')) $('#stFilterChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-st-filter]');
      if (!chip) return;
      state.stFilter = chip.dataset.stFilter;
      renderStatements();
    });
    if ($('#stStoreChips')) $('#stStoreChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-st-store]');
      if (!chip) return;
      state.stStoreFilter = chip.dataset.stStore;
      renderStatements();
    });
    if ($('#stList')) $('#stList').addEventListener('click', (e) => {
      const pay = e.target.closest('[data-st-pay]');
      if (pay) {
        const st = state.statements.find((s) => s.id === pay.dataset.stPay);
        if (st) toggleStatementPaid(st, true);
        return;
      }
      const unpay = e.target.closest('[data-st-unpay]');
      if (unpay) {
        const st = state.statements.find((s) => s.id === unpay.dataset.stUnpay);
        if (st) toggleStatementPaid(st, false);
        return;
      }
      const del = e.target.closest('[data-st-delete]');
      if (del) {
        const st = state.statements.find((s) => s.id === del.dataset.stDelete);
        if (st) confirmDeleteStatement(st);
      }
    });
    /* 명세서 첨부 — 사진은 라이트박스, PDF는 새 탭 */
    document.addEventListener('click', (e) => {
      const file = e.target.closest('[data-st-file]');
      if (file) {
        const url = file.dataset.stFile;
        if (!url) return;
        if (file.dataset.stImage === '1') openLightbox([url], 0, '거래명세서 첨부');
        else window.open(url, '_blank', 'noopener');
        return;
      }
      const photo = e.target.closest('[data-st-photo]');
      if (photo) {
        const st = state.statements.find((s) => s.id === photo.dataset.stPhoto);
        if (!st) return;
        const urls = (st.files || [])
          .filter((f) => f && f.path && stIsImage(f))
          .map((f) => state.stUrls[f.path])
          .filter(Boolean);
        if (urls.length) openLightbox(urls, 0, storeName(st.storeId) + ' · ' + String(st.date || '').replace(/-/g, '.'));
      }
    });

    /* 점별서류등록 */
    if ($('#docAddBtn')) $('#docAddBtn').addEventListener('click', openDocForm);
    if ($('#docTypeChips')) $('#docTypeChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-doc-type]');
      if (!chip) return;
      state.docTypeFilter = chip.dataset.docType;
      renderDocs();
    });
    if ($('#docStoreChips')) $('#docStoreChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-doc-store]');
      if (!chip) return;
      state.docStoreFilter = chip.dataset.docStore;
      renderDocs();
    });
    if ($('#docList')) $('#docList').addEventListener('click', (e) => {
      const photo = e.target.closest('[data-doc-photo]');
      if (photo) {
        const doc = state.docs.find((d) => d.id === photo.dataset.docPhoto);
        if (!doc) return;
        const urls = (doc.images || []).map((p) => state.docUrls[p]).filter(Boolean);
        if (urls.length) openLightbox(urls, 0, storeName(doc.storeId) + ' · ' + docTypeLabel(doc.docType));
        return;
      }
      const del = e.target.closest('[data-doc-delete]');
      if (del) {
        const doc = state.docs.find((d) => d.id === del.dataset.docDelete);
        if (doc) confirmDeleteDoc(doc);
      }
    });

    /* Ops (매장 운영 단축 · 연장) */
    if ($('#opsAddBtn')) $('#opsAddBtn').addEventListener('click', openOpsForm);
    if ($('#opsTypeChips')) $('#opsTypeChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-ops-type]');
      if (!chip) return;
      state.opsTypeFilter = chip.dataset.opsType;
      renderOps();
    });
    if ($('#opsStoreChips')) $('#opsStoreChips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-ops-store]');
      if (!chip) return;
      state.opsStoreFilter = chip.dataset.opsStore;
      renderOps();
    });
    if ($('#opsList')) $('#opsList').addEventListener('click', (e) => {
      const del = e.target.closest('[data-ops-delete]');
      if (!del) return;
      const post = state.ops.find((o) => o.id === del.dataset.opsDelete);
      if (post) confirmDeleteOps(post);
    });

    /* 공지 */
    $('#noticeFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      state.noticeCat = b.dataset.cat;
      renderNotices();
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-notice]');
      if (btn) openNotice(btn.dataset.openNotice);
    });

    $('#newNoticeBtn').addEventListener('click', () => openNoticeForm(null));

    /* 공지 첨부 사진 라이트박스 — 닫기·이전·다음 */
    if ($('#lightboxClose')) $('#lightboxClose').addEventListener('click', closeLightbox);
    if ($('#lightboxPrev')) $('#lightboxPrev').addEventListener('click', () => stepLightbox(-1));
    if ($('#lightboxNext')) $('#lightboxNext').addEventListener('click', () => stepLightbox(1));
    if ($('#lightbox')) {
      $('#lightbox').addEventListener('click', (e) => {
        /* 사진 바깥(어두운 배경)을 누르면 닫습니다. 사진 자체를 누르면 그대로 둡니다. */
        if (e.target.classList && e.target.classList.contains('lightbox')) closeLightbox();
      });
    }

    /* 건의 게시판 */
    $('#newPostBtn').addEventListener('click', () => {
      openModal('글쓰기', '' +
        '<div class="form-grid">' +
          '<p class="hint-box">' + esc(isHQ() ? '본사 관리자 계정으로 작성합니다.' : storeName(state.storeId) + ' 명의로 등록되며, 이 글은 본사 관리자와 작성자 본인에게만 공개됩니다.') + '</p>' +
          '<label class="field-label" for="postTitle">제목</label>' +
          '<input class="text-input" id="postTitle" placeholder="예) 주말 발주 마감 시간 문의">' +
          '<label class="field-label" for="postBody">내용</label>' +
          '<textarea class="text-input" id="postBody" rows="5" placeholder="현장에서 겪은 내용을 편하게 적어주세요."></textarea>' +
          '<p class="form-error" id="postError"></p>' +
        '</div>' +
        '<div class="form-actions"><button class="btn btn-ghost" data-close-modal>취소</button>' +
        '<button class="btn btn-primary" id="savePost">등록</button></div>');

      $('#savePost').addEventListener('click', async () => {
        const title = $('#postTitle').value.trim();
        const body = $('#postBody').value.trim();
        if (title.length < 2 || body.length < 5) {
          $('#postError').textContent = '제목과 내용을 입력해 주세요.';
          return;
        }
        await DB.createPost({ storeId: state.storeId, title, body });
        closeModal();
        await reloadAll();
        toast('건의를 등록했습니다.');
      });
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-post]');
      if (btn) openPost(btn.dataset.openPost);
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-post]');
      if (!btn) return;
      const post = state.posts.find((x) => x.id === btn.dataset.deletePost);
      if (post) confirmDeletePost(post);
    });

    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-reply]');
      if (!btn) return;
      const body = $('#replyBody').value.trim();
      if (body.length < 2) {
        $('#replyError').textContent = '답변 내용을 입력해 주세요.';
        return;
      }
      await DB.addComment(btn.dataset.reply, { by: 'hq', name: '본사 운영팀', body });
      await reloadAll();
      closeModal();
      toast('답변을 등록했습니다.');
    });

    /* 체크리스트 */
    document.addEventListener('change', async (e) => {
      const box = e.target.closest('[data-check]');
      if (!box) return;
      const scope = isHQ() ? 'hq' : state.storeId;
      state.checklist = await DB.toggleChecklist(scope, box.dataset.check);
      renderChecklistProgress();
    });

    /* ---------- 일매출 ---------- */
    if (saleMonthInput()) saleMonthInput().addEventListener('change', (e) => {
      const v = e.target.value;
      if (!/^\d{4}-\d{2}$/.test(v)) return;
      state.salesMonth = v;
      loadSales();
    });
    if ($('#salesStoreFilter')) $('#salesStoreFilter').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-sale-store]');
      if (!chip) return;
      state.salesStoreFilter = chip.dataset.saleStore;
      loadSales();
    });
    if ($('#salesAddBtn')) $('#salesAddBtn').addEventListener('click', () => openSaleModal(null));

    if ($('#salesTable')) {
      /* 점주: 홀·포장 금액을 고치면 저장 버튼과 합계가 바로 바뀝니다. */
      $('#salesTable').addEventListener('input', (e) => {
        const input = e.target.closest('[data-hall-date]');
        if (!input) return;
        const date = input.dataset.hallDate;
        const btn = $('[data-sale-save="' + date + '"]');
        if (btn) btn.disabled = false;
        const cell = $('[data-sale-total="' + date + '"]');
        if (cell) cell.textContent = won(rowTotal(date));
      });

      $('#salesTable').addEventListener('keydown', (e) => {
        const input = e.target.closest('[data-hall-date]');
        if (!input || e.key !== 'Enter') return;
        e.preventDefault();
        const btn = $('[data-sale-save="' + input.dataset.hallDate + '"]');
        if (btn) btn.click();
      });

      $('#salesTable').addEventListener('click', async (e) => {
        const saveBtn = e.target.closest('[data-sale-save]');
        if (saveBtn) {
          const date = saveBtn.dataset.saleSave;
          const input = $('[data-hall-date="' + date + '"]');
          const raw = input ? input.value : '';
          if (raw !== '' && Number(raw) < 0) { toast('0원 이상으로 입력해 주세요.'); return; }
          saveBtn.disabled = true;
          const label = saveBtn.textContent;
          saveBtn.textContent = '저장 중';
          try {
            await DB.saveHallSales({ storeId: state.storeId, date, hall: raw === '' ? 0 : raw });
            await loadSales();
            toast(saleDayLabel(date) + ' 홀·포장 매출을 저장했습니다.');
          } catch (err) {
            toast(err.message || '저장하지 못했습니다.');
            saveBtn.disabled = false;
            saveBtn.textContent = label;
          }
          return;
        }

        const editBtn = e.target.closest('[data-sale-edit]');
        if (editBtn) {
          const date = editBtn.dataset.saleEdit;
          const storeId = editBtn.dataset.saleStoreId;
          const row = state.sales.find((r) => r.date === date && r.storeId === storeId);
          openSaleModal(row || { storeId, date });
          return;
        }

        const memoBtn = e.target.closest('[data-sale-memo]');
        if (memoBtn) openSaleMemoModal(memoBtn.dataset.saleMemo);
      });
    }

    /* ---------- 관리자 설정 (본사 전용) ---------- */
    $('#adminCatAdd').addEventListener('click', addCategoryFromForm);
    if ($('#inviteCreate')) $('#inviteCreate').addEventListener('click', addInviteFromForm);
    if ($('#inviteRole')) $('#inviteRole').addEventListener('change', syncInviteRoleFields);
    syncInviteRoleFields();
    if ($('#memberSearch')) $('#memberSearch').addEventListener('input', (e) => {
      state.memberSearch = e.target.value || '';
      renderAdminMembers();
    });
    if ($('#inviteCodeInput')) $('#inviteCodeInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addInviteFromForm(); }
    });
    $('#adminCatName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addCategoryFromForm(); }
    });
    $('#adminItemAdd').addEventListener('click', () => openItemModal(null));
    $('#adminItemCatFilter').addEventListener('change', (e) => {
      state.adminItemCat = e.target.value;
      renderAdminItems();
    });
    $('#adminItemSearch').addEventListener('input', (e) => {
      state.adminSearch = e.target.value;
      renderAdminItems();
    });
    $('#adminExport').addEventListener('click', exportBackup);
    $('#adminCopy').addEventListener('click', async () => {
      const box = $('#adminBackupText');
      try {
        await navigator.clipboard.writeText(box.value);
        toast('JSON을 복사했습니다.');
      } catch (err) {
        box.select();
        try { document.execCommand('copy'); toast('JSON을 복사했습니다.'); }
        catch (e2) { toast('복사가 차단되었습니다. 직접 선택해 복사해 주세요.'); }
      }
    });
    $('#adminImportFile').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const text = await file.text();
      e.target.value = '';
      await importBackup(text);
    });
    $('#adminImportText').addEventListener('click', async () => {
      const box = $('#adminBackupText');
      if (!box.value.trim()) { toast('적용할 JSON을 붙여넣어 주세요.'); box.focus(); return; }
      const ok = await importBackup(box.value);
      if (ok) box.dataset.dirty = 'false';
    });
    $('#adminBackupText').addEventListener('input', (e) => { e.target.dataset.dirty = 'true'; });

    document.addEventListener('keydown', (e) => {
      const input = e.target.closest('[id^="adminManualInput-"]');
      if (!input || e.key !== 'Enter') return;
      e.preventDefault();
      const group = input.id.replace('adminManualInput-', '');
      const btn = document.querySelector('[data-manual-add="' + group + '"]');
      if (btn) btn.click();
    });

    document.addEventListener('click', async (e) => {
      const tab = e.target.closest('[data-admin-tab]');
      if (tab) {
        state.adminTab = tab.dataset.adminTab;
        renderAdmin();
        if (state.adminTab === 'applications' && isHQ()) {
          try {
            state.applications = await DB.listApplications();
            renderAdminApplications();
          } catch (err) { toast(err.message); }
        }
        if (state.adminTab === 'invites' && isHQ()) {
          try {
            state.invites = await DB.listInviteCodes();
            renderAdminInvites();
          } catch (err) { toast(err.message); }
        }
        if (state.adminTab === 'members' && isHQ()) {
          try {
            state.members = await DB.listMembers();
            renderAdminMembers();
            if ($('#adminMemberCount')) $('#adminMemberCount').textContent = state.members.length;
          } catch (err) { toast(err.message); }
        }
        return;
      }

      const memberChip = e.target.closest('[data-member-role]');
      if (memberChip) {
        state.memberRole = memberChip.dataset.memberRole;
        renderAdminMembers();
        return;
      }

      const memberKick = e.target.closest('[data-member-kick]');
      if (memberKick) {
        const id = memberKick.dataset.memberKick;
        const m = (state.members || []).find((x) => x.id === id);
        if (!m) return;
        if (state.userId && id === state.userId) { toast('본인 계정은 추방할 수 없습니다.'); return; }
        const targetHq = m.role === 'hq';
        const label = m.ownerName || (targetHq ? '본사 관리자' : '이름 미등록');
        const lines = ['이름 <b>' + esc(label) + '</b>',
          '지점 <b>' + esc(targetHq ? '본사' : (m.storeName || '지점 미지정')) + '</b>',
          '아이디 <b>' + esc(m.loginId || '-') + '</b>'].join('<br>');
        openConfirm('회원 추방',
          lines +
          '<br><br>이 계정을 추방하면 <b>바로 삭제</b>되어 다시 로그인할 수 없습니다.<br>' +
          '작성한 건의글은 지점 기록으로 남고, 사용한 초대 코드는 함께 폐기됩니다.',
          '추방', async () => {
            await DB.deleteMember(id);
            closeModal();
            state.members = await DB.listMembers();
            renderAdminMembers();
            if ($('#adminMemberCount')) $('#adminMemberCount').textContent = state.members.length;
            toast('「' + label + '」 계정을 추방했습니다.');
          }, true);
        return;
      }

      const invDel = e.target.closest('[data-invite-del]');
      if (invDel) {
        const code = invDel.dataset.inviteDel;
        openConfirm('초대 코드 폐기', '코드 「' + code + '」를 폐기합니다. 이미 가입한 점주 계정에는 영향이 없습니다.', '폐기', async () => {
          state.invites = await DB.deleteInviteCode(code);
          renderAdminInvites();
          closeModal();
          toast('초대 코드를 폐기했습니다.');
        }, true);
        return;
      }

      const catEdit = e.target.closest('[data-cat-edit]');
      if (catEdit) { openCategoryRename(catEdit.dataset.catEdit); return; }
      const catDel = e.target.closest('[data-cat-del]');
      if (catDel) { openCategoryDelete(catDel.dataset.catDel); return; }

      const itemEdit = e.target.closest('[data-item-edit]');
      if (itemEdit) {
        openItemModal(state.catalog.find((it) => it.id === itemEdit.dataset.itemEdit));
        return;
      }
      const itemSold = e.target.closest('[data-item-soldout]');
      if (itemSold) {
        const item = state.catalog.find((it) => it.id === itemSold.dataset.itemSoldout);
        if (!item) return;
        const resume = !!item.soldOut;
        try {
          await DB.setItemSoldOut(item.id, !item.soldOut);
          await refreshCatalogData();
          toast(resume ? '「' + item.name + '」 판매를 재개했습니다.' : '「' + item.name + '」를 품절 처리했습니다.');
        } catch (err) { toast(err.message); }
        return;
      }
      const itemDel = e.target.closest('[data-item-del]');
      if (itemDel) {
        const item = state.catalog.find((it) => it.id === itemDel.dataset.itemDel);
        if (!item) return;
        openConfirm('품목 삭제',
          '「' + esc(item.name) + '」 품목을 삭제합니다.<br>발주 바구니에 담아둔 같은 품목도 사라집니다.',
          '삭제', async () => {
            await DB.deleteItem(item.id);
            closeModal();
            await refreshCatalogData();
            toast('품목을 삭제했습니다.');
          }, true);
        return;
      }

      const manualAdd = e.target.closest('[data-manual-add]');
      if (manualAdd) { await addManualFromInline(manualAdd.dataset.manualAdd); return; }
      const manualEdit = e.target.closest('[data-manual-edit]');
      if (manualEdit) {
        const group = manualEdit.dataset.manualGroup;
        const item = (state.manuals[group] || []).find((m) => m.id === manualEdit.dataset.manualEdit);
        if (item) openManualModal(group, item);
        return;
      }
      const manualDel = e.target.closest('[data-manual-del]');
      if (manualDel) {
        const group = manualDel.dataset.manualGroup;
        const item = (state.manuals[group] || []).find((m) => m.id === manualDel.dataset.manualDel);
        if (!item) return;
        const itemName = (group === 'manual' || group === 'recipe') ? item.title : item.label;
        openConfirm('항목 삭제', '「' + esc(itemName) + '」 항목을 삭제합니다.' +
          (group === 'manual' ? '<br>점주 화면의 매뉴얼에서도 바로 사라집니다.' : ''), '삭제', async () => {
          await DB.deleteManualItem(group, item.id);
          closeModal();
          await refreshCatalogData();
          toast('항목을 삭제했습니다.');
        }, true);
        return;
      }
    });

    /* 발주 내역: 본사 모드 안내 */
    $('#orderList').addEventListener('click', () => {});
  }

  /* ---------- 비밀번호 변경 (로그인한 본인 계정) ---------- */
  function openPasswordModal() {
    const who = state.userName || (isHQ() ? '본사 관리자' : state.storeTitle || state.storeId);
    openModal('비밀번호 변경', '' +
      '<div class="form-grid">' +
        '<p class="field-hint">지금 로그인한 계정(<b>' + esc(who) + '</b>)의 비밀번호를 바꿉니다.</p>' +
        '<label class="field-label" for="newPw">새 비밀번호</label>' +
        '<input class="text-input" type="password" id="newPw" autocomplete="new-password" placeholder="새 비밀번호">' +
        '<label class="field-label" for="newPw2">새 비밀번호 확인</label>' +
        '<input class="text-input" type="password" id="newPw2" autocomplete="new-password" placeholder="같은 비밀번호를 한 번 더">' +
        '<p class="field-hint">· <b>6자 이상</b>으로 정해 주세요. (Supabase 보안 정책상 너무 짧은 비밀번호는 저장되지 않습니다.)' +
        '<br>· 영문·숫자를 섞으면 더 안전합니다. 바꾼 비밀번호는 본인이 기억해 두셔야 하고, 분실하면 본사에 재설정을 요청해야 합니다.</p>' +
        '<p class="form-error" id="pwError"></p>' +
      '</div>' +
      '<div class="form-actions"><button class="btn btn-ghost" data-close-modal type="button">취소</button>' +
      '<button class="btn btn-primary" id="pwSave" type="button">비밀번호 변경</button></div>');
    $('#newPw').focus();
    $('#pwSave').addEventListener('click', async () => {
      const err = $('#pwError');
      err.textContent = '';
      const pw = $('#newPw').value;
      const pw2 = $('#newPw2').value;
      if (pw.length < 6) { err.textContent = '새 비밀번호는 6자 이상으로 입력해 주세요.'; $('#newPw').focus(); return; }
      if (pw !== pw2) { err.textContent = '새 비밀번호가 서로 다릅니다. 다시 확인해 주세요.'; $('#newPw2').focus(); return; }
      const btn = $('#pwSave');
      btn.disabled = true;
      btn.textContent = '변경 중…';
      try {
        await DB.auth.changePassword(pw);
        closeModal();
        toast('비밀번호를 변경했습니다. 다음 로그인부터 새 비밀번호를 쓰세요.');
      } catch (changeErr) {
        btn.disabled = false;
        btn.textContent = '비밀번호 변경';
        err.textContent = changeErr.message;
      }
    });
    $('#newPw2').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#pwSave').click(); });
  }

  /* ==========================================================================
     시작
     ========================================================================== */
  /* ==========================================================================
     PWA — 홈 화면에 추가(앱 설치)
     --------------------------------------------------------------------------
     manifest 는 index.html 에서 불러오고, 여기서는 서비스 워커만 등록합니다.
     서비스 워커가 실패해도 포털 자체는 그대로 동작합니다(설치형 실행만 못 함).
     ========================================================================== */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
    });
  }

  async function init() {
    bindEvents();
    registerServiceWorker();
    if (!state.salesMonth) state.salesMonth = thisMonth();
    renderChecklist();

    let profile = null;
    try {
      await DB.init();
      profile = await DB.auth.currentProfile();
    } catch (err) {
      const errorBox = $('#loginError');
      if (errorBox) errorBox.textContent = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
    }

    if (profile) {
      applySession(profile);
      try {
        await reloadAll();
        navigate('dashboard');
        await maybeShowSiPopup();
      } catch (err) {
        toast(err.message || '데이터를 불러오지 못했습니다.');
      }
    } else {
      setAuthMode('owner');
      $('#loginView').hidden = false;
      $('#appView').hidden = true;
    }

    // 점주 모드에서는 발주 상태 변경 안내를 위해 현재 역할을 노출
    const hint = document.createElement('p');
    hint.className = 'hint-box';
    hint.id = 'roleHint';
    hint.innerHTML = '점주 모드에서는 발주 <b>신청</b>과 <b>상태 확인</b>만 가능합니다. 상태 변경(접수대기 → 본사확인 → 출고완료)은 본사 관리자 계정에서 처리합니다.';
    const historyView = $('[data-view="history"]');
    if (historyView && !$('#roleHint')) historyView.insertBefore(hint, historyView.children[1] || null);
    const updateHint = () => { const el = $('#roleHint'); if (el) el.hidden = isHQ(); };
    updateHint();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
