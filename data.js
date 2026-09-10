/**
 * data.js — 저장/불러오기 레이어
 *
 * 현재: LocalStorage 기반 (로그인 없이 단일 기기)
 * 향후: WeddingDB.setBackend('supabase', { url, anonKey }) 한 줄로
 *       클라우드 동기화·공유 기능으로 교체 가능하도록 설계
 */

const WeddingDB = (() => {
  /* ─── 스키마 버전 ─── */
  const VERSION = 1;
  const ROOT_KEY = 'wedding_planner_v1';

  /* ─── 기본 데이터 구조 ─── */
  const DEFAULT_STATE = {
    version: VERSION,
    settings: {
      weddingDate: '',   // 'YYYY-MM-DD'
      venueName: '',
      totalBudget: 0,
    },
    tasks: [],           // 타임라인 할 일
    budget: [],          // 예산 카테고리
    vendors: [],         // 업체
    guests: [],          // 하객
    houseItems: [],      // 신혼집 체크리스트
    travels: [],         // 신혼여행 일정
    travelItems: [],     // 신혼여행 준비물
  };

  /* ─── 기본 예산 카테고리 ─── */
  const DEFAULT_BUDGET_CATS = [
    { id: 'b1', category: '예식장',   estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b2', category: '식사',     estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b3', category: '스드메',   estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b4', category: '예물',     estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b5', category: '신혼여행', estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b6', category: '혼수',     estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b7', category: '신혼집',   estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
    { id: 'b8', category: '기타',     estimated: 0, contracted: 0, spent: 0, depositDate: '', balanceDate: '', memo: '' },
  ];

  /* ─── 기본 타임라인 할 일 템플릿 ─── */
  /* daysBeforeKey: 결혼식 D-day 기준 N일 전 */
  const TIMELINE_TEMPLATES = [
    // 12개월 전
    { title: '결혼식 날짜 및 예식장 확정', category: '예식장',   daysBeforeKey: 365, owner: 'together' },
    { title: '총 예산 수립',               category: '예산',     daysBeforeKey: 360, owner: 'together' },
    { title: '신혼집 알아보기 시작',        category: '신혼집',   daysBeforeKey: 360, owner: 'together' },
    // 10개월 전
    { title: '스드메 업체 상담 및 계약',    category: '스드메',   daysBeforeKey: 300, owner: 'bride'   },
    { title: '예물 (반지) 결정',           category: '예물',     daysBeforeKey: 300, owner: 'together' },
    // 8개월 전
    { title: '청첩장 디자인 선정',          category: '청첩장',   daysBeforeKey: 240, owner: 'together' },
    { title: '혼수 목록 작성',             category: '혼수',     daysBeforeKey: 240, owner: 'together' },
    { title: '신혼여행 목적지 결정',        category: '신혼여행', daysBeforeKey: 240, owner: 'together' },
    // 6개월 전
    { title: '신혼여행 예약',              category: '신혼여행', daysBeforeKey: 180, owner: 'together' },
    { title: '식사 메뉴 및 업체 확정',      category: '식사',     daysBeforeKey: 180, owner: 'together' },
    { title: '사진·영상 업체 계약',         category: '스드메',   daysBeforeKey: 180, owner: 'together' },
    { title: '신혼집 계약',                category: '신혼집',   daysBeforeKey: 150, owner: 'together' },
    // 4개월 전
    { title: '청첩장 제작 및 배포',         category: '청첩장',   daysBeforeKey: 120, owner: 'together' },
    { title: '예식 사회자·축가 섭외',       category: '예식',     daysBeforeKey: 120, owner: 'together' },
    { title: '혼수·가전 구매 시작',         category: '혼수',     daysBeforeKey: 120, owner: 'together' },
    // 3개월 전
    { title: '드레스·한복 최종 피팅',       category: '스드메',   daysBeforeKey: 90,  owner: 'bride'   },
    { title: '폐백·이바지 준비',            category: '예식',     daysBeforeKey: 90,  owner: 'bride'   },
    { title: '신혼집 이사 준비',            category: '신혼집',   daysBeforeKey: 90,  owner: 'together' },
    // 2개월 전
    { title: '결혼식 최종 인원 확인',       category: '하객',     daysBeforeKey: 60,  owner: 'together' },
    { title: '부케·장식 결정',             category: '예식',     daysBeforeKey: 60,  owner: 'bride'   },
    { title: '피부 관리 시작',             category: '뷰티',     daysBeforeKey: 60,  owner: 'bride'   },
    // 1개월 전
    { title: '청첩장 최종 발송 확인',       category: '청첩장',   daysBeforeKey: 30,  owner: 'together' },
    { title: '스드메 잔금 납부',           category: '스드메',   daysBeforeKey: 30,  owner: 'together' },
    { title: '예식장 잔금 납부',           category: '예식장',   daysBeforeKey: 30,  owner: 'together' },
    { title: '신혼여행 짐 준비',           category: '신혼여행', daysBeforeKey: 14,  owner: 'together' },
    // 1주 전
    { title: '리허설 및 동선 확인',         category: '예식',     daysBeforeKey: 7,   owner: 'together' },
    { title: '헤어·메이크업 최종 확인',     category: '스드메',   daysBeforeKey: 7,   owner: 'bride'   },
    { title: '예식 당일 타임라인 최종 확인', category: '예식',     daysBeforeKey: 3,   owner: 'together' },
    // 당일
    { title: '결혼식 당일 🎉',             category: '당일',     daysBeforeKey: 0,   owner: 'together' },
  ];

  /* ─── 기본 신혼집 체크리스트 ─── */
  const DEFAULT_HOUSE_ITEMS = [
    { id: 'h1',  name: '냉장고',       category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h2',  name: '세탁기',       category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h3',  name: '에어컨',       category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h4',  name: 'TV',           category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h5',  name: '청소기',       category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h6',  name: '전자레인지',    category: 'appliance', amount: 0, where: '', note: '', checked: false },
    { id: 'h7',  name: '침대 (프레임+매트리스)', category: 'furniture', amount: 0, where: '', note: '', checked: false },
    { id: 'h8',  name: '소파',         category: 'furniture', amount: 0, where: '', note: '', checked: false },
    { id: 'h9',  name: '식탁·의자',    category: 'furniture', amount: 0, where: '', note: '', checked: false },
    { id: 'h10', name: '옷장',         category: 'furniture', amount: 0, where: '', note: '', checked: false },
    { id: 'h11', name: '침구류',       category: 'daily',     amount: 0, where: '', note: '', checked: false },
    { id: 'h12', name: '커튼·블라인드', category: 'daily',    amount: 0, where: '', note: '', checked: false },
    { id: 'h13', name: '주방용품',     category: 'daily',     amount: 0, where: '', note: '', checked: false },
    { id: 'h14', name: '욕실용품',     category: 'daily',     amount: 0, where: '', note: '', checked: false },
  ];

  /* ─── 기본 여행 준비물 ─── */
  const DEFAULT_TRAVEL_ITEMS = [
    { id: 'ti1',  name: '여권',           category: 'doc',   checked: false },
    { id: 'ti2',  name: '항공권 출력/저장', category: 'doc',   checked: false },
    { id: 'ti3',  name: '호텔 예약 확인서', category: 'doc',   checked: false },
    { id: 'ti4',  name: '여행자 보험 증서', category: 'doc',   checked: false },
    { id: 'ti5',  name: '국제 신용카드',    category: 'doc',   checked: false },
    { id: 'ti6',  name: '수영복',          category: 'cloth', checked: false },
    { id: 'ti7',  name: '선크림',          category: 'beauty', checked: false },
    { id: 'ti8',  name: '멀티 어댑터',     category: 'elec',  checked: false },
    { id: 'ti9',  name: '카메라/충전기',    category: 'elec',  checked: false },
    { id: 'ti10', name: '상비약',          category: 'med',   checked: false },
  ];

  /* ════════════════════════════════════
     내부 유틸
  ════════════════════════════════════ */
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ════════════════════════════════════
     로드 / 저장
  ════════════════════════════════════ */
  function load() {
    try {
      const raw = localStorage.getItem(ROOT_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch { return null; }
  }

  /* 저장 시 호출될 클라우드 동기화 콜백 (firebase-sync.js가 등록) */
  let cloudPushHook = null;
  /* 클라우드에서 받은 데이터를 반영하는 중일 때 true (무한 루프 방지) */
  let applyingRemote = false;

  function save(state) {
    localStorage.setItem(ROOT_KEY, JSON.stringify(state));
    // 로컬 저장 후, 클라우드 연결돼 있으면 원격에도 push
    // (단, 원격에서 받은 데이터를 반영 중일 때는 다시 push하지 않음)
    if (cloudPushHook && !applyingRemote) {
      cloudPushHook(state);
    }
  }

  /* ════════════════════════════════════
     초기화
     - 저장된 데이터가 없으면 기본값 세팅
  ════════════════════════════════════ */
  function init() {
    let state = load();
    if (!state) {
      state = {
        ...DEFAULT_STATE,
        budget: DEFAULT_BUDGET_CATS.map(b => ({ ...b })),
        houseItems: DEFAULT_HOUSE_ITEMS.map(h => ({ ...h })),
        travelItems: DEFAULT_TRAVEL_ITEMS.map(t => ({ ...t })),
      };
      save(state);
    }
    return state;
  }

  /* ════════════════════════════════════
     타임라인: 날짜 기반 할 일 자동 생성
  ════════════════════════════════════ */
  function generateTasksFromDate(weddingDateStr, existingTasks) {
    if (!weddingDateStr) return existingTasks;
    const wedding = new Date(weddingDateStr);
    const existingTitles = new Set(existingTasks.map(t => t.title));

    const newTasks = TIMELINE_TEMPLATES
      .filter(tpl => !existingTitles.has(tpl.title))
      .map(tpl => {
        const dueDate = new Date(wedding);
        dueDate.setDate(dueDate.getDate() - tpl.daysBeforeKey);
        return {
          id: uid(),
          title: tpl.title,
          category: tpl.category,
          daysBeforeKey: tpl.daysBeforeKey,
          owner: tpl.owner,
          due: dueDate.toISOString().slice(0, 10),
          done: false,
          note: '',
          createdAt: new Date().toISOString(),
        };
      });

    return [...existingTasks, ...newTasks]
      .sort((a, b) => (b.daysBeforeKey || 0) - (a.daysBeforeKey || 0));
  }

  /* ════════════════════════════════════
     공개 API
  ════════════════════════════════════ */
  return {
    uid,

    /* settings */
    getSettings()           { return init().settings; },
    saveSettings(patch) {
      const s = init();
      s.settings = { ...s.settings, ...patch };
      save(s); return s.settings;
    },

    /* tasks */
    getTasks()              { return init().tasks; },
    saveTasks(tasks)        { const s = init(); s.tasks = tasks; save(s); },
    generateTasksFromDate,

    /* budget */
    getBudget()             { return init().budget; },
    saveBudget(budget)      { const s = init(); s.budget = budget; save(s); },

    /* vendors */
    getVendors()            { return init().vendors; },
    saveVendors(vendors)    { const s = init(); s.vendors = vendors; save(s); },

    /* guests */
    getGuests()             { return init().guests; },
    saveGuests(guests)      { const s = init(); s.guests = guests; save(s); },

    /* house items */
    getHouseItems()         { return init().houseItems; },
    saveHouseItems(items)   { const s = init(); s.houseItems = items; save(s); },

    /* travels */
    getTravels()            { return init().travels; },
    saveTravels(travels)    { const s = init(); s.travels = travels; save(s); },

    /* travel items */
    getTravelItems()        { return init().travelItems; },
    saveTravelItems(items)  { const s = init(); s.travelItems = items; save(s); },

    /* ── 클라우드 동기화 연결점 (firebase-sync.js에서 사용) ── */

    /* 저장될 때마다 호출될 콜백 등록 (원격 push용) */
    onLocalSave(hook) { cloudPushHook = hook; },

    /* 원격(클라우드)에서 받은 전체 state를 로컬에 반영.
       이때는 다시 원격으로 push하지 않도록 플래그로 막음. */
    applyRemoteState(remoteState) {
      if (!remoteState || !remoteState.version) return;
      applyingRemote = true;
      try { save(remoteState); }
      finally { applyingRemote = false; }
    },

    /* 현재 전체 state 반환 (원격 최초 업로드용) */
    getFullState() { return init(); },

    /* 전체 내보내기 / 가져오기 (JSON 파일 공유용) */
    exportAll() {
      return JSON.stringify(init(), null, 2);
    },
    importAll(jsonStr) {
      try {
        const data = JSON.parse(jsonStr);
        if (!data.version) throw new Error('invalid');
        save(data);
        return true;
      } catch { return false; }
    },
  };
})();
