/* ═══════════════════════════════════════════════
   app.js — 웨딩 플래너 앱 로직
═══════════════════════════════════════════════ */

/* ─── 공통 유틸 ─── */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function fmtWon(n) {
  n = Number(n) || 0;
  if (n === 0) return '0원';
  if (n >= 100000000) return (n / 100000000).toFixed(n % 100000000 === 0 ? 0 : 1) + '억원';
  if (n >= 10000)     return (n / 10000).toLocaleString() + '만원';
  return n.toLocaleString() + '원';
}
function fmtWonFull(n) { return (Number(n) || 0).toLocaleString() + '원'; }

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
}

function daysUntil(iso) {
  if (!iso) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const target = new Date(iso); target.setHours(0,0,0,0);
  return Math.round((target - today) / 86400000);
}

function esc(t) {
  return String(t ?? '').replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
}

/* ─── Toast ─── */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ─── Modal ─── */
function openModal(id) { $('#' + id).classList.add('open'); }
function closeModal(id) { $('#' + id).classList.remove('open'); }

/* 라벨 매핑 */
const OWNER_LABEL   = { bride: '신부', groom: '신랑', together: '함께' };
const VENDOR_LABEL  = { venue:'예식장', studio:'스튜디오', dress:'드레스', makeup:'메이크업', photo:'사진·영상', mc:'사회·축가', other:'기타' };
const GROUP_LABEL   = { family:'가족', friend:'친구', work:'직장', other:'기타' };
const SIDE_LABEL    = { bride:'신부 측', groom:'신랑 측' };
const HOUSE_CAT_LABEL = { appliance:'가전', furniture:'가구', daily:'생활용품', other:'기타' };
const TRAVEL_CAT_LABEL = { doc:'서류', cloth:'의류', beauty:'뷰티', elec:'전자기기', med:'의약품', other:'기타' };

/* ═══════════════════════════════════════════════
   HEADER / D-DAY
═══════════════════════════════════════════════ */
function renderHeader() {
  const s = WeddingDB.getSettings();
  const disp = $('#weddingDateDisplay');
  const ddayBox = $('#ddayBox');

  if (s.weddingDate) {
    const d = daysUntil(s.weddingDate);
    const parts = [fmtDate(s.weddingDate)];
    if (s.venueName) parts.push(s.venueName);
    disp.textContent = parts.join(' · ');

    ddayBox.classList.remove('hidden');
    if (d > 0)       { $('#ddayLabel').textContent = 'D-'; $('#ddayNum').textContent = d; }
    else if (d === 0){ $('#ddayLabel').textContent = 'THE DAY'; $('#ddayNum').textContent = '🎉'; }
    else             { $('#ddayLabel').textContent = 'D+'; $('#ddayNum').textContent = Math.abs(d); }
  } else {
    disp.textContent = '결혼식 날짜를 설정하세요';
    ddayBox.classList.add('hidden');
  }
}

/* ═══════════════════════════════════════════════
   TAB: TIMELINE
═══════════════════════════════════════════════ */
function getTimelineGroup(days) {
  if (days === null) return '기타';
  if (days <= 0)  return '결혼식 당일';
  if (days <= 7)  return '1주일 전';
  if (days <= 30) return '1개월 전';
  if (days <= 60) return '2개월 전';
  if (days <= 90) return '3개월 전';
  if (days <= 120) return '4개월 전';
  if (days <= 180) return '6개월 전';
  if (days <= 240) return '8개월 전';
  if (days <= 300) return '10개월 전';
  return '12개월 전';
}

function renderTimeline() {
  const wrap = $('#timelineContent');
  const filter = $('#timelineFilter').value;
  let tasks = WeddingDB.getTasks();
  const settings = WeddingDB.getSettings();

  if (!settings.weddingDate && tasks.length === 0) {
    wrap.innerHTML = `<div class="empty-state">
      <div class="es-icon">📅</div>
      <h3>먼저 결혼식 날짜를 설정하세요</h3>
      <p>날짜를 설정하면 12개월 전부터 당일까지 할 일이 자동으로 생성됩니다.</p>
    </div>`;
    return;
  }

  // 필터
  let filtered = tasks.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'undone') return !t.done;
    return t.owner === filter;
  });

  if (filtered.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="es-icon">✅</div><h3>표시할 할 일이 없습니다</h3><p>필터를 변경하거나 할 일을 추가해 보세요.</p></div>`;
    return;
  }

  // D-day 기준 그룹핑 (마감일 기준으로 남은일 계산)
  const groups = {};
  filtered.forEach(t => {
    const days = t.daysBeforeKey != null ? t.daysBeforeKey : daysUntil(t.due);
    const g = getTimelineGroup(days);
    (groups[g] = groups[g] || []).push(t);
  });

  const ORDER = ['12개월 전','10개월 전','8개월 전','6개월 전','4개월 전','3개월 전','2개월 전','1개월 전','1주일 전','결혼식 당일','기타'];

  wrap.innerHTML = ORDER.filter(g => groups[g]).map(g => `
    <div class="timeline-group">
      <div class="timeline-group-title">${g}</div>
      ${groups[g].map(taskCardHTML).join('')}
    </div>
  `).join('');
}

function taskCardHTML(t) {
  const dLeft = daysUntil(t.due);
  let dueClass = '', dueText = '';
  if (t.due) {
    dueText = `📆 ${fmtDate(t.due)}`;
    if (!t.done) {
      if (dLeft < 0) { dueClass = 'overdue'; dueText += ` (${Math.abs(dLeft)}일 지남)`; }
      else if (dLeft <= 7) { dueClass = 'soon'; dueText += ` (${dLeft}일 남음)`; }
    }
  }
  return `
    <div class="task-card ${t.done?'done':''} owner-${t.owner}" data-id="${t.id}">
      <div class="task-check" onclick="toggleTask('${t.id}')">${t.done?'✓':''}</div>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-meta">
          ${t.category ? `<span class="tag tag-cat">${esc(t.category)}</span>` : ''}
          <span class="tag tag-${t.owner}">${OWNER_LABEL[t.owner]||'함께'}</span>
          ${dueText ? `<span class="tag-due ${dueClass}">${dueText}</span>` : ''}
        </div>
        ${t.note ? `<div class="task-note">📝 ${esc(t.note)}</div>` : ''}
      </div>
      <div class="task-actions">
        <button class="btn-icon edit" onclick="editTask('${t.id}')">✏️</button>
        <button class="btn-icon del"  onclick="deleteTask('${t.id}')">🗑️</button>
      </div>
    </div>`;
}

window.toggleTask = function(id) {
  const tasks = WeddingDB.getTasks();
  const t = tasks.find(x => x.id === id);
  if (t) { t.done = !t.done; WeddingDB.saveTasks(tasks); renderTimeline(); }
};

window.editTask = function(id) {
  const t = WeddingDB.getTasks().find(x => x.id === id);
  if (!t) return;
  $('#taskModalTitle').textContent = '할 일 수정';
  $('#taskEditId').value  = id;
  $('#taskTitle').value   = t.title;
  $('#taskCategory').value= t.category || '';
  $('#taskOwner').value   = t.owner || 'together';
  $('#taskDue').value     = t.due || '';
  $('#taskDays').value    = t.daysBeforeKey != null ? t.daysBeforeKey : '';
  $('#taskNote').value    = t.note || '';
  openModal('taskModal');
};

window.deleteTask = function(id) {
  if (!confirm('이 할 일을 삭제할까요?')) return;
  WeddingDB.saveTasks(WeddingDB.getTasks().filter(x => x.id !== id));
  renderTimeline();
  toast('🗑️ 삭제되었습니다');
};

function saveTask() {
  const title = $('#taskTitle').value.trim();
  if (!title) { toast('⚠️ 할 일을 입력하세요'); return; }
  const id = $('#taskEditId').value;
  const tasks = WeddingDB.getTasks();
  const data = {
    title,
    category: $('#taskCategory').value.trim(),
    owner: $('#taskOwner').value,
    due: $('#taskDue').value,
    daysBeforeKey: $('#taskDays').value !== '' ? Number($('#taskDays').value) : null,
    note: $('#taskNote').value.trim(),
  };
  if (id) {
    const t = tasks.find(x => x.id === id);
    Object.assign(t, data);
    toast('✅ 수정되었습니다');
  } else {
    tasks.push({ id: WeddingDB.uid(), ...data, done: false, createdAt: new Date().toISOString() });
    toast('✅ 추가되었습니다');
  }
  WeddingDB.saveTasks(tasks);
  closeModal('taskModal');
  renderTimeline();
}

/* ═══════════════════════════════════════════════
   TAB: BUDGET
═══════════════════════════════════════════════ */
function renderBudget() {
  const budget = WeddingDB.getBudget();
  const settings = WeddingDB.getSettings();
  const total = settings.totalBudget || 0;

  const sumEst = budget.reduce((a,b)=>a+(+b.estimated||0),0);
  const sumCon = budget.reduce((a,b)=>a+(+b.contracted||0),0);
  const sumSpent = budget.reduce((a,b)=>a+(+b.spent||0),0);

  $('#budgetTotal').textContent    = fmtWonFull(total);
  $('#budgetSpent').textContent    = fmtWonFull(sumSpent);
  $('#budgetContract').textContent = fmtWonFull(sumCon);
  const remain = total - sumSpent;
  const remainEl = $('#budgetRemain');
  remainEl.textContent = fmtWonFull(remain);
  remainEl.className = 'bcard-value ' + (remain < 0 ? 'red' : 'green');

  const pct = total > 0 ? Math.min(100, Math.round(sumSpent/total*100)) : 0;
  $('#spentPct').textContent = pct + '%';
  $('#spentBar').style.width = pct + '%';

  renderPaymentAlerts(budget);

  // 테이블
  $('#budgetTableBody').innerHTML = budget.map(b => `
    <tr data-id="${b.id}">
      <td class="font-bold">${esc(b.category)}</td>
      <td><input class="table-input amt" type="number" value="${b.estimated||''}" placeholder="0" step="10000" onchange="updateBudget('${b.id}','estimated',this.value)"></td>
      <td><input class="table-input amt" type="number" value="${b.contracted||''}" placeholder="0" step="10000" onchange="updateBudget('${b.id}','contracted',this.value)"></td>
      <td><input class="table-input amt" type="number" value="${b.spent||''}" placeholder="0" step="10000" onchange="updateBudget('${b.id}','spent',this.value)"></td>
      <td><input class="table-input" type="date" value="${b.depositDate||''}" onchange="updateBudget('${b.id}','depositDate',this.value)"></td>
      <td><input class="table-input" type="date" value="${b.balanceDate||''}" onchange="updateBudget('${b.id}','balanceDate',this.value)"></td>
      <td><input class="table-input" type="text" value="${esc(b.memo)}" placeholder="메모" onchange="updateBudget('${b.id}','memo',this.value)"></td>
      <td><button class="btn-icon del" onclick="deleteBudgetCat('${b.id}')">🗑️</button></td>
    </tr>
  `).join('') + `
    <tr style="background:#fafafa;font-weight:700">
      <td>합계</td>
      <td class="text-right">${fmtWonFull(sumEst)}</td>
      <td class="text-right">${fmtWonFull(sumCon)}</td>
      <td class="text-right text-red">${fmtWonFull(sumSpent)}</td>
      <td colspan="4"></td>
    </tr>`;

  // 차트 (예상 대비 실지출)
  const maxVal = Math.max(...budget.map(b => Math.max(+b.estimated||0, +b.spent||0)), 1);
  $('#budgetChart').innerHTML = budget
    .filter(b => (+b.estimated||0) > 0 || (+b.spent||0) > 0)
    .map(b => {
      const est = +b.estimated||0, sp = +b.spent||0;
      const estW = est/maxVal*100, spW = sp/maxVal*100;
      const p = est > 0 ? Math.round(sp/est*100) : 0;
      return `<div class="chart-row">
        <div class="chart-label">${esc(b.category)}</div>
        <div class="chart-bar-wrap">
          <div class="chart-bar-est" style="width:${estW}%"></div>
          <div class="chart-bar-spent" style="width:${spW}%"></div>
        </div>
        <div class="chart-pct">${p}%</div>
      </div>`;
    }).join('') || `<p class="text-muted" style="font-size:.85rem">예상 금액 또는 지출을 입력하면 그래프가 표시됩니다.</p>`;
}

function renderPaymentAlerts(budget) {
  const alerts = [];
  budget.forEach(b => {
    [['depositDate','계약금'],['balanceDate','잔금']].forEach(([field, label]) => {
      if (!b[field]) return;
      const d = daysUntil(b[field]);
      if (d === null) return;
      if (d < 0)      return; // 지난 건 생략
      if (d <= 7)     alerts.push({ cls:'danger', text:`🔴 ${b.category} ${label} 납부 ${d===0?'오늘':'D-'+d} (${fmtDate(b[field])})` });
      else if (d<=30) alerts.push({ cls:'warn',   text:`🟠 ${b.category} ${label} 납부 D-${d} (${fmtDate(b[field])})` });
    });
  });
  const box = $('#paymentAlerts');
  box.innerHTML = alerts.length
    ? alerts.sort((a,b)=>a.text.localeCompare(b.text)).map(a=>`<div class="pay-alert ${a.cls}">${a.text}</div>`).join('')
    : '';
}

window.updateBudget = function(id, field, val) {
  const budget = WeddingDB.getBudget();
  const b = budget.find(x => x.id === id);
  if (!b) return;
  b[field] = (field.includes('Date') || field === 'memo') ? val : (Number(val)||0);
  WeddingDB.saveBudget(budget);
  renderBudget();
};

window.deleteBudgetCat = function(id) {
  if (!confirm('이 카테고리를 삭제할까요?')) return;
  WeddingDB.saveBudget(WeddingDB.getBudget().filter(x => x.id !== id));
  renderBudget();
  toast('🗑️ 삭제되었습니다');
};

/* ═══════════════════════════════════════════════
   TAB: VENDOR
═══════════════════════════════════════════════ */
let pendingVendorFile = null; // {name, dataUrl}

function renderVendors() {
  const vendors = WeddingDB.getVendors();
  const wrap = $('#vendorList');
  if (vendors.length === 0) {
    wrap.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="es-icon">🏢</div><h3>등록된 업체가 없습니다</h3>
      <p>예식장, 스튜디오, 드레스 등 계약 업체를 추가해 보세요.</p></div>`;
    return;
  }
  wrap.innerHTML = vendors.map(v => {
    const balD = daysUntil(v.balanceDate);
    let balNote = '';
    if (v.balanceDate && balD !== null && balD >= 0 && balD <= 30)
      balNote = ` <span class="text-red font-bold">(D-${balD})</span>`;
    return `<div class="vendor-card" data-id="${v.id}">
      <div class="vendor-card-header">
        <span class="vendor-type-badge">${VENDOR_LABEL[v.type]||'기타'}</span>
        <div class="task-actions">
          <button class="btn-icon edit" onclick="editVendor('${v.id}')">✏️</button>
          <button class="btn-icon del"  onclick="deleteVendor('${v.id}')">🗑️</button>
        </div>
      </div>
      <div class="vendor-name">${esc(v.name)}</div>
      ${v.contact ? `<div class="vendor-row">👤 <strong>${esc(v.contact)}</strong></div>` : ''}
      ${v.phone ? `<div class="vendor-row">📞 ${esc(v.phone)}</div>` : ''}
      ${v.contractDate ? `<div class="vendor-row">📝 계약일 ${fmtDate(v.contractDate)}</div>` : ''}
      ${v.contractAmt ? `<div class="vendor-row">💰 계약금액 <strong>${fmtWonFull(v.contractAmt)}</strong></div>` : ''}
      ${v.depositDate ? `<div class="vendor-row">🔵 계약금 ${fmtWonFull(v.depositAmt)} (${fmtDate(v.depositDate)})</div>` : ''}
      ${v.balanceDate ? `<div class="vendor-row">🔴 잔금 ${fmtWonFull(v.balanceAmt)} (${fmtDate(v.balanceDate)})${balNote}</div>` : ''}
      ${v.memo ? `<div class="vendor-memo">${esc(v.memo)}</div>` : ''}
      ${v.file ? `<a class="vendor-file-link" href="${v.file.dataUrl}" download="${esc(v.file.name)}">📎 ${esc(v.file.name)}</a>` : ''}
    </div>`;
  }).join('');
}

$('#vendorFile') && $('#vendorFile').addEventListener('change', function() {
  const f = this.files[0];
  if (!f) { pendingVendorFile = null; $('#vendorFileInfo').textContent=''; return; }
  if (f.size > 3*1024*1024) { toast('⚠️ 파일은 3MB 이하만 첨부 가능합니다'); this.value=''; return; }
  const reader = new FileReader();
  reader.onload = e => {
    pendingVendorFile = { name: f.name, dataUrl: e.target.result };
    $('#vendorFileInfo').textContent = `첨부됨: ${f.name}`;
  };
  reader.readAsDataURL(f);
});

window.editVendor = function(id) {
  const v = WeddingDB.getVendors().find(x => x.id === id);
  if (!v) return;
  $('#vendorModalTitle').textContent = '업체 수정';
  $('#vendorEditId').value = id;
  $('#vendorType').value = v.type;
  $('#vendorName').value = v.name;
  $('#vendorContact').value = v.contact||'';
  $('#vendorPhone').value = v.phone||'';
  $('#vendorContractDate').value = v.contractDate||'';
  $('#vendorContractAmt').value = v.contractAmt||'';
  $('#vendorDepositDate').value = v.depositDate||'';
  $('#vendorDepositAmt').value = v.depositAmt||'';
  $('#vendorBalanceDate').value = v.balanceDate||'';
  $('#vendorBalanceAmt').value = v.balanceAmt||'';
  $('#vendorMemo').value = v.memo||'';
  pendingVendorFile = v.file || null;
  $('#vendorFileInfo').textContent = v.file ? `첨부됨: ${v.file.name}` : '';
  $('#vendorFile').value = '';
  openModal('vendorModal');
};

window.deleteVendor = function(id) {
  if (!confirm('이 업체를 삭제할까요?')) return;
  WeddingDB.saveVendors(WeddingDB.getVendors().filter(x => x.id !== id));
  renderVendors();
  toast('🗑️ 삭제되었습니다');
};

function saveVendor() {
  const name = $('#vendorName').value.trim();
  if (!name) { toast('⚠️ 업체명을 입력하세요'); return; }
  const id = $('#vendorEditId').value;
  const vendors = WeddingDB.getVendors();
  const data = {
    type: $('#vendorType').value,
    name,
    contact: $('#vendorContact').value.trim(),
    phone: $('#vendorPhone').value.trim(),
    contractDate: $('#vendorContractDate').value,
    contractAmt: Number($('#vendorContractAmt').value)||0,
    depositDate: $('#vendorDepositDate').value,
    depositAmt: Number($('#vendorDepositAmt').value)||0,
    balanceDate: $('#vendorBalanceDate').value,
    balanceAmt: Number($('#vendorBalanceAmt').value)||0,
    memo: $('#vendorMemo').value.trim(),
    file: pendingVendorFile,
  };
  if (id) {
    Object.assign(vendors.find(x=>x.id===id), data);
    toast('✅ 수정되었습니다');
  } else {
    vendors.push({ id: WeddingDB.uid(), ...data, createdAt: new Date().toISOString() });
    toast('✅ 추가되었습니다');
  }
  WeddingDB.saveVendors(vendors);
  closeModal('vendorModal');
  renderVendors();
}

/* ═══════════════════════════════════════════════
   TAB: GUEST
═══════════════════════════════════════════════ */
function renderGuests() {
  const guests = WeddingDB.getGuests();
  const filter = $('#guestSideFilter').value;

  // 통계
  const total = guests.length;
  const attendYes = guests.filter(g=>g.attend==='yes').length;
  const expectedMeals = guests.filter(g=>g.attend!=='no').reduce((a,g)=>a+(+g.meals||0),0);
  const confirmedMeals = guests.filter(g=>g.attend==='yes').reduce((a,g)=>a+(+g.meals||0),0);
  const totalGift = guests.reduce((a,g)=>a+(+g.gift||0),0);
  const brideCnt = guests.filter(g=>g.side==='bride').length;
  const groomCnt = guests.filter(g=>g.side==='groom').length;

  $('#guestStats').innerHTML = `
    <div class="gstat-card"><div class="gstat-label">전체 하객</div><div class="gstat-val">${total}</div></div>
    <div class="gstat-card"><div class="gstat-label">신부 / 신랑</div><div class="gstat-val">${brideCnt} / ${groomCnt}</div></div>
    <div class="gstat-card"><div class="gstat-label">참석 확정</div><div class="gstat-val">${attendYes}</div></div>
    <div class="gstat-card"><div class="gstat-label">예상 식사</div><div class="gstat-val">${expectedMeals}</div></div>
    <div class="gstat-card"><div class="gstat-label">확정 식사</div><div class="gstat-val">${confirmedMeals}</div></div>
    <div class="gstat-card"><div class="gstat-label">총 축의금</div><div class="gstat-val" style="font-size:1rem">${fmtWon(totalGift)}</div></div>`;

  let filtered = guests.filter(g => filter==='all' || g.side===filter);

  const body = $('#guestTableBody');
  if (filtered.length === 0) {
    body.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--muted)">등록된 하객이 없습니다.</td></tr>`;
    return;
  }

  const attendBadge = { yes:'badge-yes', no:'badge-no', pending:'badge-pending' };
  const attendText  = { yes:'참석', no:'불참', pending:'미확인' };
  const invitedText = { yes:'초대', no:'미초대', pending:'미정' };

  body.innerHTML = filtered.map(g => `
    <tr data-id="${g.id}">
      <td class="font-bold">${esc(g.name)}</td>
      <td><span class="badge badge-${g.side}">${SIDE_LABEL[g.side]}</span></td>
      <td>${GROUP_LABEL[g.group]||'기타'}</td>
      <td>${invitedText[g.invited]||'-'}</td>
      <td><span class="badge ${attendBadge[g.attend]}">${attendText[g.attend]}</span></td>
      <td>${g.meals||0}</td>
      <td class="text-right">${g.gift?fmtWonFull(g.gift):'-'}</td>
      <td>${g.returnGift==='yes'?'✅':'-'}</td>
      <td class="text-muted" style="font-size:.8rem">${esc(g.memo)}</td>
      <td><div class="task-actions">
        <button class="btn-icon edit" onclick="editGuest('${g.id}')">✏️</button>
        <button class="btn-icon del"  onclick="deleteGuest('${g.id}')">🗑️</button>
      </div></td>
    </tr>`).join('');
}

window.editGuest = function(id) {
  const g = WeddingDB.getGuests().find(x=>x.id===id);
  if (!g) return;
  $('#guestModalTitle').textContent = '하객 수정';
  $('#guestEditId').value = id;
  $('#guestName').value = g.name;
  $('#guestSide').value = g.side;
  $('#guestGroup').value = g.group;
  $('#guestInvited').value = g.invited;
  $('#guestAttend').value = g.attend;
  $('#guestMeals').value = g.meals;
  $('#guestGift').value = g.gift||'';
  $('#guestReturn').value = g.returnGift;
  $('#guestMemo').value = g.memo||'';
  openModal('guestModal');
};

window.deleteGuest = function(id) {
  if (!confirm('이 하객을 삭제할까요?')) return;
  WeddingDB.saveGuests(WeddingDB.getGuests().filter(x=>x.id!==id));
  renderGuests();
  toast('🗑️ 삭제되었습니다');
};

function saveGuest() {
  const name = $('#guestName').value.trim();
  if (!name) { toast('⚠️ 이름을 입력하세요'); return; }
  const id = $('#guestEditId').value;
  const guests = WeddingDB.getGuests();
  const data = {
    name,
    side: $('#guestSide').value,
    group: $('#guestGroup').value,
    invited: $('#guestInvited').value,
    attend: $('#guestAttend').value,
    meals: Number($('#guestMeals').value)||0,
    gift: Number($('#guestGift').value)||0,
    returnGift: $('#guestReturn').value,
    memo: $('#guestMemo').value.trim(),
  };
  if (id) { Object.assign(guests.find(x=>x.id===id), data); toast('✅ 수정되었습니다'); }
  else { guests.push({ id: WeddingDB.uid(), ...data }); toast('✅ 추가되었습니다'); }
  WeddingDB.saveGuests(guests);
  closeModal('guestModal');
  renderGuests();
}

/* ═══════════════════════════════════════════════
   TAB: HOME / TRAVEL
═══════════════════════════════════════════════ */
function renderHouse() {
  const items = WeddingDB.getHouseItems();
  const wrap = $('#houseChecklist');
  if (items.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="es-icon">🏠</div><h3>항목이 없습니다</h3><p>가전·가구·생활용품을 추가해 보세요.</p></div>`;
    return;
  }
  const doneCount = items.filter(i=>i.checked).length;
  const totalAmt = items.reduce((a,i)=>a+(+i.amount||0),0);

  const cats = ['appliance','furniture','daily','other'];
  wrap.innerHTML = `<div class="vendor-row" style="margin-bottom:10px">
      완료 <strong>${doneCount}/${items.length}</strong> · 예상 총액 <strong>${fmtWon(totalAmt)}</strong>
    </div>` + cats.map(cat => {
    const list = items.filter(i=>i.category===cat);
    if (!list.length) return '';
    return `<div class="checklist-group">
      <div class="checklist-group-title">${HOUSE_CAT_LABEL[cat]}</div>
      ${list.map(i => `
        <div class="check-item ${i.checked?'checked':''}">
          <input type="checkbox" ${i.checked?'checked':''} onchange="toggleHouse('${i.id}')">
          <div class="check-label">${esc(i.name)}
            ${i.amount?`<span class="check-sub"> · ${fmtWon(i.amount)}</span>`:''}
            ${i.where?`<span class="check-sub"> · ${esc(i.where)}</span>`:''}
            ${i.note?`<span class="check-sub"> · ${esc(i.note)}</span>`:''}
          </div>
          <div class="check-actions">
            <button class="btn-icon edit" onclick="editHouse('${i.id}')">✏️</button>
            <button class="btn-icon del"  onclick="deleteHouse('${i.id}')">🗑️</button>
          </div>
        </div>`).join('')}
    </div>`;
  }).join('');
}

window.toggleHouse = function(id) {
  const items = WeddingDB.getHouseItems();
  const i = items.find(x=>x.id===id);
  if (i) { i.checked = !i.checked; WeddingDB.saveHouseItems(items); renderHouse(); }
};
window.editHouse = function(id) {
  const i = WeddingDB.getHouseItems().find(x=>x.id===id);
  if (!i) return;
  $('#houseModalTitle').textContent = '항목 수정';
  $('#houseEditId').value = id;
  $('#houseItemName').value = i.name;
  $('#houseItemCat').value = i.category;
  $('#houseItemAmt').value = i.amount||'';
  $('#houseItemWhere').value = i.where||'';
  $('#houseItemNote').value = i.note||'';
  openModal('houseModal');
};
window.deleteHouse = function(id) {
  if (!confirm('삭제할까요?')) return;
  WeddingDB.saveHouseItems(WeddingDB.getHouseItems().filter(x=>x.id!==id));
  renderHouse();
  toast('🗑️ 삭제되었습니다');
};
function saveHouseItem() {
  const name = $('#houseItemName').value.trim();
  if (!name) { toast('⚠️ 항목명을 입력하세요'); return; }
  const id = $('#houseEditId').value;
  const items = WeddingDB.getHouseItems();
  const data = {
    name, category: $('#houseItemCat').value,
    amount: Number($('#houseItemAmt').value)||0,
    where: $('#houseItemWhere').value.trim(),
    note: $('#houseItemNote').value.trim(),
  };
  if (id) { Object.assign(items.find(x=>x.id===id), data); toast('✅ 수정되었습니다'); }
  else { items.push({ id: WeddingDB.uid(), ...data, checked:false }); toast('✅ 추가되었습니다'); }
  WeddingDB.saveHouseItems(items);
  closeModal('houseModal');
  renderHouse();
}

/* 여행 일정 */
function renderTravel() {
  const travels = WeddingDB.getTravels();
  const wrap = $('#travelList');
  if (travels.length === 0) {
    wrap.innerHTML = `<p class="text-muted" style="font-size:.85rem;padding:12px 0">등록된 여행 일정이 없습니다.</p>`;
  } else {
    wrap.innerHTML = travels.map(t => {
      let period = '';
      if (t.start && t.end) {
        const nights = Math.max(0, Math.round((new Date(t.end)-new Date(t.start))/86400000));
        period = `${fmtDate(t.start)} ~ ${fmtDate(t.end)} (${nights}박 ${nights+1}일)`;
      }
      return `<div class="travel-card" data-id="${t.id}">
        <div class="travel-card-header">
          <div><div class="travel-dest">✈️ ${esc(t.dest)}</div>
          ${t.agency?`<div class="travel-agency">${esc(t.agency)}</div>`:''}</div>
          <div class="task-actions">
            <button class="btn-icon edit" onclick="editTravel('${t.id}')">✏️</button>
            <button class="btn-icon del"  onclick="deleteTravel('${t.id}')">🗑️</button>
          </div>
        </div>
        ${period?`<div class="travel-row">📅 ${period}</div>`:''}
        ${t.amount?`<div class="travel-row">💰 <strong>${fmtWonFull(t.amount)}</strong></div>`:''}
        ${t.booking?`<div class="travel-row">🎫 예약번호 ${esc(t.booking)}</div>`:''}
        ${t.note?`<div class="travel-row">📝 ${esc(t.note)}</div>`:''}
      </div>`;
    }).join('');
  }
  renderTravelItems();
}

window.editTravel = function(id) {
  const t = WeddingDB.getTravels().find(x=>x.id===id);
  if (!t) return;
  $('#travelModalTitle').textContent = '여행 일정 수정';
  $('#travelEditId').value = id;
  $('#travelDest').value = t.dest;
  $('#travelAgency').value = t.agency||'';
  $('#travelStart').value = t.start||'';
  $('#travelEnd').value = t.end||'';
  $('#travelAmt').value = t.amount||'';
  $('#travelBooking').value = t.booking||'';
  $('#travelNote').value = t.note||'';
  openModal('travelModal');
};
window.deleteTravel = function(id) {
  if (!confirm('삭제할까요?')) return;
  WeddingDB.saveTravels(WeddingDB.getTravels().filter(x=>x.id!==id));
  renderTravel();
  toast('🗑️ 삭제되었습니다');
};
function saveTravel() {
  const dest = $('#travelDest').value.trim();
  if (!dest) { toast('⚠️ 여행지를 입력하세요'); return; }
  const id = $('#travelEditId').value;
  const travels = WeddingDB.getTravels();
  const data = {
    dest, agency: $('#travelAgency').value.trim(),
    start: $('#travelStart').value, end: $('#travelEnd').value,
    amount: Number($('#travelAmt').value)||0,
    booking: $('#travelBooking').value.trim(),
    note: $('#travelNote').value.trim(),
  };
  if (id) { Object.assign(travels.find(x=>x.id===id), data); toast('✅ 수정되었습니다'); }
  else { travels.push({ id: WeddingDB.uid(), ...data }); toast('✅ 추가되었습니다'); }
  WeddingDB.saveTravels(travels);
  closeModal('travelModal');
  renderTravel();
}

/* 여행 준비물 */
function renderTravelItems() {
  const items = WeddingDB.getTravelItems();
  const wrap = $('#travelChecklist');
  if (items.length === 0) { wrap.innerHTML = `<p class="text-muted" style="font-size:.85rem">준비물이 없습니다.</p>`; return; }
  const doneCount = items.filter(i=>i.checked).length;
  const cats = ['doc','cloth','beauty','elec','med','other'];
  wrap.innerHTML = `<div class="vendor-row" style="margin-bottom:8px">완료 <strong>${doneCount}/${items.length}</strong></div>` +
    cats.map(cat => {
      const list = items.filter(i=>i.category===cat);
      if (!list.length) return '';
      return `<div class="checklist-group">
        <div class="checklist-group-title">${TRAVEL_CAT_LABEL[cat]}</div>
        ${list.map(i=>`
          <div class="check-item ${i.checked?'checked':''}">
            <input type="checkbox" ${i.checked?'checked':''} onchange="toggleTravelItem('${i.id}')">
            <div class="check-label">${esc(i.name)}</div>
            <div class="check-actions">
              <button class="btn-icon del" onclick="deleteTravelItem('${i.id}')">🗑️</button>
            </div>
          </div>`).join('')}
      </div>`;
    }).join('');
}
window.toggleTravelItem = function(id) {
  const items = WeddingDB.getTravelItems();
  const i = items.find(x=>x.id===id);
  if (i) { i.checked = !i.checked; WeddingDB.saveTravelItems(items); renderTravelItems(); }
};
window.deleteTravelItem = function(id) {
  WeddingDB.saveTravelItems(WeddingDB.getTravelItems().filter(x=>x.id!==id));
  renderTravelItems();
};
function saveTravelItem() {
  const name = $('#travelItemName').value.trim();
  if (!name) { toast('⚠️ 항목명을 입력하세요'); return; }
  const items = WeddingDB.getTravelItems();
  items.push({ id: WeddingDB.uid(), name, category: $('#travelItemCat').value, checked:false });
  WeddingDB.saveTravelItems(items);
  $('#travelItemName').value = '';
  closeModal('travelItemModal');
  renderTravelItems();
  toast('✅ 추가되었습니다');
}

/* ═══════════════════════════════════════════════
   날짜 / 총예산 설정
═══════════════════════════════════════════════ */
function saveDate() {
  const date = $('#weddingDateInput').value;
  if (!date) { toast('⚠️ 날짜를 선택하세요'); return; }
  WeddingDB.saveSettings({ weddingDate: date, venueName: $('#venueName').value.trim() });

  // 타임라인 자동 생성
  const tasks = WeddingDB.getTasks();
  const newTasks = WeddingDB.generateTasksFromDate(date, tasks);
  WeddingDB.saveTasks(newTasks);

  closeModal('dateModal');
  renderHeader();
  renderTimeline();
  toast('💍 날짜가 설정되고 할 일이 생성되었습니다!');
}

function saveTotalBudget() {
  const val = Number($('#totalBudgetInput').value)||0;
  WeddingDB.saveSettings({ totalBudget: val });
  closeModal('totalBudgetModal');
  renderBudget();
  toast('✅ 총 예산이 설정되었습니다');
}

/* ═══════════════════════════════════════════════
   탭 전환
═══════════════════════════════════════════════ */
function switchTab(tab) {
  $$('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.tab-content').forEach(s => s.classList.toggle('active', s.id === 'tab-' + tab));
  // 필요한 렌더 갱신
  if (tab === 'budget') renderBudget();
  if (tab === 'guest')  renderGuests();
  if (tab === 'vendor') renderVendors();
  if (tab === 'home')   { renderHouse(); renderTravel(); }
  if (tab === 'timeline') renderTimeline();
}

/* ═══════════════════════════════════════════════
   이벤트 바인딩 & 초기화
═══════════════════════════════════════════════ */
function bindEvents() {
  // 탭
  $$('.nav-tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  // 모달 닫기 (X, 취소, 배경)
  $$('[data-modal]').forEach(el => el.addEventListener('click', () => closeModal(el.dataset.modal)));
  $$('.modal-overlay').forEach(ov => ov.addEventListener('click', e => { if (e.target === ov) closeModal(ov.id); }));

  // 날짜 설정
  $('#settingBtn').addEventListener('click', () => {
    const s = WeddingDB.getSettings();
    $('#weddingDateInput').value = s.weddingDate || '';
    $('#venueName').value = s.venueName || '';
    openModal('dateModal');
  });
  $('#saveDateBtn').addEventListener('click', saveDate);

  // 총예산
  $('#setBudgetBtn').addEventListener('click', () => {
    $('#totalBudgetInput').value = WeddingDB.getSettings().totalBudget || '';
    openModal('totalBudgetModal');
  });
  $('#saveTotalBudgetBtn').addEventListener('click', saveTotalBudget);

  // 타임라인
  $('#addTaskBtn').addEventListener('click', () => {
    $('#taskModalTitle').textContent = '할 일 추가';
    ['taskEditId','taskTitle','taskCategory','taskDue','taskDays','taskNote'].forEach(id=>$('#'+id).value='');
    $('#taskOwner').value = 'together';
    openModal('taskModal');
  });
  $('#saveTaskBtn').addEventListener('click', saveTask);
  $('#timelineFilter').addEventListener('change', renderTimeline);

  // 업체
  $('#addVendorBtn').addEventListener('click', () => {
    $('#vendorModalTitle').textContent = '업체 추가';
    ['vendorEditId','vendorName','vendorContact','vendorPhone','vendorContractDate','vendorContractAmt','vendorDepositDate','vendorDepositAmt','vendorBalanceDate','vendorBalanceAmt','vendorMemo','vendorFile'].forEach(id=>$('#'+id).value='');
    $('#vendorType').value = 'venue';
    $('#vendorFileInfo').textContent = '';
    pendingVendorFile = null;
    openModal('vendorModal');
  });
  $('#saveVendorBtn').addEventListener('click', saveVendor);

  // 하객
  $('#addGuestBtn').addEventListener('click', () => {
    $('#guestModalTitle').textContent = '하객 추가';
    $('#guestEditId').value=''; $('#guestName').value=''; $('#guestMeals').value='1';
    $('#guestGift').value=''; $('#guestMemo').value='';
    $('#guestSide').value='bride'; $('#guestGroup').value='family';
    $('#guestInvited').value='yes'; $('#guestAttend').value='pending'; $('#guestReturn').value='no';
    openModal('guestModal');
  });
  $('#saveGuestBtn').addEventListener('click', saveGuest);
  $('#guestSideFilter').addEventListener('change', renderGuests);

  // 신혼집
  $('#addHouseItemBtn').addEventListener('click', () => {
    $('#houseModalTitle').textContent = '항목 추가';
    ['houseEditId','houseItemName','houseItemAmt','houseItemWhere','houseItemNote'].forEach(id=>$('#'+id).value='');
    $('#houseItemCat').value='appliance';
    openModal('houseModal');
  });
  $('#saveHouseItemBtn').addEventListener('click', saveHouseItem);

  // 여행
  $('#addTravelBtn').addEventListener('click', () => {
    $('#travelModalTitle').textContent = '여행 일정 추가';
    ['travelEditId','travelDest','travelAgency','travelStart','travelEnd','travelAmt','travelBooking','travelNote'].forEach(id=>$('#'+id).value='');
    openModal('travelModal');
  });
  $('#saveTravelBtn').addEventListener('click', saveTravel);
  $('#addTravelItemBtn').addEventListener('click', () => { $('#travelItemName').value=''; $('#travelItemCat').value='doc'; openModal('travelItemModal'); });
  $('#saveTravelItemBtn').addEventListener('click', saveTravelItem);
}

/* ═══════════════════════════════════════════════
   실시간 공유 (커플 코드)
═══════════════════════════════════════════════ */

/* 현재 보이는 탭을 다시 그리기 (원격 데이터 수신 시 호출됨) */
window.refreshAllTabs = function() {
  const active = $('.nav-tab.active');
  const tab = active ? active.dataset.tab : 'timeline';
  renderHeader();
  if (tab === 'timeline') renderTimeline();
  else if (tab === 'budget') renderBudget();
  else if (tab === 'vendor') renderVendors();
  else if (tab === 'guest')  renderGuests();
  else if (tab === 'home')   { renderHouse(); renderTravel(); }
};

/* 공유 상태를 UI에 표시 */
function updateShareUI(state, detail) {
  const statusEl = $('#shareStatus');
  const btn = $('#shareBtn');
  const label = $('#shareBtnLabel');
  const connectBtn = $('#connectBtn');
  const disconnectBtn = $('#disconnectBtn');

  statusEl.classList.remove('hidden');
  statusEl.className = 'share-status ' + state;

  const msg = {
    connecting: '연결 중...',
    synced: `실시간 공유 중 (코드: ${detail || ''})`,
    error: `오류: ${detail || '연결 실패'}`,
    offline: '공유 꺼짐 (이 기기에만 저장)',
  }[state] || '';

  statusEl.innerHTML = `<span class="share-dot ${state}"></span> ${esc(msg)}`;

  if (state === 'synced') {
    btn.classList.add('connected');
    label.textContent = '공유중';
    connectBtn.classList.add('hidden');
    disconnectBtn.classList.remove('hidden');
  } else if (state === 'offline' || state === 'error') {
    btn.classList.remove('connected');
    label.textContent = '공유';
    connectBtn.classList.remove('hidden');
    disconnectBtn.classList.add('hidden');
  }
}

function bindShareEvents() {
  const shareBtn = $('#shareBtn');
  if (!shareBtn) return;

  shareBtn.addEventListener('click', () => {
    const ready = window.CoupleSync && CoupleSync.isReady();
    $('#shareNotReady').classList.toggle('hidden', ready);
    $('#shareForm').classList.toggle('hidden', !ready);
    if (ready) {
      $('#coupleCodeInput').value = CoupleSync.getCurrentCode() || CoupleSync.getSavedCode() || '';
    }
    openModal('shareModal');
  });

  $('#connectBtn').addEventListener('click', async () => {
    const code = $('#coupleCodeInput').value.trim();
    if (!code) { toast('⚠️ 커플 코드를 입력하세요'); return; }
    updateShareUI('connecting');
    const ok = await CoupleSync.connect(code);
    if (ok) {
      toast('🔗 실시간 공유가 시작되었습니다!');
      refreshAllTabs();
    }
  });

  $('#disconnectBtn').addEventListener('click', () => {
    if (!confirm('실시간 공유를 끌까요? (데이터는 이 기기에 그대로 남아요)')) return;
    CoupleSync.disconnect();
    toast('공유를 껐습니다');
  });

  // 상태 변경 구독
  if (window.CoupleSync) {
    CoupleSync.onStatus(updateShareUI);
  }
}

/* 저장된 코드가 있으면 자동 재연결 */
function autoReconnectShare() {
  if (window.CoupleSync && CoupleSync.isReady()) {
    const saved = CoupleSync.getSavedCode();
    if (saved) {
      updateShareUI('connecting');
      CoupleSync.connect(saved).then(ok => {
        if (ok) refreshAllTabs();
      });
    }
  }
}

/* ─── 시작 ─── */
document.addEventListener('DOMContentLoaded', () => {
  WeddingDB; // init lazily on first access
  bindEvents();
  bindShareEvents();
  renderHeader();
  renderTimeline();
  // firebase-sync.js(모듈)가 조금 늦게 로드될 수 있어 약간 지연 후 재연결 시도
  setTimeout(autoReconnectShare, 800);
});
