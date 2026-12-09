/* ==========================================================================
   CRUNCH'S 점주 포털 — 데이터 레이어
   --------------------------------------------------------------------------
   지금은 브라우저 localStorage 어댑터로 완전히 동작하는 프로토타입입니다.
   무료 DB(Supabase)로 옮길 때는 아래 `SupabaseAdapter`를 채우고
   파일 맨 끝의 `DB = ...` 한 줄만 바꾸면 됩니다. 화면 코드(app.js)는
   어댑터의 메서드 이름만 알고 있으므로 수정할 필요가 없습니다.

   공통 규칙
   - 모든 메서드는 Promise를 돌려줍니다. (localStorage도 async로 감싸 UI 코드를 그대로 재사용)
   - 매장 구분은 storeId ('yangsan' | 'gimhae' | 'pohang'), 본사는 role='hq'
   ========================================================================== */

const STORE_PROFILES = [
  { id: 'yangsan', name: '양산점', owner: '장성진', region: '경남 양산시' },
  { id: 'gimhae_bnb', name: '김해진영비앤비점', owner: '장성진', region: '경남 김해시' },
  { id: 'busan_gwangan', name: '부산광안점', owner: '장성진', region: '부산 수영구' },
  { id: 'pohang_idong', name: '포항이동점', owner: '장성진', region: '경북 포항시' }
];

/* ---------- 발주 카탈로그 기본값 ----------
   화면의 품목·단가는 DB(catalog_items)에 저장된 값을 씁니다.
   아래는 localStorage 어댑터(개발용)의 최초 시드용 기본값이며, 실서비스 화면에는 쓰이지 않습니다. */
const DEFAULT_CATALOG = [
  { id: 'patty-beef', cat: '패티', name: '비프 패티 90g', unit: '1팩(20ea)', price: 24000, note: '냉동' },
  { id: 'patty-chicken', cat: '패티', name: '치킨 패티 (크런치용)', unit: '1팩(20ea)', price: 21500, note: '냉동' },
  { id: 'patty-shrimp', cat: '패티', name: '새우 패티', unit: '1팩(16ea)', price: 19800, note: '냉동' },
  { id: 'patty-bulgogi', cat: '패티', name: '불고기 패티', unit: '1팩(20ea)', price: 22000, note: '냉동' },

  { id: 'bun-brioche', cat: '번', name: '브리오슈 번', unit: '1박스(24ea)', price: 12800, note: '상온' },
  { id: 'bun-sesame', cat: '번', name: '참깨 번', unit: '1박스(24ea)', price: 9600, note: '상온' },

  { id: 'sauce-crunch', cat: '소스', name: '크런치 시그니처 소스', unit: '1통(2kg)', price: 14500, note: '냉장' },
  { id: 'sauce-spicy', cat: '소스', name: '스파이시 소스', unit: '1통(2kg)', price: 15200, note: '냉장' },
  { id: 'sauce-bulgogi', cat: '소스', name: '불고기 소스', unit: '1통(2kg)', price: 13800, note: '냉장' },

  { id: 'chicken-wing', cat: '치킨', name: '치킨 윙', unit: '1봉(1kg)', price: 11900, note: '냉동' },
  { id: 'chicken-tender', cat: '치킨', name: '치킨 텐더', unit: '1봉(1kg)', price: 12600, note: '냉동' },
  { id: 'chicken-whole', cat: '치킨', name: '통닭 (1마리)', unit: '1팩(10ea)', price: 26500, note: '냉동' },

  { id: 'pack-box', cat: '포장재', name: '버거 박스', unit: '1묶음(100ea)', price: 8900, note: '소모품' },
  { id: 'pack-bag', cat: '포장재', name: '포장 봉투', unit: '1묶음(200ea)', price: 6400, note: '소모품' },
  { id: 'pack-cup', cat: '포장재', name: '음료 컵 + 뚜껑', unit: '1묶음(100ea)', price: 9800, note: '소모품' },
  { id: 'pack-napkin', cat: '포장재', name: '냅킨', unit: '1박스(1,000ea)', price: 5200, note: '소모품' }
];

const DEFAULT_CATEGORIES = ['패티', '번', '소스', '치킨', '포장재'];

/* ---------- 매뉴얼 · 레시피 · 체크리스트 기본값 ----------
   실서비스(Supabase)의 매뉴얼 본문은 DB(manual_items, kind='manual')에 있습니다.
   아래는 localStorage 어댑터(개발용) 시드이며 레시피는 비워 둡니다(본사에서 등록). */
const DEFAULT_MANUALS = {
  manual: [],
  recipe: [],
  open: [
    { id: 'o-1', label: '냉장·냉동고 온도 확인 (냉장 0~4℃ / 냉동 -18℃ 이하)' },
    { id: 'o-2', label: '튀김유 산가 측정 및 여과' },
    { id: 'o-3', label: '식자재 유통기한 라벨 확인' },
    { id: 'o-4', label: '조리대·기구 소독' },
    { id: 'o-5', label: '직원 위생 복장 및 건강 상태 확인' },
    { id: 'o-6', label: '키오스크·POS·배달앱 주문 수신 테스트' },
    { id: 'o-7', label: '현금 시재 및 잔돈 준비' }
  ],
  close: [
    { id: 'c-1', label: '튀김유 여과 및 기름통 마감' },
    { id: 'c-2', label: '식자재 밀봉·라벨링 후 냉장 보관' },
    { id: 'c-3', label: '조리대·그릴·튀김기 세척' },
    { id: 'c-4', label: '포장재 및 소모품 재고 확인' },
    { id: 'c-5', label: '매출 마감 및 시재 확인' },
    { id: 'c-6', label: '쓰레기 분리 배출' },
    { id: 'c-7', label: '가스·전원 차단 확인' }
  ]
};

/* 하위 호환: 기존 코드/스크립트가 참조하던 이름 */
const CATALOG = DEFAULT_CATALOG;
const CATEGORIES = DEFAULT_CATEGORIES;

const ORDER_STATUS = {
  pending: { label: '접수대기', tone: 'wait', next: 'confirmed' },
  confirmed: { label: '본사확인', tone: 'progress', next: 'shipped' },
  shipped: { label: '출고완료', tone: 'done', next: null }
};

/* ---------- 최초 1회 시드 데이터 ---------- */
function seedNotices() {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'n-1004', title: '신메뉴 「핫크런치 치킨버거」 정식 출시 안내', cat: '신메뉴', important: true,
      date: new Date(now - day * 1).toISOString(),
      body: '11월 신메뉴 「핫크런치 치킨버거」가 전 매장에 정식 출시됩니다.\n\n· 판매가: 매장 표기가 기준\n· 구성: 스파이시 소스 치킨 패티 + 할라피뇨 + 체다\n· 교육 자료: 매뉴얼 → 버거 조리 공정 4번 항목\n\n출시 첫 주에는 스파이시 소스 재고를 평소보다 20% 여유 있게 준비해 주세요.'
    },
    {
      id: 'n-1003', title: '치킨 원육 단가 조정 안내 (11월 2주차)', cat: '단가변동', important: true,
      date: new Date(now - day * 3).toISOString(),
      body: '원육 시세 변동에 따라 아래 품목의 공급 단가가 조정됩니다.\n\n· 치킨 윙: 11,900원 → 12,400원\n· 치킨 텐더: 12,600원 → 13,100원\n\n적용일: 11월 2주차 발주분부터.\n기존 재고는 조정 전 단가로 출고됩니다.'
    },
    {
      id: 'n-1002', title: '하반기 위생 점검 일정 및 체크리스트 배포', cat: '위생점검', important: false,
      date: new Date(now - day * 6).toISOString(),
      body: '하반기 본사 위생 점검 일정을 안내드립니다.\n\n· 점검 기간: 11월 3주차 ~ 4주차\n· 점검 항목: 냉장·냉동 온도 기록, 유통기한 라벨링, 조리대 소독, 직원 위생 교육일지\n\n매뉴얼 → 오픈 체크리스트의 위생 항목을 미리 점검해 주세요.'
    }
  ];
}

function seedPosts() {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'p-501', storeId: 'yangsan', title: '주말 배달 주문 폭주 시 발주 마감 시간 조정 가능할까요?',
      body: '토·일 저녁에 배달 주문이 몰리면 금요일 발주가 늦어지는 경우가 있습니다. 주말 대비 발주 마감을 1시간 늦춰 주실 수 있을까요?',
      date: new Date(now - day * 2).toISOString(),
      comments: [
        { by: 'hq', name: '본사 운영팀', body: '문의 감사합니다. 금요일 발주 마감을 15:00 → 16:00으로 조정하는 안을 검토 중입니다. 다음 주 공지로 확정 안내드리겠습니다.', date: new Date(now - day * 1).toISOString() }
      ]
    },
    {
      id: 'p-500', storeId: 'gimhae', title: '신메뉴 소스 보관 온도 문의',
      body: '스파이시 소스 개봉 후 냉장 보관 며칠까지 가능한가요?',
      date: new Date(now - day * 4).toISOString(),
      comments: [
        { by: 'hq', name: '본사 운영팀', body: '개봉 후 냉장(0~4℃) 보관 기준 7일입니다. 매뉴얼 → 소스 관리 항목에 표로 정리되어 있습니다.', date: new Date(now - day * 3.5).toISOString() }
      ]
    }
  ];
}

function seedOrders() {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'O-20261113-0412', storeId: 'yangsan', createdAt: new Date(now - day * 1).toISOString(),
      status: 'confirmed', memo: '금요일 오전 배송 희망',
      items: [
        { id: 'patty-chicken', name: '치킨 패티 (크런치용)', unit: '1팩(20ea)', price: 21500, qty: 4 },
        { id: 'bun-brioche', name: '브리오슈 번', unit: '1박스(24ea)', price: 12800, qty: 3 },
        { id: 'sauce-crunch', name: '크런치 시그니처 소스', unit: '1통(2kg)', price: 14500, qty: 2 }
      ]
    },
    {
      id: 'O-20261110-0398', storeId: 'yangsan', createdAt: new Date(now - day * 4).toISOString(),
      status: 'shipped', memo: '',
      items: [
        { id: 'pack-box', name: '버거 박스', unit: '1묶음(100ea)', price: 8900, qty: 6 },
        { id: 'pack-bag', name: '포장 봉투', unit: '1묶음(200ea)', price: 6400, qty: 4 }
      ]
    }
  ];
}

/* ==========================================================================
   LocalStorage 어댑터
   ========================================================================== */
const LocalAdapter = (() => {
  const PREFIX = 'crunchs-portal:v1:';
  const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));
  const read = (key, fallback) => {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  };
  const write = (key, value) => {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return value;
  };
  const uid = (prefix) => prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function ensureSeed() {
    if (!localStorage.getItem(PREFIX + 'seeded')) {
      write('notices', seedNotices());
      write('posts', seedPosts());
      write('orders', seedOrders());
      write('seeded', true);
    }
    // 관리자 편집 데이터(카테고리·품목·매뉴얼) — 없으면 기본 예시로 시드
    if (localStorage.getItem(PREFIX + 'categories') === null) write('categories', clone(DEFAULT_CATEGORIES));
    if (localStorage.getItem(PREFIX + 'items') === null) write('items', clone(DEFAULT_CATALOG));
    if (localStorage.getItem(PREFIX + 'manuals') === null) write('manuals', clone(DEFAULT_MANUALS));

    // 알림 읽음 상태·체크리스트는 매장별 (본사 포함)
    STORE_PROFILES.map((s) => s.id).concat(['hq']).forEach((id) => {
      if (localStorage.getItem(PREFIX + 'checklist:' + id) === null) write('checklist:' + id, {});
    });

    // v1.0 체크리스트 키(open:0, close:3 …) → 항목 ID(o-1, c-4 …) 마이그레이션
    STORE_PROFILES.map((s) => s.id).concat(['hq']).forEach((id) => {
      const current = read('checklist:' + id, null);
      if (!current) return;
      const legacy = Object.keys(current).filter((k) => /^(open|close):\d+$/.test(k));
      if (!legacy.length) return;
      const next = {};
      Object.keys(current).forEach((k) => {
        const m = k.match(/^(open|close):(\d+)$/);
        if (m) next[(m[1] === 'open' ? 'o-' : 'c-') + (Number(m[2]) + 1)] = current[k];
        else next[k] = current[k];
      });
      write('checklist:' + id, next);
    });
  }

  const readCategories = () => read('categories', clone(DEFAULT_CATEGORIES)).slice();
  const readItems = () => read('items', clone(DEFAULT_CATALOG)).map((it) => ({ soldOut: false, ...it }));
  const readManuals = () => {
    const raw = read('manuals', clone(DEFAULT_MANUALS)) || {};
    return {
      manual: raw.manual || [],
      recipe: raw.recipe || [],
      open: raw.open || [],
      close: raw.close || []
    };
  };

  return {
    name: 'local',
    async init() { ensureSeed(); },

    /* 초대 코드·회원 목록은 Supabase 전용입니다. localStorage 모드에서는 비어 있습니다. */
    async listInviteCodes() { return []; },
    async listMembers() { return []; },
    /* 회원 추방도 Supabase 전용입니다(계정 삭제는 서버만 할 수 있습니다). */
    async deleteMember() { throw new Error('개발용(localStorage) 모드에서는 회원을 추방할 수 없습니다.'); },

    /* --- 발주 --- */
    async listOrders(storeId) {
      const all = read('orders', []);
      return all.filter((o) => o.storeId === storeId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    async listAllOrders() {
      return read('orders', []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    async createOrder(order) {
      const all = read('orders', []);
      const record = {
        id: 'O-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 9000) + 1000),
        createdAt: new Date().toISOString(),
        status: 'pending',
        ...order
      };
      all.push(record);
      write('orders', all);
      return record;
    },
    async updateOrderStatus(orderId, status) {
      const all = read('orders', []);
      const found = all.find((o) => o.id === orderId);
      if (!found) throw new Error('발주를 찾을 수 없습니다.');
      found.status = status;
      found.updatedAt = new Date().toISOString();
      write('orders', all);
      return found;
    },

    /* --- 공지 --- */
    async listNotices() {
      return read('notices', []).sort((a, b) => {
        if (!!b.important !== !!a.important) return b.important ? 1 : -1;
        return new Date(b.date) - new Date(a.date);
      });
    },
    async createNotice(notice) {
      const all = read('notices', []);
      const record = { id: 'n-' + Date.now(), date: new Date().toISOString(), comments: [], ...notice };
      all.unshift(record);
      write('notices', all);
      return record;
    },
    /* 본사(hq) 전용 — 공지 수정 */
    async updateNotice(id, patch) {
      const all = read('notices', []);
      const found = all.find((n) => n.id === id);
      if (!found) throw new Error('공지를 찾을 수 없습니다.');
      const p = patch || {};
      if (p.title !== undefined) {
        const title = String(p.title == null ? '' : p.title).trim();
        if (!title) throw new Error('공지 제목을 입력해 주세요.');
        found.title = title;
      }
      const cat = p.category !== undefined ? p.category : p.cat;
      if (cat !== undefined) found.cat = String(cat == null ? '' : cat).trim();
      if (p.body !== undefined) found.body = String(p.body == null ? '' : p.body);
      if (p.images !== undefined) found.images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
      const pinned = p.pinned !== undefined ? p.pinned : p.important;
      if (pinned !== undefined) found.important = !!pinned;
      found.updatedAt = new Date().toISOString();
      write('notices', all);
      return found;
    },
    /* 본사(hq) 전용 — 공지 삭제 (매장별 읽음 상태도 함께 정리) */
    async deleteNotice(id) {
      const all = read('notices', []);
      const next = all.filter((n) => n.id !== id);
      if (next.length === all.length) throw new Error('공지를 찾을 수 없습니다.');
      write('notices', next);
      STORE_PROFILES.map((s) => s.id).concat(['hq']).forEach((store) => {
        const key = 'read:' + store;
        const list = read(key, []);
        if (list.includes(id)) write(key, list.filter((x) => x !== id));
      });
      return next;
    },
    async readState(storeId) {
      return read('read:' + storeId, []);
    },
    async markNoticeRead(storeId, noticeId) {
      const list = read('read:' + storeId, []);
      if (!list.includes(noticeId)) { list.push(noticeId); write('read:' + storeId, list); }
      return list;
    },

    /* --- 건의 게시판 --- */
    async listPosts(storeId) {
      return read('posts', [])
        .filter((p) => p.storeId === storeId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    },
    async listAllPosts() {
      return read('posts', []).sort((a, b) => new Date(b.date) - new Date(a.date));
    },
    async createPost(post) {
      const all = read('posts', []);
      const record = { id: 'p-' + Date.now(), date: new Date().toISOString(), comments: [], ...post };
      all.unshift(record);
      write('posts', all);
      return record;
    },
    async deleteBoardPost(id) {
      const all = read('posts', []);
      const next = all.filter((p) => p.id !== id);
      if (next.length === all.length) throw new Error('글을 찾을 수 없습니다.');
      write('posts', next);
      return true;
    },
    async addComment(postId, comment) {
      const all = read('posts', []);
      const found = all.find((p) => p.id === postId);
      if (!found) throw new Error('게시글을 찾을 수 없습니다.');
      found.comments.push({ ...comment, date: new Date().toISOString() });
      write('posts', all);
      return found;
    },

    /* --- 발주 카테고리 (관리자 편집) --- */
    async listCategories() { return readCategories(); },
    async createCategory(name) {
      const next = String(name == null ? '' : name).trim();
      if (!next) throw new Error('카테고리 이름을 입력해 주세요.');
      if (next.length > 20) throw new Error('카테고리 이름은 20자 이내로 입력해 주세요.');
      const cats = readCategories();
      if (cats.includes(next)) throw new Error('이미 등록된 카테고리입니다.');
      cats.push(next);
      write('categories', cats);
      return cats;
    },
    async updateCategory(oldName, newName) {
      const next = String(newName == null ? '' : newName).trim();
      if (!next) throw new Error('카테고리 이름을 입력해 주세요.');
      if (next.length > 20) throw new Error('카테고리 이름은 20자 이내로 입력해 주세요.');
      const cats = readCategories();
      const index = cats.indexOf(oldName);
      if (index < 0) throw new Error('카테고리를 찾을 수 없습니다.');
      if (next === oldName) return cats;
      if (cats.includes(next)) throw new Error('이미 등록된 카테고리입니다.');
      cats[index] = next;
      write('categories', cats);
      const items = readItems().map((it) => (it.cat === oldName ? { ...it, cat: next } : it));
      write('items', items);
      return cats;
    },
    async deleteCategory(name, options) {
      const opts = options || {};
      const cats = readCategories();
      if (!cats.includes(name)) throw new Error('카테고리를 찾을 수 없습니다.');
      if (cats.length <= 1) throw new Error('카테고리는 최소 1개가 필요합니다.');
      const items = readItems();
      const affected = items.filter((it) => it.cat === name);
      let nextItems = items;
      if (affected.length) {
        if (opts.mode === 'move') {
          if (!opts.to || opts.to === name || !cats.includes(opts.to)) {
            throw new Error('품목을 옮길 카테고리를 선택해 주세요.');
          }
          nextItems = items.map((it) => (it.cat === name ? { ...it, cat: opts.to } : it));
        } else if (opts.mode === 'delete') {
          nextItems = items.filter((it) => it.cat !== name);
        } else {
          throw new Error('품목 처리 방식을 선택해 주세요.');
        }
      }
      write('items', nextItems);
      const nextCats = cats.filter((c) => c !== name);
      write('categories', nextCats);
      return { categories: nextCats, removedItems: affected.length };
    },

    /* --- 발주 품목 (관리자 편집) --- */
    async listItems() { return readItems(); },
    async createItem(data) {
      const payload = data || {};
      const cats = readCategories();
      const name = String(payload.name == null ? '' : payload.name).trim();
      const cat = String(payload.cat == null ? '' : payload.cat).trim();
      if (!cats.includes(cat)) throw new Error('카테고리를 선택해 주세요.');
      if (!name) throw new Error('품목명을 입력해 주세요.');
      const price = Number(payload.price);
      if (!Number.isFinite(price) || price < 0) throw new Error('단가를 0원 이상 숫자로 입력해 주세요.');
      const items = readItems();
      const record = {
        id: uid('it'),
        cat,
        name,
        unit: String(payload.unit == null ? '' : payload.unit).trim(),
        price,
        note: payload.note || '상온',
        soldOut: !!payload.soldOut
      };
      items.push(record);
      write('items', items);
      return record;
    },
    async updateItem(id, patch) {
      const items = readItems();
      const found = items.find((it) => it.id === id);
      if (!found) throw new Error('품목을 찾을 수 없습니다.');
      const next = { ...found, ...(patch || {}) };
      if (patch && patch.cat !== undefined && !readCategories().includes(patch.cat)) {
        throw new Error('카테고리를 선택해 주세요.');
      }
      if (!String(next.name || '').trim()) throw new Error('품목명을 입력해 주세요.');
      next.name = String(next.name).trim();
      next.unit = String(next.unit || '').trim();
      next.price = Math.max(0, Number(next.price) || 0);
      next.soldOut = !!next.soldOut;
      const index = items.indexOf(found);
      items[index] = next;
      write('items', items);
      return next;
    },
    async deleteItem(id) {
      const items = readItems();
      const next = items.filter((it) => it.id !== id);
      if (next.length === items.length) throw new Error('품목을 찾을 수 없습니다.');
      write('items', next);
      return next;
    },
    async setItemSoldOut(id, soldOut) {
      return this.updateItem(id, { soldOut: !!soldOut });
    },

    /* --- 매뉴얼 · 체크리스트 (관리자 편집) --- */
    async getManuals() { return readManuals(); },
    async createManualItem(group, data) {
      const manuals = readManuals();
      if (!manuals[group]) throw new Error('매뉴얼 구분이 올바르지 않습니다.');
      const payload = data || {};
      let record;
      if (group === 'manual' || group === 'recipe') {
        const title = String(payload.title == null ? '' : payload.title).trim();
        if (!title) throw new Error('제목을 입력해 주세요.');
        record = {
          id: uid(group === 'manual' ? 'm' : 'r'),
          title,
          summary: String(payload.summary == null ? '' : payload.summary).trim(),
          body: String(payload.body == null ? '' : (payload.body || payload.desc || '')).trim()
        };
        if (group === 'manual') {
          record.category = String(payload.category == null ? '' : payload.category).trim() || '기본 수칙';
        }
      } else {
        const label = String(payload.label == null ? '' : payload.label).trim();
        if (!label) throw new Error('체크 항목을 입력해 주세요.');
        record = { id: uid(group === 'open' ? 'o' : 'c'), label };
      }
      manuals[group].push(record);
      write('manuals', manuals);
      return record;
    },
    async updateManualItem(group, id, patch) {
      const manuals = readManuals();
      if (!manuals[group]) throw new Error('매뉴얼 구분이 올바르지 않습니다.');
      const list = manuals[group];
      const index = list.findIndex((m) => m.id === id);
      if (index < 0) throw new Error('항목을 찾을 수 없습니다.');
      const next = { ...list[index], ...(patch || {}) };
      if (group === 'manual' || group === 'recipe') {
        next.title = String(next.title || '').trim();
        next.summary = String(next.summary || '').trim();
        next.body = String(next.body == null ? (next.desc || '') : next.body).trim();
        if (!next.title) throw new Error('제목을 입력해 주세요.');
        if (group === 'manual') next.category = String(next.category || '').trim() || '기본 수칙';
      } else {
        next.label = String(next.label || '').trim();
        if (!next.label) throw new Error('체크 항목을 입력해 주세요.');
      }
      list[index] = next;
      write('manuals', manuals);
      return next;
    },
    async deleteManualItem(group, id) {
      const manuals = readManuals();
      if (!manuals[group]) throw new Error('매뉴얼 구분이 올바르지 않습니다.');
      const next = manuals[group].filter((m) => m.id !== id);
      if (next.length === manuals[group].length) throw new Error('항목을 찾을 수 없습니다.');
      manuals[group] = next;
      write('manuals', manuals);
      // 삭제된 항목의 체크 상태 정리 (매장별 + 본사)
      STORE_PROFILES.map((s) => s.id).concat(['hq']).forEach((store) => {
        const key = 'checklist:' + store;
        const current = read(key, null);
        if (current && Object.prototype.hasOwnProperty.call(current, id)) {
          delete current[id];
          write(key, current);
        }
      });
      return next;
    },

    /* --- 체크리스트 항목(오픈/마감) 별칭 ---
       화면에서는 manuals.open / manuals.close 그룹으로 관리하지만,
       다른 화면에서 체크리스트만 다룰 때 쓸 수 있도록 같은 저장소를 가리키는 메서드를 둡니다. */
    async listChecklists() {
      const manuals = readManuals();
      return { open: manuals.open, close: manuals.close };
    },
    async createChecklistItem(group, data) {
      if (group !== 'open' && group !== 'close') throw new Error('체크리스트 구분은 open 또는 close입니다.');
      return this.createManualItem(group, data);
    },
    async updateChecklistItem(group, id, patch) {
      if (group !== 'open' && group !== 'close') throw new Error('체크리스트 구분은 open 또는 close입니다.');
      return this.updateManualItem(group, id, patch);
    },
    async deleteChecklistItem(group, id) {
      if (group !== 'open' && group !== 'close') throw new Error('체크리스트 구분은 open 또는 close입니다.');
      return this.deleteManualItem(group, id);
    },

    /* --- 설정 백업 · 복원 · 초기화 --- */
    async exportConfig() {
      return {
        app: 'crunchs-portal',
        version: 1,
        exportedAt: new Date().toISOString(),
        categories: readCategories(),
        items: readItems(),
        manuals: readManuals()
      };
    },
    async importConfig(payload) {
      let data = payload;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { throw new Error('JSON 형식이 올바르지 않습니다.'); }
      }
      if (!data || typeof data !== 'object') throw new Error('가져올 설정 데이터가 비어 있습니다.');
      if (!Array.isArray(data.categories) || !data.categories.length) throw new Error('categories 배열이 필요합니다.');
      if (!Array.isArray(data.items)) throw new Error('items 배열이 필요합니다.');
      if (!data.manuals || typeof data.manuals !== 'object') throw new Error('manuals 객체가 필요합니다.');

      const categories = [];
      data.categories.forEach((raw) => {
        const name = String(raw == null ? '' : raw).trim();
        if (name && !categories.includes(name)) categories.push(name);
      });
      if (!categories.length) throw new Error('유효한 카테고리가 없습니다.');

      const seenItemIds = [];
      const items = data.items.map((raw, i) => {
        const it = raw || {};
        const cat = String(it.cat == null ? '' : it.cat).trim();
        const name = String(it.name == null ? '' : it.name).trim();
        if (!cat || !name) throw new Error('items[' + i + ']에 카테고리(cat) 또는 품목명(name)이 없습니다.');
        if (!categories.includes(cat)) categories.push(cat);
        let id = String(it.id == null ? '' : it.id).trim() || ('it-' + i + '-' + Date.now().toString(36));
        if (seenItemIds.includes(id)) id = id + '-' + i;
        seenItemIds.push(id);
        return {
          id, cat, name,
          unit: String(it.unit == null ? '' : it.unit).trim(),
          price: Math.max(0, Number(it.price) || 0),
          note: it.note || '상온',
          soldOut: !!it.soldOut
        };
      });

      const seenManualIds = [];
      const manuals = { manual: [], recipe: [], open: [], close: [] };
      ['manual', 'recipe', 'open', 'close'].forEach((group) => {
        const list = Array.isArray(data.manuals[group]) ? data.manuals[group] : [];
        manuals[group] = list.map((raw, i) => {
          const m = raw || {};
          let id = String(m.id == null ? '' : m.id).trim() || (group + '-' + i + '-' + Date.now().toString(36));
          if (seenManualIds.includes(id)) id = id + '-' + i;
          seenManualIds.push(id);
          if (group === 'manual' || group === 'recipe') {
            const title = String(m.title == null ? '' : m.title).trim();
            if (!title) throw new Error('manuals.' + group + '[' + i + ']에 제목(title)이 없습니다.');
            const row = {
              id, title,
              summary: String(m.summary == null ? '' : m.summary).trim(),
              body: String(m.body == null ? (m.desc == null ? '' : m.desc) : m.body).trim()
            };
            if (group === 'manual') row.category = String(m.category == null ? '' : m.category).trim() || '기본 수칙';
            return row;
          }
          const label = String(m.label == null ? '' : m.label).trim();
          if (!label) throw new Error('manuals.' + group + '[' + i + ']에 항목(label)이 없습니다.');
          return { id, label };
        });
      });

      /* manual 그룹이 없는 예전 백업을 적용해도 매뉴얼 글은 보존합니다. */
      if (!Array.isArray(data.manuals.manual)) manuals.manual = readManuals().manual;

      write('categories', categories);
      write('items', items);
      write('manuals', manuals);
      return {
        categories: categories.length,
        items: items.length,
        manuals: manuals.manual.length + manuals.recipe.length + manuals.open.length + manuals.close.length
      };
    },
    async resetConfig() {
      write('categories', clone(DEFAULT_CATEGORIES));
      write('items', clone(DEFAULT_CATALOG));
      write('manuals', clone(DEFAULT_MANUALS));
      STORE_PROFILES.map((s) => s.id).concat(['hq']).forEach((id) => write('checklist:' + id, {}));
      return this.exportConfig();
    },

    /* --- 일매출 (개발용: localStorage) --- */
    async listDailySales(query) {
      const q = query || {};
      const all = read('dailySales', []);
      return all
        .filter((r) => (!q.month || String(r.date).slice(0, 7) === q.month))
        .filter((r) => (!q.storeId || q.storeId === 'all' || r.storeId === q.storeId))
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    },
    async upsertDailySale(sale) {
      const all = read('dailySales', []);
      const row = {
        storeId: sale.storeId, date: sale.date,
        baemin: Number(sale.baemin) || 0, baeminOrders: Number(sale.baeminOrders) || 0,
        coupang: Number(sale.coupang) || 0, coupangOrders: Number(sale.coupangOrders) || 0,
        tacoBaemin: Number(sale.tacoBaemin) || 0, tacoBaeminOrders: Number(sale.tacoBaeminOrders) || 0,
        tacoCoupang: Number(sale.tacoCoupang) || 0, tacoCoupangOrders: Number(sale.tacoCoupangOrders) || 0,
        hall: Number(sale.hall) || 0, hallOrders: Number(sale.hallOrders) || 0,
        memo: sale.memo || ''
      };
      row.total = row.baemin + row.coupang + row.tacoBaemin + row.tacoCoupang + row.hall;
      const idx = all.findIndex((r) => r.storeId === row.storeId && r.date === row.date);
      if (idx >= 0) all[idx] = { ...all[idx], ...row }; else all.push(row);
      write('dailySales', all);
      return row;
    },
    async saveHallSales(sale) {
      const all = read('dailySales', []);
      const prev = all.find((r) => r.storeId === sale.storeId && r.date === sale.date);
      return this.upsertDailySale({
        storeId: sale.storeId, date: sale.date,
        baemin: prev ? prev.baemin : 0, baeminOrders: prev ? prev.baeminOrders : 0,
        coupang: prev ? prev.coupang : 0, coupangOrders: prev ? prev.coupangOrders : 0,
        tacoBaemin: prev ? prev.tacoBaemin : 0, tacoBaeminOrders: prev ? prev.tacoBaeminOrders : 0,
        tacoCoupang: prev ? prev.tacoCoupang : 0, tacoCoupangOrders: prev ? prev.tacoCoupangOrders : 0,
        hall: sale.hall,
        hallOrders: sale.hallOrders == null ? (prev ? prev.hallOrders : 0) : sale.hallOrders,
        memo: sale.memo == null ? (prev ? prev.memo : '') : sale.memo
      });
    },

    /* --- 점별서류등록 (개발용) — 사진은 브라우저 안에서 data URL 로 보관 --- */
    async listStoreDocuments() {
      return read('storeDocuments', []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    async createStoreDocument(doc) {
      const all = read('storeDocuments', []);
      const row = {
        id: doc.id || uid('doc'), storeId: doc.storeId, docType: doc.docType,
        crewName: doc.crewName || '', memo: doc.memo || '',
        images: Array.isArray(doc.images) ? doc.images.slice() : [],
        uploadedBy: null, uploaderName: '개발용', createdAt: new Date().toISOString()
      };
      all.push(row);
      write('storeDocuments', all);
      return row;
    },
    async uploadStoreDocumentImage(storeId, docId, blob, index) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
        reader.readAsDataURL(blob);
      });
      return 'local:' + docId + ':' + (Number(index) || 0) + ':' + dataUrl;
    },
    async deleteStoreDocFiles() { return true; },
    async deleteStoreDocument(doc) {
      const all = read('storeDocuments', []).filter((d) => d.id !== doc.id);
      write('storeDocuments', all);
      return true;
    },
    async storeDocImageUrls(paths) {
      const map = {};
      (paths || []).forEach((p) => {
        if (!p) return;
        const m = String(p).match(/^local:[^:]+:\d+:(.*)$/s);
        map[p] = m ? m[1] : p;
      });
      return map;
    },

    /* --- 매뉴얼 체크리스트 (매장별 체크 상태) --- */
    async getChecklist(storeId) {      return read('checklist:' + storeId, {});
    },
    async toggleChecklist(storeId, key) {
      const state = read('checklist:' + storeId, {});
      state[key] = !state[key];
      write('checklist:' + storeId, state);
      return state;
    }
  };
})();

/* ==========================================================================
   Supabase 어댑터 (실서비스)
   --------------------------------------------------------------------------
   · 화면 코드(app.js)는 아래 메서드 이름만 알고 있으므로 그대로 동작합니다.
   · 프론트엔드에는 공개용(publishable) 키만 들어갑니다.
     service_role / secret 키는 절대 이 파일이나 저장소에 넣지 않습니다.
   · 접근 통제는 전부 데이터베이스의 RLS 정책이 담당합니다. (supabase/schema.sql 참고)
   ========================================================================== */
const SUPABASE_URL = 'https://hgnnaazxpsytjsjmdgbv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MIfxqv5yr0WifnFss306hg_vqEtfEXg';

const SupabaseAdapter = (() => {
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  const fail = (error, fallback) => { throw new Error((error && error.message) || fallback || '요청을 처리하지 못했습니다.'); };
  const uid = (prefix) => prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = () => { const d = new Date(); return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };

  const mapOrder = (r) => ({
    id: r.id, storeId: r.store_id, status: r.status, memo: r.memo || '',
    items: Array.isArray(r.items) ? r.items : [], createdAt: r.created_at, updatedAt: r.updated_at || null
  });
  const mapNotice = (r) => ({
    id: r.id, title: r.title, cat: r.cat || '', important: !!r.important,
    date: r.created_at, updatedAt: r.updated_at || null, body: r.body || '',
    images: Array.isArray(r.images) ? r.images.filter(Boolean) : [], comments: []
  });
  const mapComment = (c) => ({ by: c.by_role, name: c.author_name, body: c.body, date: c.created_at });
  const mapPost = (r, comments) => ({ id: r.id, storeId: r.store_id, authorId: r.author_id || null, title: r.title, body: r.body || '', date: r.created_at, comments: comments || [] });
  const mapItem = (r) => ({ id: r.id, cat: r.cat, name: r.name, unit: r.unit || '', price: r.price, note: r.note || '상온', soldOut: !!r.sold_out });
  /* sales issue (SI) — 지점별 영업 이슈 글 */
  const mapIssue = (r) => ({
    id: r.id, storeId: r.store_id, date: String(r.issue_date || '').slice(0, 10),
    title: r.title || '', body: r.body || '',
    createdBy: r.created_by || null, createdAt: r.created_at, updatedAt: r.updated_at || null
  });
  const mapSale = (r) => ({
    id: r.id, storeId: r.store_id, date: String(r.sale_date || '').slice(0, 10),
    baemin: Number(r.baemin_sales) || 0, baeminOrders: Number(r.baemin_orders) || 0,
    coupang: Number(r.coupang_sales) || 0, coupangOrders: Number(r.coupang_orders) || 0,
    tacoBaemin: Number(r.taco_baemin_sales) || 0, tacoBaeminOrders: Number(r.taco_baemin_orders) || 0,
    tacoCoupang: Number(r.taco_coupang_sales) || 0, tacoCoupangOrders: Number(r.taco_coupang_orders) || 0,
    hall: Number(r.hall_sales) || 0, hallOrders: Number(r.hall_orders) || 0,
    total: Number(r.total_sales) || 0, memo: r.memo || '',
    updatedAt: r.updated_at || null
  });
  /* 점별서류등록 — 보건증 · 크루파일 */
  const DOC_BUCKET = 'store-documents';
  const mapDoc = (r) => ({
    id: r.id, storeId: r.store_id, docType: r.doc_type,
    crewName: r.crew_name || '', memo: r.memo || '',
    images: Array.isArray(r.images) ? r.images.filter(Boolean) : [],
    uploadedBy: r.uploaded_by || null, uploaderName: r.uploader_name || '',
    createdAt: r.created_at, updatedAt: r.updated_at || null
  });
  /* 거래명세서 — 지점별 발행 명세서 · 미수금 */
  const STATEMENT_BUCKET = 'statements';
  const mapStatement = (r) => ({
    id: r.id, storeId: r.store_id, storeName: r.store_name || '',
    date: String(r.statement_date || '').slice(0, 10),
    title: r.title || '', amount: Number(r.amount) || 0, memo: r.memo || '',
    files: Array.isArray(r.files) ? r.files.filter(Boolean) : [],
    isPaid: !!r.is_paid, paidAt: r.paid_at || null,
    createdBy: r.created_by || null, createdAt: r.created_at, updatedAt: r.updated_at || null
  });
  /* Ops — 매장 운영 단축·연장 글 */
  const mapOps = (r) => ({
    id: r.id, storeId: r.store_id, storeName: r.store_name || '',
    authorId: r.author_id || null, authorName: r.author_name || '',
    templateType: r.template_type === 'extend' ? 'extend' : (r.template_type === 'custom' ? 'custom' : 'shorten'),
    title: r.title || '', content: r.content || '', status: r.status || '접수',
    createdAt: r.created_at, updatedAt: r.updated_at || null
  });
  const mapManual = (r) => {
    if (r.kind === 'manual') {
      return {
        id: r.id, category: r.category || '기타', title: r.title || '',
        summary: r.summary || '', body: r.body || ''
      };
    }
    if (r.kind === 'recipe') {
      return { id: r.id, category: r.category || '버거', title: r.title || '', summary: r.summary || '', body: r.body || '' };
    }
    return { id: r.id, label: r.title || '' };
  };

  /* 아이디 → Supabase Auth 이메일 매핑 (가상 도메인 @crunchs.kr)
     · 'yangsan01' → 'yangsan01@crunchs.kr'
     · '@' 가 포함된 입력은 이메일 그대로 사용 */
  const AUTH_DOMAIN = 'crunchs.kr';
  const toEmail = (idOrEmail) => {
    const v = String(idOrEmail == null ? '' : idOrEmail).trim().toLowerCase();
    if (!v) return '';
    return v.indexOf('@') >= 0 ? v : v + '@' + AUTH_DOMAIN;
  };

  const inviteReason = (reason) => {
    const table = {
      empty: '초대 코드를 입력해 주세요.',
      code_required: '초대 코드를 입력해 주세요.',
      not_found: '초대 코드를 찾을 수 없습니다. 코드를 다시 확인해 주세요.',
      used: '이미 사용된 초대 코드입니다. 본사에 새 코드를 요청해 주세요.',
      already_used: '이미 사용된 초대 코드입니다. 본사에 새 코드를 요청해 주세요.',
      expired: '사용 기간이 지난 초대 코드입니다. 본사에 새 코드를 요청해 주세요.',
      store_mismatch: '이 초대 코드는 다른 지점 전용입니다. 지점을 다시 확인해 주세요.',
      store_required: '가입할 지점을 선택해 주세요.',
      store_not_found: '선택한 지점을 찾을 수 없습니다. 본사에 문의해 주세요.',
      not_authenticated: '로그인 상태가 아닙니다. 다시 시도해 주세요.'
    };
    return table[String(reason == null ? '' : reason).toLowerCase()] || '초대 코드가 올바르지 않습니다.';
  };

  async function rows(query) {
    const { data, error } = await query;
    if (error) fail(error);
    return data || [];
  }
  async function one(query) {
    const { data, error } = await query;
    if (error) fail(error);
    return data;
  }
  const nextSort = async (table, filter) => {
    let q = client.from(table).select('sort');
    if (filter) q = filter(q);
    const data = await rows(q);
    return data.reduce((m, r) => Math.max(m, Number(r.sort) || 0), 0) + 1;
  };
  const removeMissing = async (table, keepIds) => {
    const existing = await rows(client.from(table).select('id'));
    const keep = keepIds.map(String);
    for (const r of existing) {
      if (keep.indexOf(String(r.id)) >= 0) continue;
      const { error } = await client.from(table).delete().eq('id', r.id);
      if (error) fail(error);
    }
  };

  async function loadComments(postIds) {
    if (!postIds.length) return {};
    const data = await rows(client.from('board_comments').select('*').in('post_id', postIds).order('created_at'));
    const map = {};
    data.forEach((c) => { (map[c.post_id] = map[c.post_id] || []).push(mapComment(c)); });
    return map;
  }

  async function listPostsWhere(storeId) {
    let q = client.from('board_posts').select('*').order('created_at', { ascending: false });
    if (storeId) q = client.from('board_posts').select('*').eq('store_id', storeId).order('created_at', { ascending: false });
    const data = await rows(q);
    const comments = await loadComments(data.map((p) => p.id));
    return data.map((p) => mapPost(p, comments[p.id]));
  }

  return {
    name: 'supabase',
    client,

    /* ======================================================================
       인증
       ====================================================================== */
    auth: {
      async signIn(idOrEmail, password) {
        const email = toEmail(idOrEmail);
        if (!email) throw new Error('아이디를 입력해 주세요.');
        const { error } = await client.auth.signInWithPassword({
          email,
          password: String(password == null ? '' : password)
        });
        if (error) {
          const raw = error.message || '';
          if (/invalid login/i.test(raw)) throw new Error('아이디 또는 비밀번호를 확인해 주세요.');
          if (/not confirmed/i.test(raw)) throw new Error('이메일 인증이 완료되지 않은 계정입니다. 본사에 문의해 주세요.');
          if (/rate limit|too many/i.test(raw)) throw new Error('로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.');
          throw new Error('로그인에 실패했습니다. 아이디 또는 비밀번호를 확인해 주세요.');
        }
        const profile = await this.currentProfile();
        if (!profile) {
          await client.auth.signOut();
          throw new Error('계정에 매장·권한 정보가 없습니다. 본사에 문의해 주세요.');
        }
        return profile;
      },
      async signOut() {
        await client.auth.signOut();
      },
      /* 로그인한 본인 비밀번호 변경 — Supabase Auth updateUser({ password })
         · GoTrue 가 너무 짧은/약한 비밀번호를 거절하면 그 사유를 한국어로 바꿔 보여 줍니다. */
      async changePassword(newPassword) {
        const pw = String(newPassword == null ? '' : newPassword);
        if (pw.length < 6) throw new Error('새 비밀번호는 6자 이상으로 입력해 주세요.');
        const { error } = await client.auth.updateUser({ password: pw });
        if (error) {
          const raw = error.message || '';
          if (/should be at least|too short|length|weak|strength/i.test(raw)) throw new Error('새 비밀번호가 너무 짧거나 약합니다. 6자 이상으로 다시 시도해 주세요. (' + raw + ')');
          if (/same|different from the old|reauthentication/i.test(raw)) throw new Error('지금 쓰는 비밀번호와 다른 새 비밀번호를 입력해 주세요.');
          if (/session|not authenticated|jwt|expired/i.test(raw)) throw new Error('로그인 세션이 만료되었습니다. 다시 로그인한 뒤 변경해 주세요.');
          throw new Error('비밀번호를 변경하지 못했습니다. ' + raw);
        }
        return true;
      },
      async session() {
        const { data } = await client.auth.getSession();
        return (data && data.session) || null;
      },
      async currentProfile() {
        const session = await this.session();
        if (!session) return null;
        const data = await one(client.from('profiles')
          .select('role,store_id,store_name,owner_name')
          .eq('id', session.user.id)
          .maybeSingle());
        if (!data) return null;
        return {
          role: data.role,
          storeId: data.store_id,
          storeName: data.store_name,
          ownerName: data.owner_name,
          email: session.user.email,
          userId: session.user.id
        };
      },

      /* 초대 코드 검증 (소바하지 않음) */
      async verifyInvite(code) {
        const { data, error } = await client.rpc('verify_invite_code', { p_code: String(code == null ? '' : code).trim() });
        if (error) fail(error);
        const row = Array.isArray(data) ? data[0] : data;
        return row || { valid: false, reason: 'not_found', allow_store_choice: false };
      },

      /* 가입 화면 지점 드롭다운 옵션 */
      async storeOptions() {
        const { data, error } = await client.rpc('list_store_options');
        if (error || !data) return [];
        return data.map((r) => ({ id: r.id, name: r.name }));
      },

      /* 초대 코드로 점주 가입 → 즉시 로그인 */
      async signUpWithInvite(input) {
        const code = String((input && input.code) || '').trim().toUpperCase();
        const ownerName = String((input && input.ownerName) || '').trim();
        const email = toEmail(input && (input.id || input.email));
        const password = String((input && input.password) || '');
        const storeId = String((input && input.storeId) || '').trim();

        if (!email) throw new Error('아이디를 입력해 주세요.');
        const check = await this.verifyInvite(code);
        if (!check.valid) throw new Error('유효하지 않거나 이미 사용된 초대 코드입니다.');
        const hqCode = check.role === 'hq';
        if (!hqCode) {
          if (check.allow_store_choice && !storeId) throw new Error('지점을 선택해 주세요.');
          if (!check.allow_store_choice && storeId && storeId !== check.store_id) {
            throw new Error('이 초대 코드는 「' + check.store_name + '」 전용입니다. 지점을 다시 확인해 주세요.');
          }
        }

        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: {
              invite_code: code,
              store_id: hqCode ? null : (storeId || (check.store_id || null)),
              owner_name: ownerName
            }
          }
        });
        if (error) {
          const raw = error.message || '';
          if (/already registered|already exists|user already/i.test(raw)) throw new Error('이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.');
          if (/password/i.test(raw)) throw new Error('비밀번호는 6자 이상으로 입력해 주세요.');
          if (/invite_/i.test(raw)) throw new Error('유효하지 않거나 이미 사용된 초대 코드입니다.');
          throw new Error('유효하지 않거나 이미 사용된 초대 코드입니다. 코드를 확인해 주세요.');
        }
        if (!data || !data.session) {
          throw new Error('가입은 접수되었지만 이메일 인증이 필요합니다. 본사에 문의해 주세요.');
        }

        const profile = await this.currentProfile();
        if (!profile || (profile.role !== 'hq' && !profile.storeId)) {
          await client.auth.signOut();
          throw new Error('초대 코드 적용에 실패했습니다. 코드를 확인하거나 본사에 문의해 주세요.');
        }
        return profile;
      }
    },

    async init() { /* 세션은 signIn / persistSession 이 관리합니다. */ },

    /* ======================================================================
       발주
       ====================================================================== */
    async listOrders(storeId) {
      const data = await rows(client.from('orders').select('*').eq('store_id', storeId).order('created_at', { ascending: false }));
      return data.map(mapOrder);
    },
    async listAllOrders() {
      const data = await rows(client.from('orders').select('*').order('created_at', { ascending: false }));
      return data.map(mapOrder);
    },
    async createOrder(order) {
      const payload = {
        id: 'O-' + stamp() + '-' + String(Math.floor(Math.random() * 9000) + 1000),
        store_id: order.storeId,
        status: order.status || 'pending',
        memo: order.memo || '',
        items: (order.items || []).map((it) => ({
          id: it.id, name: it.name, unit: it.unit, price: Number(it.price) || 0, qty: Number(it.qty) || 0
        }))
      };
      const data = await one(client.from('orders').insert(payload).select().single());
      return mapOrder(data);
    },
    async updateOrderStatus(orderId, status) {
      const data = await one(client.from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId).select().single());
      return mapOrder(data);
    },

    /* ======================================================================
       공지
       ====================================================================== */
    async listNotices() {
      const data = await rows(client.from('notices').select('*')
        .order('important', { ascending: false })
        .order('created_at', { ascending: false }));
      return data.map(mapNotice);
    },
    async createNotice(notice) {
      const payload = {
        id: 'n-' + Date.now(),
        title: String(notice.title || '').trim(),
        cat: notice.cat || '',
        important: !!notice.important,
        body: notice.body || '',
        images: Array.isArray(notice.images) ? notice.images.filter(Boolean) : []
      };
      if (!payload.title) throw new Error('공지 제목을 입력해 주세요.');
      const data = await one(client.from('notices').insert(payload).select().single());
      return mapNotice(data);
    },
    /* 본사(hq) 전용 — 공지 수정. RLS(notices_write_hq)가 hq 이외의 UPDATE를 0행 처리합니다. */
    async updateNotice(id, patch) {
      const p = patch || {};
      const body = { updated_at: new Date().toISOString() };
      if (p.title !== undefined) {
        const title = String(p.title == null ? '' : p.title).trim();
        if (!title) throw new Error('공지 제목을 입력해 주세요.');
        body.title = title;
      }
      const cat = p.category !== undefined ? p.category : p.cat;
      if (cat !== undefined) body.cat = String(cat == null ? '' : cat).trim();
      if (p.body !== undefined) body.body = String(p.body == null ? '' : p.body);
      if (p.images !== undefined) body.images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
      const pinned = p.pinned !== undefined ? p.pinned : p.important;
      if (pinned !== undefined) body.important = !!pinned;
      const data = await one(client.from('notices').update(body).eq('id', id).select().maybeSingle());
      if (!data) throw new Error('공지를 수정하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return mapNotice(data);
    },
    /* 본사(hq) 전용 — 공지 삭제. notice_reads 는 ON DELETE CASCADE 로 함께 정리됩니다. */
    async deleteNotice(id) {
      const data = await rows(client.from('notices').delete().eq('id', id).select());
      if (!data.length) throw new Error('공지를 삭제하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return true;
    },
    async readState(storeId) {
      const data = await rows(client.from('notice_reads').select('notice_id').eq('store_id', storeId));
      return data.map((r) => r.notice_id);
    },
    async markNoticeRead(storeId, noticeId) {
      const { error } = await client.from('notice_reads')
        .upsert({ store_id: storeId, notice_id: noticeId }, { onConflict: 'store_id,notice_id', ignoreDuplicates: true });
      if (error) fail(error);
      return this.readState(storeId);
    },

    /* ======================================================================
       sales issue (SI) — 지점별 영업 이슈
       · 글 조회: RLS 가 점주는 자기 지점만, 본사는 전 지점을 돌려줍니다.
       · 점주 읽음: sales_issue_reads 에 (글, 사용자) 한 줄. 한 번 생기면 read_at 유지.
       ====================================================================== */
    async listSalesIssues() {
      const data = await rows(client.from('sales_issues').select('*')
        .order('issue_date', { ascending: false })
        .order('created_at', { ascending: false }));
      return data.map(mapIssue);
    },
    async listSalesIssueReads() {
      const data = await rows(client.from('sales_issue_reads').select('*').order('read_at', { ascending: false }));
      return data.map((r) => ({ issueId: r.issue_id, userId: r.user_id, storeId: r.store_id, readAt: r.read_at }));
    },
    /* 본사 전용 — 지점 글 작성. RLS(sales_issues_insert_hq)가 hq 이외를 거부합니다. */
    async createSalesIssue(issue) {
      const p = issue || {};
      const payload = {
        store_id: p.storeId,
        issue_date: p.date || new Date().toISOString().slice(0, 10),
        title: String(p.title == null ? '' : p.title).trim(),
        body: String(p.body == null ? '' : p.body).trim()
      };
      if (!payload.store_id) throw new Error('지점을 선택해 주세요.');
      if (payload.title.length < 2) throw new Error('제목을 2자 이상 입력해 주세요.');
      if (!payload.body) throw new Error('내용을 입력해 주세요.');
      const data = await one(client.from('sales_issues').insert(payload).select().single());
      return mapIssue(data);
    },
    /* 본사 전용 — 지점 글 수정 */
    async updateSalesIssue(id, patch) {
      const p = patch || {};
      const body = { updated_at: new Date().toISOString() };
      if (p.storeId !== undefined) body.store_id = p.storeId;
      if (p.date !== undefined) body.issue_date = p.date;
      if (p.title !== undefined) {
        const title = String(p.title == null ? '' : p.title).trim();
        if (title.length < 2) throw new Error('제목을 2자 이상 입력해 주세요.');
        body.title = title;
      }
      if (p.body !== undefined) {
        const text = String(p.body == null ? '' : p.body).trim();
        if (!text) throw new Error('내용을 입력해 주세요.');
        body.body = text;
      }
      const data = await one(client.from('sales_issues').update(body).eq('id', id).select().maybeSingle());
      if (!data) throw new Error('글을 수정하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return mapIssue(data);
    },
    /* 본사 전용 — 지점 글 삭제. 읽음 기록은 ON DELETE CASCADE 로 함께 정리됩니다. */
    async deleteSalesIssue(id) {
      const data = await rows(client.from('sales_issues').delete().eq('id', id).select());
      if (!data.length) throw new Error('글을 삭제하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return true;
    },
    /* 점주·본사 — 본인 읽음 처리(한 번만 기록, 재호출해도 read_at 유지) */
    async markSalesIssueRead(issue) {
      const { data: sess } = await client.auth.getSession();
      const session = (sess && sess.session) || null;
      if (!session) throw new Error('로그인 상태가 아닙니다. 다시 로그인해 주세요.');
      const { error } = await client.from('sales_issue_reads').upsert({
        issue_id: issue.id,
        user_id: session.user.id,
        store_id: issue.storeId,
        read_at: new Date().toISOString()
      }, { onConflict: 'issue_id,user_id', ignoreDuplicates: true });
      if (error) fail(error);
      return this.listSalesIssueReads();
    },

    /* ======================================================================
       건의 게시판
       ====================================================================== */
    async listPosts(storeId) { return listPostsWhere(storeId); },
    async listAllPosts() { return listPostsWhere(null); },
    async createPost(post) {
      const payload = {
        id: 'p-' + Date.now(),
        store_id: post.storeId,
        title: String(post.title || '').trim(),
        body: String(post.body || '').trim()
      };
      if (!payload.title) throw new Error('제목을 입력해 주세요.');
      /* author_id 는 DB 기본값(auth.uid())으로 채워집니다. */
      const data = await one(client.from('board_posts').insert(payload).select().single());
      return mapPost(data, []);
    },
    /* 본사(hq) 전용 — 건의 글 삭제. board_comments 는 ON DELETE CASCADE 로 함께 정리됩니다. */
    async deleteBoardPost(id) {
      const data = await rows(client.from('board_posts').delete().eq('id', id).select());
      if (!data.length) throw new Error('글을 삭제하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return true;
    },
    async addComment(postId, comment) {
      const payload = {
        post_id: postId,
        by_role: comment.by || 'owner',
        author_name: comment.name || '',
        body: String(comment.body || '').trim()
      };
      if (!payload.body) throw new Error('댓글 내용을 입력해 주세요.');
      const { error } = await client.from('board_comments').insert(payload);
      if (error) fail(error);
      const data = await one(client.from('board_posts').select('*').eq('id', postId).maybeSingle());
      return data ? mapPost(data, []) : null;
    },

    /* ======================================================================
       가맹 상담 접수 (본사 전용 조회)
       ====================================================================== */
    async listApplications() {
      const data = await rows(client.from('franchise_applications')
        .select('*').order('created_at', { ascending: false }).limit(200));
      return data.map((r) => ({
        id: r.id, name: r.name, phone: r.phone, region: r.region || '',
        memo: r.memo || '', receiptNo: r.receipt_no || '', date: r.created_at
      }));
    },

    /* ======================================================================
       초대 코드 (본사 전용 관리)
       ====================================================================== */
    async listInviteCodes() {
      const data = await rows(client.from('invite_codes').select('*').order('created_at', { ascending: false }).limit(200));
      return data.map((r) => ({
        code: r.code, role: r.role || 'owner', memo: r.memo || '',
        storeId: r.store_id, storeName: r.store_name,
        usedBy: r.used_by, usedAt: r.used_at, expiresAt: r.expires_at, createdAt: r.created_at
      }));
    },
    async createInviteCode(input) {
      const payload = input || {};
      const role = payload.role === 'hq' ? 'hq' : 'owner';
      const memo = String(payload.memo == null ? '' : payload.memo).trim().slice(0, 60);
      const allowChoice = role === 'hq' ? false : !!payload.allowChoice;
      const storeId = String(payload.storeId == null ? '' : payload.storeId).trim();
      let storeName = String(payload.storeName == null ? '' : payload.storeName).trim();

      if (role === 'hq') {
        /* 본사 관리자 코드는 지점을 쓰지 않습니다 */
        storeName = '';
      } else {
        const stores = await rows(client.from('stores').select('id,name'));
        if (!allowChoice) {
          if (!storeId) throw new Error('초대할 지점을 선택해 주세요.');
          const target = stores.filter((s) => s.id === storeId)[0];
          if (!target) throw new Error('지점을 찾을 수 없습니다.');
          storeName = target.name;
        } else {
          storeName = '';
        }
      }

      let code = String(payload.code == null ? '' : payload.code).trim().toUpperCase();
      if (code && !/^[A-Z0-9-]{4,24}$/.test(code)) {
        throw new Error('코드는 영문 대문자·숫자·하이픈 4~24자로 입력해 주세요.');
      }
      const days = Math.max(1, Math.min(365, Number(payload.days) || 14));

      if (!code) {
        const prefix = role === 'hq' ? 'HQ-' : 'CRUNCHS-';
        let tries = 0;
        do {
          code = prefix + Math.random().toString(36).slice(2, 6).toUpperCase();
          tries += 1;
        } while (tries < 6 && (await this.listInviteCodes()).some((c) => c.code === code));
      }

      const session = await this.auth.session();
      const { error } = await client.from('invite_codes').insert({
        code,
        role,
        memo: memo || null,
        store_id: role === 'hq' || allowChoice ? null : storeId,
        store_name: role === 'hq' || allowChoice ? null : storeName,
        expires_at: new Date(Date.now() + days * 86400000).toISOString(),
        created_by: session ? session.user.id : null
      });
      if (error) {
        if (/duplicate key/i.test(error.message || '')) throw new Error('이미 같은 코드가 있습니다. 다른 코드를 사용해 주세요.');
        fail(error);
      }
      return this.listInviteCodes();
    },
    async deleteInviteCode(code) {
      const { error } = await client.from('invite_codes').delete().eq('code', code);
      if (error) fail(error);
      return this.listInviteCodes();
    },

    /* ======================================================================
       회원 목록 (본사 전용 · 관리자 설정 → 회원 관리)
       ----------------------------------------------------------------------
       profiles + auth.users 를 서버 함수(list_members)가 합쳐 돌려줍니다.
       RLS 대신 함수가 is_hq() 를 확인하므로 점주 세션에서는 호출이 거부됩니다.
       ====================================================================== */
    async listMembers() {
      const { data, error } = await client.rpc('list_members');
      if (error) fail(error);
      return (data || []).map((r) => ({
        id: r.id,
        role: r.role,
        storeId: r.store_id,
        storeName: r.store_name,
        ownerName: r.owner_name,
        loginId: r.login_id,
        email: r.email,
        joinedAt: r.joined_at
      }));
    },

    /* ======================================================================
       회원 추방(계정 삭제) — 본사 전용 · 관리자 설정 → 회원 관리
       ----------------------------------------------------------------------
       서버 함수 delete_member(uuid) 가 첫 줄에서 is_hq() 를 확인하고
       본인 계정(MEMBER_DELETE_SELF)을 거부합니다. auth.users 를 지우면
       profiles·auth.identities·auth.sessions 가 CASCADE 로 정리됩니다.
       ====================================================================== */
    async deleteMember(userId) {
      if (!userId) throw new Error('추방할 회원을 찾지 못했습니다.');
      const { data, error } = await client.rpc('delete_member', { target_user_id: userId });
      if (error) {
        const msg = String(error.message || '');
        if (/MEMBER_DELETE_FORBIDDEN/.test(msg)) throw new Error('본사 관리자만 회원을 추방할 수 있습니다.');
        if (/MEMBER_DELETE_SELF/.test(msg)) throw new Error('본인 계정은 추방할 수 없습니다.');
        if (/MEMBER_NOT_FOUND/.test(msg)) throw new Error('이미 삭제된 회원입니다. 목록을 새로 고쳐 주세요.');
        if (/MEMBER_DELETE_NO_TARGET/.test(msg)) throw new Error('추방할 회원을 찾지 못했습니다.');
        fail(error);
      }
      return data;
    },

    /* ======================================================================
       발주 카테고리 (본사 편집)
       ====================================================================== */
    async listCategories() {
      const data = await rows(client.from('categories').select('name').order('sort'));
      return data.map((c) => c.name);
    },
    async createCategory(name) {
      const next = String(name == null ? '' : name).trim();
      if (!next) throw new Error('카테고리 이름을 입력해 주세요.');
      if (next.length > 20) throw new Error('카테고리 이름은 20자 이내로 입력해 주세요.');
      const cats = await this.listCategories();
      if (cats.indexOf(next) >= 0) throw new Error('이미 등록된 카테고리입니다.');
      const sort = await nextSort('categories');
      const { error } = await client.from('categories').insert({ id: next, name: next, sort });
      if (error) fail(error);
      return this.listCategories();
    },
    async updateCategory(oldName, newName) {
      const next = String(newName == null ? '' : newName).trim();
      if (!next) throw new Error('카테고리 이름을 입력해 주세요.');
      if (next.length > 20) throw new Error('카테고리 이름은 20자 이내로 입력해 주세요.');
      const cats = await this.listCategories();
      if (cats.indexOf(oldName) < 0) throw new Error('카테고리를 찾을 수 없습니다.');
      if (next === oldName) return cats;
      if (cats.indexOf(next) >= 0) throw new Error('이미 등록된 카테고리입니다.');
      // 기본키(id)를 바꾸면 catalog_items.cat 이 ON UPDATE CASCADE 로 함께 옮겨집니다.
      const { error } = await client.from('categories').update({ id: next, name: next }).eq('id', oldName);
      if (error) fail(error);
      return this.listCategories();
    },
    async deleteCategory(name, options) {
      const opts = options || {};
      const cats = await this.listCategories();
      if (cats.indexOf(name) < 0) throw new Error('카테고리를 찾을 수 없습니다.');
      if (cats.length <= 1) throw new Error('카테고리는 최소 1개가 필요합니다.');
      const affected = await rows(client.from('catalog_items').select('id').eq('cat', name));
      if (affected.length) {
        if (opts.mode === 'move') {
          if (!opts.to || opts.to === name || cats.indexOf(opts.to) < 0) throw new Error('품목을 옮길 카테고리를 선택해 주세요.');
          const { error } = await client.from('catalog_items').update({ cat: opts.to }).eq('cat', name);
          if (error) fail(error);
        } else if (opts.mode === 'delete') {
          const { error } = await client.from('catalog_items').delete().eq('cat', name);
          if (error) fail(error);
        } else {
          throw new Error('품목 처리 방식을 선택해 주세요.');
        }
      }
      const { error } = await client.from('categories').delete().eq('id', name);
      if (error) fail(error);
      return { categories: await this.listCategories(), removedItems: affected.length };
    },

    /* ======================================================================
       발주 품목 (본사 편집)
       ====================================================================== */
    async listItems() {
      const data = await rows(client.from('catalog_items').select('*').order('sort'));
      return data.map(mapItem);
    },
    async createItem(data) {
      const payload = data || {};
      const cats = await this.listCategories();
      const name = String(payload.name == null ? '' : payload.name).trim();
      const cat = String(payload.cat == null ? '' : payload.cat).trim();
      if (cats.indexOf(cat) < 0) throw new Error('카테고리를 선택해 주세요.');
      if (!name) throw new Error('품목명을 입력해 주세요.');
      const price = Number(payload.price);
      if (!Number.isFinite(price) || price < 0) throw new Error('단가를 0원 이상 숫자로 입력해 주세요.');
      const sort = await nextSort('catalog_items');
      const record = {
        id: uid('it'), cat, name,
        unit: String(payload.unit == null ? '' : payload.unit).trim(),
        price, note: payload.note || '상온', sold_out: !!payload.soldOut, sort
      };
      const row = await one(client.from('catalog_items').insert(record).select().single());
      return mapItem(row);
    },
    async updateItem(id, patch) {
      const p = patch || {};
      const body = { updated_at: new Date().toISOString() };
      if (p.cat !== undefined) {
        const cats = await this.listCategories();
        if (cats.indexOf(p.cat) < 0) throw new Error('카테고리를 선택해 주세요.');
        body.cat = p.cat;
      }
      if (p.name !== undefined) {
        const n = String(p.name).trim();
        if (!n) throw new Error('품목명을 입력해 주세요.');
        body.name = n;
      }
      if (p.unit !== undefined) body.unit = String(p.unit == null ? '' : p.unit).trim();
      if (p.price !== undefined) body.price = Math.max(0, Number(p.price) || 0);
      if (p.note !== undefined) body.note = p.note || '상온';
      if (p.soldOut !== undefined) body.sold_out = !!p.soldOut;
      const row = await one(client.from('catalog_items').update(body).eq('id', id).select().single());
      return mapItem(row);
    },
    async deleteItem(id) {
      const data = await rows(client.from('catalog_items').delete().eq('id', id).select());
      if (!data.length) throw new Error('품목을 찾을 수 없습니다.');
      return this.listItems();
    },
    async setItemSoldOut(id, soldOut) {
      return this.updateItem(id, { soldOut: !!soldOut });
    },

    /* ======================================================================
       매뉴얼 · 레시피 · 체크리스트
       kind: manual(매뉴얼 글) / recipe(레시피) / open·close(체크리스트)
       ====================================================================== */
    async getManuals() {
      const data = await rows(client.from('manual_items').select('*').order('sort'));
      const out = { manual: [], recipe: [], open: [], close: [] };
      data.forEach((r) => { if (out[r.kind]) out[r.kind].push(mapManual(r)); });
      return out;
    },
    async createManualItem(group, data) {
      if (['manual', 'recipe', 'open', 'close'].indexOf(group) < 0) throw new Error('매뉴얼 구분이 올바르지 않습니다.');
      const payload = data || {};
      const isDoc = group === 'manual' || group === 'recipe';
      const raw = isDoc ? payload.title : payload.label;
      const title = String(raw == null ? '' : raw).trim();
      if (!title) throw new Error(isDoc ? '제목을 입력해 주세요.' : '체크 항목을 입력해 주세요.');
      const sort = await nextSort('manual_items', (q) => q.eq('kind', group));
      const record = {
        id: uid(group === 'manual' ? 'm' : group === 'recipe' ? 'r' : group === 'open' ? 'o' : 'c'),
        kind: group,
        title,
        summary: isDoc ? String(payload.summary == null ? '' : payload.summary).trim() : null,
        body: isDoc ? String(payload.body == null ? (payload.desc == null ? '' : payload.desc) : payload.body).trim() : null,
        category: isDoc
          ? (String(payload.category == null ? '' : payload.category).trim() || (group === 'manual' ? '기본 수칙' : '버거'))
          : null,
        sort
      };
      const row = await one(client.from('manual_items').insert(record).select().single());
      return mapManual(row);
    },
    async updateManualItem(group, id, patch) {
      if (['manual', 'recipe', 'open', 'close'].indexOf(group) < 0) throw new Error('매뉴얼 구분이 올바르지 않습니다.');
      const p = patch || {};
      const isDoc = group === 'manual' || group === 'recipe';
      const body = {};
      if (isDoc) {
        if (p.title !== undefined) {
          const t = String(p.title || '').trim();
          if (!t) throw new Error('제목을 입력해 주세요.');
          body.title = t;
        }
        if (p.summary !== undefined) body.summary = String(p.summary == null ? '' : p.summary).trim();
        if (p.body !== undefined || p.desc !== undefined) {
          const src = p.body !== undefined ? p.body : p.desc;
          body.body = String(src == null ? '' : src).trim();
        }
        if (isDoc && p.category !== undefined) {
          body.category = String(p.category == null ? '' : p.category).trim() || (group === 'manual' ? '기본 수칙' : '버거');
        }
      } else if (p.label !== undefined) {
        const l = String(p.label || '').trim();
        if (!l) throw new Error('체크 항목을 입력해 주세요.');
        body.title = l;
      }
      const row = await one(client.from('manual_items').update(body).eq('id', id).eq('kind', group).select().single());
      return mapManual(row);
    },
    async deleteManualItem(group, id) {
      const data = await rows(client.from('manual_items').delete().eq('id', id).eq('kind', group).select());
      if (!data.length) throw new Error('항목을 찾을 수 없습니다.');
      // 삭제된 항목의 체크 상태 정리 (매장별 + 본사)
      const { error } = await client.from('checklists').delete().eq('item_key', id);
      if (error) fail(error);
      const manuals = await this.getManuals();
      return manuals[group];
    },
    async listChecklists() {
      const manuals = await this.getManuals();
      return { open: manuals.open, close: manuals.close };
    },
    async createChecklistItem(group, data) { return this.createManualItem(group, data); },
    async updateChecklistItem(group, id, patch) { return this.updateManualItem(group, id, patch); },
    async deleteChecklistItem(group, id) { return this.deleteManualItem(group, id); },

    /* ======================================================================
       설정 백업 · 복원 · 초기화
       ====================================================================== */
    async exportConfig() {
      return {
        app: 'crunchs-portal',
        version: 2,
        exportedAt: new Date().toISOString(),
        categories: await this.listCategories(),
        items: await this.listItems(),
        manuals: await this.getManuals()
      };
    },
    async importConfig(payload) {
      let data = payload;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { throw new Error('JSON 형식이 올바르지 않습니다.'); }
      }
      if (!data || typeof data !== 'object') throw new Error('가져올 설정 데이터가 비어 있습니다.');
      if (!Array.isArray(data.categories) || !data.categories.length) throw new Error('categories 배열이 필요합니다.');
      if (!Array.isArray(data.items)) throw new Error('items 배열이 필요합니다.');
      if (!data.manuals || typeof data.manuals !== 'object') throw new Error('manuals 객체가 필요합니다.');

      const categories = [];
      data.categories.forEach((raw) => {
        const name = String(raw == null ? '' : raw).trim();
        if (name && categories.indexOf(name) < 0) categories.push(name);
      });
      if (!categories.length) throw new Error('유효한 카테고리가 없습니다.');

      const items = data.items.map((raw, i) => {
        const it = raw || {};
        const cat = String(it.cat == null ? '' : it.cat).trim();
        const name = String(it.name == null ? '' : it.name).trim();
        if (!cat || !name) throw new Error('items[' + i + ']에 카테고리(cat) 또는 품목명(name)이 없습니다.');
        if (categories.indexOf(cat) < 0) categories.push(cat);
        return {
          id: String(it.id == null ? '' : it.id).trim() || ('it-import-' + i),
          cat, name,
          unit: String(it.unit == null ? '' : it.unit).trim(),
          price: Math.max(0, Number(it.price) || 0),
          note: it.note || '상온',
          sold_out: !!it.soldOut,
          sort: i + 1
        };
      });

      const manuals = { manual: [], recipe: [], open: [], close: [] };
      ['manual', 'recipe', 'open', 'close'].forEach((group) => {
        const list = Array.isArray(data.manuals[group]) ? data.manuals[group] : [];
        manuals[group] = list.map((raw, i) => {
          const m = raw || {};
          if (group === 'manual' || group === 'recipe') {
            const title = String(m.title == null ? '' : m.title).trim();
            if (!title) throw new Error('manuals.' + group + '[' + i + ']에 제목(title)이 없습니다.');
            return {
              id: String(m.id || ((group === 'manual' ? 'm' : 'r') + '-import-' + i)),
              kind: group,
              title,
              summary: String(m.summary == null ? '' : m.summary).trim(),
              body: String(m.body == null ? (m.desc == null ? '' : m.desc) : m.body).trim(),
              category: group === 'manual' ? (String(m.category == null ? '' : m.category).trim() || '기본 수칙') : null,
              sort: i + 1
            };
          }
          const label = String(m.label == null ? '' : m.label).trim();
          if (!label) throw new Error('manuals.' + group + '[' + i + ']에 항목(label)이 없습니다.');
          return { id: String(m.id || (group.charAt(0) + '-import-' + i)), kind: group, title: label, body: null, sort: i + 1 };
        });
      });

      /* 적용: 카테고리 → 품목 → 매뉴얼 순서로 upsert 하고, 빠진 항목은 삭제합니다. */
      for (let i = 0; i < categories.length; i++) {
        const { error } = await client.from('categories').upsert({ id: categories[i], name: categories[i], sort: i + 1 }, { onConflict: 'id' });
        if (error) fail(error);
      }
      if (items.length) {
        const { error } = await client.from('catalog_items').upsert(items, { onConflict: 'id' });
        if (error) fail(error);
      }
      await removeMissing('catalog_items', items.map((it) => it.id));
      await removeMissing('categories', categories);
      const manualRows = [].concat(manuals.manual, manuals.recipe, manuals.open, manuals.close);
      if (manualRows.length) {
        const { error } = await client.from('manual_items').upsert(manualRows, { onConflict: 'id' });
        if (error) fail(error);
      }
      /* 예전 백업 파일(manual 그룹이 없는 v1 JSON)을 그대로 적용해도
         매뉴얼 글이 지워지지 않도록, manual 그룹이 없으면 기존 매뉴얼 글은 보존합니다. */
      const keepIds = manualRows.map((m) => m.id);
      if (!Array.isArray(data.manuals.manual)) {
        const current = await this.getManuals();
        current.manual.forEach((m) => keepIds.push(m.id));
      }
      await removeMissing('manual_items', keepIds);

      return {
        categories: categories.length,
        items: items.length,
        manuals: manuals.manual.length + manuals.recipe.length + manuals.open.length + manuals.close.length
      };
    },
    async resetConfig() {
      await this.importConfig({
        categories: DEFAULT_CATEGORIES.slice(),
        items: DEFAULT_CATALOG.map((it) => ({ ...it })),
        manuals: {
          manual: DEFAULT_MANUALS.manual.map((m) => ({ ...m })),
          recipe: DEFAULT_MANUALS.recipe.map((m) => ({ ...m })),
          open: DEFAULT_MANUALS.open.map((m) => ({ ...m })),
          close: DEFAULT_MANUALS.close.map((m) => ({ ...m }))
        }
      });
      const { error } = await client.from('checklists').delete().neq('store_id', '');
      if (error) fail(error);
      return this.exportConfig();
    },

    /* ======================================================================
       일매출 (daily_sales)
       · 조회: 본사는 전체 지점, 점주는 본인 매장만 (RLS)
       · 배달 플랫폼(배민·쿠팡이츠) 입력/수정: 본사 전용
       · 홀·포장 입력: 점주도 가능 — 단, RPC upsert_hall_sales 로만
       ====================================================================== */
    async listDailySales(query) {
      const q = query || {};
      const ym = String(q.month || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) {
        const d = new Date();
        return this.listDailySales({ ...q, month: d.getFullYear() + '-' + pad(d.getMonth() + 1) });
      }
      const y = Number(ym.slice(0, 4));
      const m = Number(ym.slice(5, 7));
      const lastDay = new Date(y, m, 0).getDate();
      let sel = client.from('daily_sales').select('*')
        .gte('sale_date', ym + '-01')
        .lte('sale_date', ym + '-' + pad(lastDay))
        .order('sale_date', { ascending: false });
      if (q.storeId && q.storeId !== 'all') sel = sel.eq('store_id', q.storeId);
      const data = await rows(sel);
      return data.map(mapSale);
    },
    /* 본사(hq) 전용 — 배민·쿠팡이츠·홀·포장 전부 입력/수정.
       점주 계정으로 호출하면 RLS(0행)와 트리거(DAILY_SALES_PLATFORM_HQ_ONLY)가 막습니다. */
    async upsertDailySale(sale) {
      const payload = {
        store_id: sale.storeId,
        sale_date: sale.date,
        baemin_sales: Math.max(0, Math.round(Number(sale.baemin) || 0)),
        baemin_orders: Math.max(0, Math.round(Number(sale.baeminOrders) || 0)),
        coupang_sales: Math.max(0, Math.round(Number(sale.coupang) || 0)),
        coupang_orders: Math.max(0, Math.round(Number(sale.coupangOrders) || 0)),
        taco_baemin_sales: Math.max(0, Math.round(Number(sale.tacoBaemin) || 0)),
        taco_baemin_orders: Math.max(0, Math.round(Number(sale.tacoBaeminOrders) || 0)),
        taco_coupang_sales: Math.max(0, Math.round(Number(sale.tacoCoupang) || 0)),
        taco_coupang_orders: Math.max(0, Math.round(Number(sale.tacoCoupangOrders) || 0)),
        hall_sales: Math.max(0, Math.round(Number(sale.hall) || 0)),
        hall_orders: Math.max(0, Math.round(Number(sale.hallOrders) || 0)),
        memo: String(sale.memo == null ? '' : sale.memo)
      };
      const data = await one(client.from('daily_sales')
        .upsert(payload, { onConflict: 'store_id,sale_date' }).select().maybeSingle());
      if (!data) throw new Error('매출을 저장하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return mapSale(data);
    },
    /* 점주용 — 홀·포장 매출만 저장 (배달 플랫폼 컬럼은 건드리지 않습니다) */
    async saveHallSales(sale) {
      const { data, error } = await client.rpc('upsert_hall_sales', {
        p_store_id: sale.storeId,
        p_sale_date: sale.date,
        p_hall_sales: Math.max(0, Math.round(Number(sale.hall) || 0)),
        p_hall_orders: sale.hallOrders == null || sale.hallOrders === '' ? null : Math.max(0, Math.round(Number(sale.hallOrders) || 0)),
        p_memo: sale.memo == null ? null : String(sale.memo)
      });
      if (error) {
        const msg = error.message || '';
        if (/DAILY_SALES_OTHER_STORE/.test(msg)) throw new Error('본인 매장 매출만 입력할 수 있습니다.');
        if (/DAILY_SALES_PLATFORM_HQ_ONLY/.test(msg)) throw new Error('배민·쿠팡이츠 매출은 본사만 수정할 수 있습니다.');
        if (/DAILY_SALES_FUTURE_DATE/.test(msg)) throw new Error('오늘 이후 날짜는 입력할 수 없습니다.');
        if (/DAILY_SALES_NOT_AUTHENTICATED|JWT/i.test(msg)) throw new Error('로그인이 만료되었습니다. 다시 로그인해 주세요.');
        fail(error, '매출을 저장하지 못했습니다.');
      }
      return mapSale(Array.isArray(data) ? data[0] : data);
    },

    /* ======================================================================
       점별서류등록 (보건증 · 크루파일)
       · 조회/등록/삭제 권한은 DB RLS가 정합니다:
         점주 = 본인 지점만 / 본사(is_hq) = 전 지점.
       · 사진은 비공개 버킷 'store-documents' 의 {store_id}/{문서id}/{n}.jpg 에
         올리고, 화면에는 1시간짜리 서명 URL로만 표시합니다.
         Storage 정책도 같은 기준이라 남의 지점 사진은 서명 URL도 받을 수 없습니다.
       ====================================================================== */
    async listStoreDocuments() {
      const data = await rows(client.from('store_documents').select('*')
        .order('created_at', { ascending: false }));
      return data.map(mapDoc);
    },
    async createStoreDocument(doc) {
      const p = doc || {};
      const images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
      if (!p.storeId) throw new Error('지점을 선택해 주세요.');
      if (!images.length) throw new Error('사진을 1장 이상 올려 주세요.');
      if (images.length > 10) throw new Error('사진은 최대 10장까지 올릴 수 있습니다.');
      const payload = {
        store_id: p.storeId,
        doc_type: p.docType === 'crew_file' ? 'crew_file' : 'health_cert',
        crew_name: String(p.crewName == null ? '' : p.crewName).trim().slice(0, 40),
        memo: String(p.memo == null ? '' : p.memo).trim().slice(0, 200),
        images
      };
      if (p.id) payload.id = p.id;
      const data = await one(client.from('store_documents').insert(payload).select().single());
      return mapDoc(data);
    },
    /* 사진 1장 업로드 (브라우저에서 축소한 JPEG Blob) → 저장 경로 반환 */
    async uploadStoreDocumentImage(storeId, docId, blob, index) {
      const safeStore = String(storeId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const safeDoc = String(docId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeStore || !safeDoc) throw new Error('서류 정보가 올바르지 않습니다.');
      const path = safeStore + '/' + safeDoc + '/' + Date.now().toString(36) + '-' + (Number(index) || 0) + '.jpg';
      const { error } = await client.storage.from(DOC_BUCKET).upload(path, blob, {
        contentType: 'image/jpeg', cacheControl: '3600', upsert: false
      });
      if (error) {
        const raw = error.message || '';
        if (/row-level security|policy|not authorized|denied/i.test(raw)) throw new Error('사진을 올릴 권한이 없습니다. 본인 지점 서류만 등록할 수 있습니다.');
        if (/bucket not found/i.test(raw)) throw new Error('사진 저장소가 아직 준비되지 않았습니다. 본사에 문의해 주세요.');
        fail(error, '사진 업로드에 실패했습니다.');
      }
      return path;
    },
    /* 등록 전에 올리다 만 사진 정리 */
    async deleteStoreDocFiles(paths) {
      const list = (Array.isArray(paths) ? paths : []).filter(Boolean);
      if (!list.length) return true;
      await client.storage.from(DOC_BUCKET).remove(list);
      return true;
    },
    /* 서류 삭제 — 행을 지운 뒤 사진 파일도 지웁니다(권한은 RLS가 판단). */
    async deleteStoreDocument(doc) {
      if (!doc || !doc.id) throw new Error('삭제할 서류를 찾지 못했습니다.');
      const data = await rows(client.from('store_documents').delete().eq('id', doc.id).select());
      if (!data.length) throw new Error('서류를 삭제하지 못했습니다. 본인 지점 서류만 삭제할 수 있습니다.');
      const imgs = (doc.images || []).filter(Boolean);
      if (imgs.length) {
        const { error } = await client.storage.from(DOC_BUCKET).remove(imgs);
        if (error) { /* 행은 이미 지워졌습니다. 파일만 남으면 본사가 정리합니다. */ }
      }
      return true;
    },
    /* 비공개 버킷 사진 → 1시간 서명 URL (경로→URL) */
    async storeDocImageUrls(paths) {
      const list = (Array.isArray(paths) ? paths : []).filter(Boolean);
      const map = {};
      if (!list.length) return map;
      const { data, error } = await client.storage.from(DOC_BUCKET).createSignedUrls(list, 3600);
      if (error) {
        fail(error, '서류 사진을 불러오지 못했습니다.');
      }
      (data || []).forEach((r) => {
        if (r && r.path && r.signedUrl) map[r.path] = r.signedUrl;
        else if (r && r.error) { /* 권한 없는 경로 */ }
      });
      return map;
    },

    /* ======================================================================
       Ops — 매장 운영 단축·연장 등록
       · 조회/작성/삭제 권한은 DB RLS가 정합니다:
         점주 = 본인 지점만 / 본사(is_hq) = 전 지점.
       ====================================================================== */
    async listOpsPosts() {
      const data = await rows(client.from('ops_posts').select('*')
        .order('created_at', { ascending: false }));
      return data.map(mapOps);
    },
    async createOpsPost(post) {
      const p = post || {};
      if (!p.storeId) throw new Error('지점을 선택해 주세요.');
      const title = String(p.title == null ? '' : p.title).trim();
      const content = String(p.content == null ? '' : p.content).trim();
      if (!title) throw new Error('제목을 입력해 주세요.');
      if (title.length > 120) throw new Error('제목은 120자까지 쓸 수 있습니다.');
      if (content.length > 2000) throw new Error('내용은 2000자까지 쓸 수 있습니다.');
      const payload = {
        store_id: p.storeId,
        template_type: p.templateType === 'extend' ? 'extend' : (p.templateType === 'custom' ? 'custom' : 'shorten'),
        title,
        content
      };
      if (p.id) payload.id = p.id;
      const data = await one(client.from('ops_posts').insert(payload).select().single());
      return mapOps(data);
    },
    /* 글 삭제 — 점주는 본인 지점·본인 글만, 본사는 전 지점(권한은 RLS가 판단). */
    async deleteOpsPost(post) {
      if (!post || !post.id) throw new Error('삭제할 글을 찾지 못했습니다.');
      const data = await rows(client.from('ops_posts').delete().eq('id', post.id).select());
      if (!data.length) throw new Error('글을 삭제하지 못했습니다. 우리 지점에 등록한 글만 삭제할 수 있습니다.');
      return true;
    },

    /* ======================================================================
       거래명세서 · 미수금
       · 본사가 지점별로 발행한 명세서. 점주는 자기 지점 것만 조회합니다.
       · 입금완료(is_paid) 변경은 본사만 — RLS가 강제합니다.
       · 점주가 팝업에서 「확인했어요」를 누르면 statement_reads 에 한 줄 남습니다.
       · 첨부(PDF·사진)는 비공개 버킷 'statements' 의 {store_id}/{명세서id}/... 에
         두고, 화면에는 1시간 서명 URL로만 보여 줍니다.
       ====================================================================== */
    async listStatements() {
      const data = await rows(client.from('statements').select('*')
        .order('statement_date', { ascending: false })
        .order('created_at', { ascending: false }));
      return data.map(mapStatement);
    },
    async listStatementReads() {
      const data = await rows(client.from('statement_reads').select('*').order('read_at', { ascending: false }));
      return data.map((r) => ({ statementId: r.statement_id, userId: r.user_id, storeId: r.store_id, readAt: r.read_at }));
    },
    /* 본사 전용 — 명세서 등록. RLS(statements_insert_hq)가 hq 이외를 거부합니다. */
    async createStatement(st) {
      const p = st || {};
      if (!p.storeId) throw new Error('지점을 선택해 주세요.');
      const title = String(p.title == null ? '' : p.title).trim();
      if (!title) throw new Error('품목(제목)을 입력해 주세요.');
      const amount = Math.round(Number(p.amount) || 0);
      if (!(amount > 0)) throw new Error('금액을 1원 이상 입력해 주세요.');
      const payload = {
        store_id: p.storeId,
        statement_date: p.date || new Date().toISOString().slice(0, 10),
        title,
        amount,
        memo: String(p.memo == null ? '' : p.memo).trim(),
        files: Array.isArray(p.files) ? p.files.filter(Boolean) : []
      };
      if (p.id) payload.id = p.id;
      const data = await one(client.from('statements').insert(payload).select().single());
      return mapStatement(data);
    },
    /* 본사 전용 — 입금완료 / 입금취소 */
    async setStatementPaid(id, isPaid) {
      const paid = !!isPaid;
      const data = await one(client.from('statements')
        .update({ is_paid: paid, paid_at: paid ? new Date().toISOString() : null })
        .eq('id', id).select().maybeSingle());
      if (!data) throw new Error('입금 상태를 바꾸지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      return mapStatement(data);
    },
    /* 본사 전용 — 명세서 삭제(첨부 파일도 함께) */
    async deleteStatement(st) {
      if (!st || !st.id) throw new Error('삭제할 명세서를 찾지 못했습니다.');
      const data = await rows(client.from('statements').delete().eq('id', st.id).select());
      if (!data.length) throw new Error('명세서를 삭제하지 못했습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
      const files = (st.files || []).map((f) => (typeof f === 'string' ? f : f && f.path)).filter(Boolean);
      if (files.length) {
        const { error } = await client.storage.from(STATEMENT_BUCKET).remove(files);
        if (error) { /* 행은 이미 지워졌습니다. 파일만 남으면 본사가 정리합니다. */ }
      }
      return true;
    },
    /* 점주·본사 — 확인(읽음) 기록. 한 번 생기면 read_at 유지. */
    async markStatementRead(st) {
      const { data: sess } = await client.auth.getSession();
      const session = (sess && sess.session) || null;
      if (!session) throw new Error('로그인 상태가 아닙니다. 다시 로그인해 주세요.');
      const { error } = await client.from('statement_reads').upsert({
        statement_id: st.id,
        user_id: session.user.id,
        store_id: st.storeId,
        read_at: new Date().toISOString()
      }, { onConflict: 'statement_id,user_id', ignoreDuplicates: true });
      if (error) fail(error);
      return this.listStatementReads();
    },
    /* 첨부 1개 업로드 → 파일 메타데이터 반환 */
    async uploadStatementFile(storeId, statementId, file, index) {
      const safeStore = String(storeId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const safeId = String(statementId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeStore || !safeId) throw new Error('명세서 정보가 올바르지 않습니다.');
      const rawName = String((file && file.name) || 'file');
      const ext = (rawName.match(/\.[a-zA-Z0-9]{1,6}$/) || [''])[0].toLowerCase();
      const base = rawName.replace(/\.[a-zA-Z0-9]{1,6}$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'file';
      const path = safeStore + '/' + safeId + '/' + Date.now().toString(36) + '-' + (Number(index) || 0) + '-' + base + ext;
      const type = (file && file.type) || (/^\.pdf$/i.test(ext) ? 'application/pdf' : 'application/octet-stream');
      const { error } = await client.storage.from(STATEMENT_BUCKET).upload(path, file, {
        contentType: type, cacheControl: '3600', upsert: false
      });
      if (error) {
        const raw = error.message || '';
        if (/row-level security|policy|not authorized|denied/i.test(raw)) throw new Error('파일을 올릴 권한이 없습니다. 본사 관리자 계정으로 다시 시도해 주세요.');
        if (/bucket not found/i.test(raw)) throw new Error('명세서 파일 저장소가 아직 준비되지 않았습니다. 본사에 문의해 주세요.');
        fail(error, '파일 업로드에 실패했습니다.');
      }
      return { path, name: rawName, type, size: (file && file.size) || 0 };
    },
    async deleteStatementFiles(paths) {
      const list = (Array.isArray(paths) ? paths : []).filter(Boolean);
      if (!list.length) return true;
      await client.storage.from(STATEMENT_BUCKET).remove(list);
      return true;
    },
    /* 비공개 버킷 첨부 → 1시간 서명 URL (경로→URL)
       · createSignedUrl(단건)은 다운로드 강제 없이 열람(Inline) URL을 발급합니다.
         → PDF가 새 탭에서 바로 보입니다. */
    async statementFileUrls(paths) {
      const list = (Array.isArray(paths) ? paths : []).filter(Boolean);
      const map = {};
      for (const path of list) {
        const { data, error } = await client.storage.from(STATEMENT_BUCKET).createSignedUrl(path, 3600);
        if (!error && data && data.signedUrl) map[path] = data.signedUrl;
      }
      return map;
    },

    /* ======================================================================
       매뉴얼 체크리스트 (매장별 체크 상태)
       ====================================================================== */
    async getChecklist(storeId) {
      const data = await rows(client.from('checklists').select('item_key,checked').eq('store_id', storeId));
      const state = {};
      data.forEach((r) => { state[r.item_key] = !!r.checked; });
      return state;
    },
    async toggleChecklist(storeId, key) {
      const state = await this.getChecklist(storeId);
      const next = !state[key];
      const { error } = await client.from('checklists')
        .upsert({ store_id: storeId, item_key: key, checked: next, updated_at: new Date().toISOString() },
                { onConflict: 'store_id,item_key' });
      if (error) fail(error);
      state[key] = next;
      return state;
    }
  };
})();

/* 데이터 소스: Supabase (실서비스) */
const DB = SupabaseAdapter;

window.CRUNCHS = { DB, CATALOG, CATEGORIES, DEFAULT_CATALOG, DEFAULT_CATEGORIES, DEFAULT_MANUALS, ORDER_STATUS, STORE_PROFILES };
