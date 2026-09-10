/* ═══════════════════════════════════════════════
   firebase-sync.js — 실시간 공유 (Firebase Firestore)

   ▸ 커플 코드 방식:
     신부·신랑이 같은 "커플 코드"를 입력하면
     Firestore의 같은 문서를 함께 보고 수정합니다.
     한쪽이 저장하면 → 상대 화면에 실시간으로 반영됩니다.

   ▸ 로그인 없이 커플 코드만으로 동작 (나중에 계정 로그인 추가 가능)
═══════════════════════════════════════════════ */

/* ───────────────────────────────────────────────
   ⭐ [설정 1/1] 여기에 Firebase 연결 키를 붙여넣으세요 ⭐

   Firebase 콘솔 → 프로젝트 설정 → "내 앱"에서 복사한
   firebaseConfig 객체를 아래에 그대로 붙여넣으면 됩니다.
   (README-공유설정.md 파일에 단계별 안내가 있어요)
─────────────────────────────────────────────── */
const firebaseConfig = {
  apiKey: "AIzaSyDArzs969xZcBDXnUfw0zhE846hP9mp47c",
  authDomain: "jijieyo.firebaseapp.com",
  projectId: "jijieyo",
  storageBucket: "jijieyo.firebasestorage.app",
  messagingSenderId: "499602457201",
  appId: "1:499602457201:web:f69ab29e9993f90dc4d1d0",
};
/* ─────────────────────────────────────────────── */


/* Firebase가 설정됐는지 확인 (키를 아직 안 넣었으면 false) */
const isConfigured = !firebaseConfig.apiKey.includes("여기에");

const CoupleSync = (() => {
  let db = null;
  let firestore = null;      // firestore 함수 모음
  let unsubscribe = null;    // onSnapshot 해제 함수
  let currentCode = null;
  let statusListeners = [];  // 상태 변경 콜백

  const CODE_KEY = 'wedding_couple_code';

  /* 상태를 UI에 알림 */
  function setStatus(state, detail) {
    statusListeners.forEach(fn => fn(state, detail));
  }

  /* Firebase SDK를 CDN에서 동적 로드 */
  async function loadFirebase() {
    if (firestore) return;
    const appMod = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js');
    const fsMod  = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js');
    const app = appMod.initializeApp(firebaseConfig);
    db = fsMod.getFirestore(app);
    firestore = {
      doc: fsMod.doc,
      setDoc: fsMod.setDoc,
      getDoc: fsMod.getDoc,
      onSnapshot: fsMod.onSnapshot,
    };
  }

  return {
    /* Firebase 설정 여부 */
    isReady() { return isConfigured; },

    /* 상태 변경 구독 (UI가 표시용으로 사용) */
    onStatus(fn) { statusListeners.push(fn); },

    /* 저장된 커플 코드 (자동 재연결용) */
    getSavedCode() { return localStorage.getItem(CODE_KEY) || ''; },

    /* ── 커플 코드로 연결 ── */
    async connect(code) {
      if (!isConfigured) { setStatus('error', 'Firebase 설정이 필요합니다'); return false; }
      code = String(code || '').trim();
      if (!code) { setStatus('error', '커플 코드를 입력하세요'); return false; }

      setStatus('connecting');
      try {
        await loadFirebase();

        // 기존 리스너 해제
        if (unsubscribe) { unsubscribe(); unsubscribe = null; }

        currentCode = code;
        localStorage.setItem(CODE_KEY, code);
        const ref = firestore.doc(db, 'couples', code);

        // 원격 문서 최초 확인
        const snap = await firestore.getDoc(ref);
        if (snap.exists() && snap.data().state) {
          // 원격에 데이터 있음 → 로컬에 반영
          WeddingDB.applyRemoteState(snap.data().state);
        } else {
          // 원격이 비어있음 → 현재 로컬 데이터를 업로드
          await firestore.setDoc(ref, {
            state: WeddingDB.getFullState(),
            updatedAt: Date.now(),
          });
        }

        // 실시간 구독 시작
        unsubscribe = firestore.onSnapshot(ref, (docSnap) => {
          if (!docSnap.exists()) return;
          const data = docSnap.data();
          if (data && data.state) {
            WeddingDB.applyRemoteState(data.state);
            // 화면 갱신 (app.js가 제공)
            if (window.refreshAllTabs) window.refreshAllTabs();
            setStatus('synced', code);
          }
        }, (err) => {
          console.error('[CoupleSync] onSnapshot 오류:', err);
          setStatus('error', err.message);
        });

        // 로컬 저장 시 원격에도 push 하도록 훅 등록
        WeddingDB.onLocalSave((state) => {
          if (!currentCode || !firestore) return;
          const r = firestore.doc(db, 'couples', currentCode);
          firestore.setDoc(r, { state, updatedAt: Date.now() })
            .catch(e => console.error('[CoupleSync] push 오류:', e));
        });

        setStatus('synced', code);
        return true;
      } catch (e) {
        console.error('[CoupleSync] 연결 오류:', e);
        setStatus('error', e.message);
        return false;
      }
    },

    /* ── 연결 해제 ── */
    disconnect() {
      if (unsubscribe) { unsubscribe(); unsubscribe = null; }
      WeddingDB.onLocalSave(null);
      currentCode = null;
      localStorage.removeItem(CODE_KEY);
      setStatus('offline');
    },

    isConnected() { return !!currentCode; },
    getCurrentCode() { return currentCode; },
  };
})();

/* 전역 노출 */
window.CoupleSync = CoupleSync;
