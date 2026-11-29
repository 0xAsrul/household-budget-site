'use strict';

/* HomeLedger — a household budget planner that lives entirely in the browser. */

const EXPENSE_CATEGORIES = [
  'Groceries', 'Housing', 'Utilities', 'Transport', 'Dining out',
  'Health', 'Education', 'Kids', 'Entertainment', 'Shopping',
  'Subscriptions', 'Home care', 'Other expense'
];
const INCOME_CATEGORIES = ['Salary', 'Business', 'Interest', 'Other income'];
const CATEGORY_COLORS = [
  '#4f46e5', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2',
  '#db2777', '#65a30d', '#ea580c', '#2563eb', '#9333ea', '#0d9488', '#64748b'
];
const STORE_KEY = 'homeledger.v1';

const state = {
  month: startOfMonth(new Date()),
  currency: 'USD',
  data: null
};

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function monthKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function localISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/* ---------- seed data: a realistic first-run household ---------- */

function seedData() {
  const now = new Date();
  const tx = [];
  const add = (monthsAgo, day, type, category, amount, note) => {
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
    tx.push({ id: uid() + tx.length, type, category, amount, note, date: localISO(d) });
  };
  for (let m = 5; m >= 0; m--) {
    add(m, 1, 'income', 'Salary', 4200, 'Monthly salary');
    add(m, 15, 'income', 'Business', 350, 'Weekend catering orders');
    add(m, 2, 'expense', 'Housing', 1350, 'Rent');
    add(m, 5, 'expense', 'Groceries', 412 + m * 9, 'Weekly groceries');
    add(m, 9, 'expense', 'Utilities', 118 + m * 3, 'Electricity and water');
    add(m, 11, 'expense', 'Transport', 96, 'Fuel and parking');
    add(m, 13, 'expense', 'Dining out', 74, 'Family dinner');
    add(m, 18, 'expense', 'Kids', 150, 'School supplies');
    add(m, 20, 'expense', 'Subscriptions', 29, 'Streaming and apps');
    add(m, 22, 'expense', 'Health', 63, 'Pharmacy');
  }
  add(0, 3, 'expense', 'Groceries', 88.4, 'Market run — vegetables and fruit');
  add(0, 6, 'expense', 'Entertainment', 42, 'Cinema with the kids');
  return {
    transactions: tx,
    budgets: { Groceries: 600, Housing: 1400, Utilities: 200, Transport: 180, 'Dining out': 150, Subscriptions: 40 },
    goals: [
      { id: uid() + 'g1', name: 'Emergency fund', target: 5000, saved: 1850 },
      { id: uid() + 'g2', name: 'Family holiday', target: 2200, saved: 640 }
    ],
    bills: [
      { id: uid() + 'b1', name: 'Rent', amount: 1350, day: 2 },
      { id: uid() + 'b2', name: 'Electricity', amount: 120, day: 10 },
      { id: uid() + 'b3', name: 'Internet', amount: 45, day: 15 },
      { id: uid() + 'b4', name: 'Kids school fees', amount: 210, day: 5 }
    ],
    currency: 'USD'
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* corrupted storage falls through to a fresh seed */ }
  const fresh = seedData();
  localStorage.setItem(STORE_KEY, JSON.stringify(fresh));
  return fresh;
}

function saveData() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state.data));
}

/* ---------- formatting ---------- */

function fmt(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: state.currency, maximumFractionDigits: state.currency === 'IDR' ? 0 : 2
  }).format(amount);
}

function fmtDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ---------- derived numbers ---------- */

function txInMonth(list, ref) {
  const key = monthKey(ref);
  return list.filter(t => t.date.slice(0, 7) === key);
}

function sum(list, type) {
  return list.filter(t => t.type === type).reduce((a, t) => a + Number(t.amount), 0);
}

function spentByCategory(list) {
  const map = {};
  list.filter(t => t.type === 'expense').forEach(t => {
    map[t.category] = (map[t.category] || 0) + Number(t.amount);
  });
  return map;
}

/* ---------- summary cards ---------- */

function renderSummary() {
  const monthTx = txInMonth(state.data.transactions, state.month);
  const income = sum(monthTx, 'income');
  const expense = sum(monthTx, 'expense');
  document.getElementById('sumIncome').textContent = fmt(income);
  document.getElementById('sumExpense').textContent = fmt(expense);
  document.getElementById('sumBalance').textContent = fmt(income - expense);
  document.getElementById('sumRate').textContent = income > 0 ? Math.round((income - expense) / income * 100) + '%' : '—';
  document.getElementById('sumIncomeHint').textContent = monthTx.filter(t => t.type === 'income').length + ' income entries';
  document.getElementById('sumExpenseHint').textContent = monthTx.filter(t => t.type === 'expense').length + ' expense entries';
  document.getElementById('monthLabel').textContent =
    state.month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/* ---------- charts (hand-drawn canvas, no libraries) ---------- */

function setupCanvas(canvas, cssHeight) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 600;
  canvas.width = width * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.height = cssHeight + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, width, height: cssHeight };
}

function renderDonut() {
  const canvas = document.getElementById('donutChart');
  const { ctx, width, height } = setupCanvas(canvas, 260);
  const byCat = spentByCategory(txInMonth(state.data.transactions, state.month));
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  const legend = document.getElementById('donutLegend');
  legend.innerHTML = '';
  ctx.clearRect(0, 0, width, height);
  if (!total) {
    ctx.fillStyle = '#68738a';
    ctx.font = '14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('No expenses this month', width / 2, height / 2);
    return;
  }
  const cx = width / 2, cy = height / 2, r = Math.min(width, height) / 2 - 8, inner = r * 0.58;
  let angle = -Math.PI / 2;
  entries.forEach(([cat, amt], i) => {
    const sweep = amt / total * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + sweep);
    ctx.closePath();
    ctx.fillStyle = CATEGORY_COLORS[EXPENSE_CATEGORIES.indexOf(cat) % CATEGORY_COLORS.length] || '#94a3b8';
    ctx.fill();
    angle += sweep;
    const li = document.createElement('li');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = ctx.fillStyle;
    const name = document.createElement('span');
    name.textContent = cat;
    const val = document.createElement('span');
    val.className = 'legend-amt';
    val.textContent = fmt(amt) + ' · ' + Math.round(amt / total * 100) + '%';
    li.append(sw, name, val);
    legend.appendChild(li);
  });
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = '#1d2433';
  ctx.font = '700 15px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(total), cx, cy + 5);
}

function renderBars() {
  const canvas = document.getElementById('barChart');
  const { ctx, width, height } = setupCanvas(canvas, 260);
  ctx.clearRect(0, 0, width, height);
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(state.month.getFullYear(), state.month.getMonth() - i, 1);
    const list = txInMonth(state.data.transactions, d);
    months.push({ label: d.toLocaleDateString('en-GB', { month: 'short' }), income: sum(list, 'income'), expense: sum(list, 'expense') });
  }
  const max = Math.max(1, ...months.map(m => Math.max(m.income, m.expense)));
  const base = height - 28, top = 12;
  const groupW = width / months.length;
  const barW = Math.min(30, groupW / 3);
  ctx.strokeStyle = '#e3e8f2';
  ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(width, base); ctx.stroke();
  months.forEach((m, i) => {
    const gx = i * groupW + groupW / 2;
    const ih = (m.income / max) * (base - top);
    const eh = (m.expense / max) * (base - top);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(gx - barW - 3, base - ih, barW, ih);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(gx + 3, base - eh, barW, eh);
    ctx.fillStyle = '#68738a';
    ctx.font = '12px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, gx, base + 18);
  });
  ctx.fillStyle = '#15803d'; ctx.fillRect(8, 2, 10, 10);
  ctx.fillStyle = '#68738a'; ctx.font = '12px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('Income', 22, 11);
  ctx.fillStyle = '#b91c1c'; ctx.fillRect(78, 2, 10, 10);
  ctx.fillStyle = '#68738a';
  ctx.fillText('Expenses', 92, 11);
}

/* ---------- category budgets ---------- */

function renderBudgets() {
  const wrap = document.getElementById('budgetList');
  wrap.innerHTML = '';
  const spent = spentByCategory(txInMonth(state.data.transactions, state.month));
  EXPENSE_CATEGORIES.forEach(cat => {
    const limit = Number(state.data.budgets[cat] || 0);
    const used = spent[cat] || 0;
    const row = document.createElement('div');
    row.className = 'budget-row';
    const name = document.createElement('div');
    name.className = 'b-name';
    name.textContent = cat;
    const mid = document.createElement('div');
    if (limit > 0) {
      const pct = Math.min(100, used / limit * 100);
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('div');
      fill.style.width = pct + '%';
      fill.className = used > limit ? 'over' : (pct >= 80 ? 'warn' : '');
      bar.appendChild(fill);
      const nums = document.createElement('div');
      nums.className = 'b-nums';
      nums.textContent = fmt(used) + ' of ' + fmt(limit);
      if (used > limit) {
        const over = document.createElement('span');
        over.className = 'over-text';
        over.textContent = ' — over by ' + fmt(used - limit);
        nums.appendChild(over);
      }
      mid.append(bar, nums);
    } else {
      mid.innerHTML = '<div class="b-nums">No limit set — spent ' + fmt(used) + ' this month</div>';
    }
    const edit = document.createElement('div');
    edit.className = 'budget-edit';
    const input = document.createElement('input');
    input.type = 'number'; input.min = '0'; input.step = '0.01';
    input.placeholder = 'Monthly limit';
    input.value = limit || '';
    input.setAttribute('aria-label', 'Monthly limit for ' + cat);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ghost-btn'; btn.textContent = 'Set';
    btn.addEventListener('click', () => {
      const v = parseFloat(input.value);
      if (isNaN(v) || v < 0) return;
      if (v === 0) delete state.data.budgets[cat]; else state.data.budgets[cat] = v;
      saveData(); renderAll();
    });
    edit.append(input, btn);
    row.append(name, mid, edit);
    wrap.appendChild(row);
  });
}

/* ---------- savings goals ---------- */

function renderGoals() {
  const wrap = document.getElementById('goalList');
  wrap.innerHTML = '';
  state.data.goals.forEach(goal => {
    const box = document.createElement('div');
    box.className = 'goal';
    const h = document.createElement('h3');
    h.textContent = goal.name;
    const nums = document.createElement('p');
    nums.className = 'g-nums';
    nums.textContent = fmt(goal.saved) + ' saved of ' + fmt(goal.target) + ' (' + Math.min(100, Math.round(goal.saved / goal.target * 100)) + '%)';
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('div');
    fill.style.width = Math.min(100, goal.saved / goal.target * 100) + '%';
    bar.appendChild(fill);
    const actions = document.createElement('div');
    actions.className = 'g-actions';
    const input = document.createElement('input');
    input.type = 'number'; input.min = '0.01'; input.step = '0.01'; input.placeholder = 'Add amount';
    input.setAttribute('aria-label', 'Add savings to ' + goal.name);
    const addBtn = document.createElement('button');
    addBtn.type = 'button'; addBtn.className = 'ghost-btn'; addBtn.textContent = 'Add';
    addBtn.addEventListener('click', () => {
      const v = parseFloat(input.value);
      if (isNaN(v) || v <= 0) return;
      goal.saved = Math.round((goal.saved + v) * 100) / 100;
      saveData(); renderAll();
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.className = 'ghost-btn danger'; delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', () => {
      state.data.goals = state.data.goals.filter(g => g.id !== goal.id);
      saveData(); renderAll();
    });
    actions.append(input, addBtn, delBtn);
    box.append(h, nums, bar, actions);
    wrap.appendChild(box);
  });
}

/* ---------- bills ---------- */

function renderBills() {
  const wrap = document.getElementById('billList');
  wrap.innerHTML = '';
  const today = new Date();
  let monthlyTotal = 0;
  const sorted = [...state.data.bills].sort((a, b) => a.day - b.day);
  sorted.forEach(bill => {
    monthlyTotal += Number(bill.amount);
    const due = new Date(today.getFullYear(), today.getMonth(), Math.min(bill.day, 28));
    const days = Math.round((due - startOfDay(today)) / 86400000);
    const row = document.createElement('div');
    row.className = 'bill-row';
    const name = document.createElement('span');
    name.className = 'bill-name';
    name.textContent = bill.name;
    const meta = document.createElement('span');
    meta.className = 'bill-meta';
    meta.textContent = fmt(bill.amount) + ' · due on day ' + bill.day;
    const chip = document.createElement('span');
    chip.className = 'due-chip' + (days < 0 ? ' late' : (days <= 5 ? ' soon' : ''));
    chip.textContent = days < 0 ? 'Due date passed this month' : (days === 0 ? 'Due today' : 'Due in ' + days + ' days');
    const del = document.createElement('button');
    del.type = 'button'; del.textContent = '✕'; del.title = 'Remove bill';
    del.setAttribute('aria-label', 'Remove bill ' + bill.name);
    del.addEventListener('click', () => {
      state.data.bills = state.data.bills.filter(b => b.id !== bill.id);
      saveData(); renderAll();
    });
    row.append(name, meta, chip, del);
    wrap.appendChild(row);
  });
  document.getElementById('billTotal').textContent =
    'Fixed bills total ' + fmt(monthlyTotal) + ' per month — that is the floor your income must cover first.';
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/* ---------- transactions table ---------- */

function renderTransactions() {
  const body = document.getElementById('txBody');
  body.innerHTML = '';
  const q = document.getElementById('txSearch').value.trim().toLowerCase();
  const catFilter = document.getElementById('txFilter').value;
  let list = txInMonth(state.data.transactions, state.month);
  list = list.filter(t =>
    (!catFilter || t.category === catFilter) &&
    (!q || (t.note || '').toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
  );
  list.sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById('txEmpty').style.display = list.length ? 'none' : 'block';
  list.forEach(t => {
    const tr = document.createElement('tr');
    const tdDate = document.createElement('td');
    tdDate.textContent = fmtDate(t.date);
    const tdNote = document.createElement('td');
    tdNote.textContent = t.note || '—';
    const tdCat = document.createElement('td');
    const pill = document.createElement('span');
    pill.className = 'cat-pill';
    pill.textContent = t.category;
    tdCat.appendChild(pill);
    const tdAmt = document.createElement('td');
    tdAmt.className = 'num ' + (t.type === 'income' ? 'amt-in' : 'amt-out');
    tdAmt.textContent = (t.type === 'income' ? '+' : '−') + fmt(Math.abs(Number(t.amount)));
    const tdBtns = document.createElement('td');
    tdBtns.className = 'row-btns';
    const editBtn = document.createElement('button');
    editBtn.type = 'button'; editBtn.textContent = '✎'; editBtn.title = 'Edit';
    editBtn.setAttribute('aria-label', 'Edit transaction ' + (t.note || t.category));
    editBtn.addEventListener('click', () => editTransaction(t.id));
    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.textContent = '✕'; delBtn.title = 'Delete';
    delBtn.setAttribute('aria-label', 'Delete transaction ' + (t.note || t.category));
    delBtn.addEventListener('click', () => {
      state.data.transactions = state.data.transactions.filter(x => x.id !== t.id);
      saveData(); renderAll();
    });
    tdBtns.append(editBtn, delBtn);
    tr.append(tdDate, tdNote, tdCat, tdAmt, tdBtns);
    body.appendChild(tr);
  });
}

function editTransaction(id) {
  const t = state.data.transactions.find(x => x.id === id);
  if (!t) return;
  document.getElementById('txType').value = t.type;
  fillCategories(t.type);
  document.getElementById('txCategory').value = t.category;
  document.getElementById('txAmount').value = t.amount;
  document.getElementById('txDate').value = t.date;
  document.getElementById('txNote').value = t.note || '';
  state.data.transactions = state.data.transactions.filter(x => x.id !== id);
  saveData(); renderAll();
  document.getElementById('txAmount').focus();
  document.getElementById('formError').textContent = 'Editing — adjust the fields and press Add to save it back.';
}

/* ---------- forms and controls ---------- */

function fillCategories(type) {
  const sel = document.getElementById('txCategory');
  sel.innerHTML = '';
  (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    sel.appendChild(o);
  });
}

function fillFilter() {
  const sel = document.getElementById('txFilter');
  const current = sel.value;
  sel.innerHTML = '<option value="">All categories</option>';
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    sel.appendChild(o);
  });
  sel.value = current;
}

function exportCsv() {
  const rows = [['date', 'type', 'category', 'amount', 'note']];
  [...state.data.transactions].sort((a, b) => a.date.localeCompare(b.date)).forEach(t => {
    rows.push([t.date, t.type, t.category, t.amount, '"' + String(t.note || '').replace(/"/g, '""') + '"']);
  });
  const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'homeledger-transactions.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function wireEvents() {
  document.getElementById('prevMonth').addEventListener('click', () => {
    state.month = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1);
    renderAll();
  });
  document.getElementById('nextMonth').addEventListener('click', () => {
    state.month = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1);
    renderAll();
  });
  document.getElementById('currencySelect').addEventListener('change', e => {
    state.currency = e.target.value;
    state.data.currency = state.currency;
    saveData(); renderAll();
  });
  document.getElementById('txType').addEventListener('change', e => fillCategories(e.target.value));
  document.getElementById('txForm').addEventListener('submit', e => {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('txAmount').value);
    const date = document.getElementById('txDate').value;
    const err = document.getElementById('formError');
    if (isNaN(amount) || amount <= 0) { err.textContent = 'Please enter an amount above zero.'; return; }
    if (!date) { err.textContent = 'Please pick a date.'; return; }
    err.textContent = '';
    state.data.transactions.push({
      id: uid(),
      type: document.getElementById('txType').value,
      category: document.getElementById('txCategory').value,
      amount: Math.round(amount * 100) / 100,
      date,
      note: document.getElementById('txNote').value.trim()
    });
    saveData();
    state.month = startOfMonth(new Date(date + 'T00:00:00'));
    e.target.reset();
    document.getElementById('txDate').value = localISO(new Date());
    fillCategories(document.getElementById('txType').value);
    renderAll();
  });
  document.getElementById('goalForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('goalName').value.trim();
    const target = parseFloat(document.getElementById('goalTarget').value);
    if (!name || isNaN(target) || target <= 0) return;
    state.data.goals.push({ id: uid(), name, target, saved: 0 });
    saveData(); e.target.reset(); renderAll();
  });
  document.getElementById('billForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('billName').value.trim();
    const amount = parseFloat(document.getElementById('billAmount').value);
    const day = parseInt(document.getElementById('billDay').value, 10);
    if (!name || isNaN(amount) || amount <= 0 || isNaN(day) || day < 1 || day > 31) return;
    state.data.bills.push({ id: uid(), name, amount, day });
    saveData(); e.target.reset(); renderAll();
  });
  document.getElementById('txSearch').addEventListener('input', renderTransactions);
  document.getElementById('txFilter').addEventListener('change', renderTransactions);
  document.getElementById('exportCsv').addEventListener('click', exportCsv);
  document.getElementById('clearData').addEventListener('click', () => {
    if (!window.confirm('Delete ALL HomeLedger data (transactions, budgets, goals, bills) and start empty?')) return;
    state.data = { transactions: [], budgets: {}, goals: [], bills: [], currency: state.currency };
    saveData(); renderAll();
  });
  window.addEventListener('resize', () => { renderDonut(); renderBars(); });
}

/* ---------- boot ---------- */

function renderAll() {
  renderSummary();
  renderDonut();
  renderBars();
  renderBudgets();
  renderGoals();
  renderBills();
  renderTransactions();
}

function init() {
  state.data = loadData();
  state.currency = state.data.currency || 'USD';
  document.getElementById('currencySelect').value = state.currency;
  document.getElementById('txDate').value = localISO(new Date());
  fillCategories('expense');
  fillFilter();
  wireEvents();
  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
