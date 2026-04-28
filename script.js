// ---- State ----
let currentDirection = 'in';
let currentDebt = 'none';

// ---- localStorage ----
function getTransactions() {
  return JSON.parse(localStorage.getItem('flowcash_v2') || '[]');
}
function saveTransactions(data) {
  localStorage.setItem('flowcash_v2', JSON.stringify(data));
}

// ---- Direction Toggle ----
function setDirection(dir) {
  currentDirection = dir;
  document.getElementById('btn-in').classList.toggle('active', dir === 'in');
  document.getElementById('btn-out').classList.toggle('active', dir === 'out');
  document.getElementById('submitBtn').textContent = dir === 'in' ? 'Add Money In' : 'Add Money Out';
}

// ---- Debt Toggle ----
function setDebt(val) {
  currentDebt = val;
  document.querySelectorAll('.debt-opt').forEach(b => {
    b.classList.toggle('active', b.dataset.val === val);
  });
}

// ---- Add Transaction ----
function addTransaction() {
  const amount = parseFloat(document.getElementById('amount').value);
  const name = document.getElementById('name').value.trim();
  const reason = document.getElementById('reason').value.trim();

  if (!amount || amount <= 0) { alert('Enter a valid amount!'); return; }

  const txn = {
    id: Date.now(),
    amount,
    name: name || 'Unknown',
    reason: reason || '—',
    direction: currentDirection,
    debtType: currentDebt,
    date: new Date().toISOString()
  };

  const all = getTransactions();
  all.unshift(txn);
  saveTransactions(all);

  // Reset form
  document.getElementById('amount').value = '';
  document.getElementById('name').value = '';
  document.getElementById('reason').value = '';
  setDebt('none');

  updateAll();
  switchTab('balance');

  // Flash balance
  const bal = document.getElementById('balanceDisplay');
  bal.style.transform = 'scale(1.12)';
  setTimeout(() => bal.style.transform = 'scale(1)', 300);
}

// ---- Delete ----
function deleteTransaction(id) {
  const all = getTransactions().filter(t => t.id !== id);
  saveTransactions(all);
  updateAll();
}

// ---- Clear All ----
function clearAll() {
  if (confirm('Delete all transactions? This cannot be undone.')) {
    localStorage.removeItem('flowcash_v2');
    updateAll();
  }
}

// ---- Update Balance Tab ----
function updateBalance() {
  const all = getTransactions();
  let totalIn = 0, totalOut = 0, iOwe = 0, owedToMe = 0;

  all.forEach(t => {
    if (t.direction === 'in') totalIn += t.amount;
    else totalOut += t.amount;
    if (t.debtType === 'i_owe') iOwe += t.amount;
    if (t.debtType === 'they_owe') owedToMe += t.amount;
  });

  const balance = totalIn - totalOut;

  const balEl = document.getElementById('balanceDisplay');
  balEl.textContent = fmt(balance);
  balEl.classList.toggle('negative', balance < 0);

  document.getElementById('balanceSub').textContent =
    balance > 0 ? 'Looking good! 💪' :
    balance < 0 ? 'You are spending more than you earn' :
    "You're all clear";

  document.getElementById('totalIn').textContent = fmt(totalIn);
  document.getElementById('totalOut').textContent = fmt(totalOut);
  document.getElementById('iOweTotal').textContent = fmt(iOwe);
  document.getElementById('owedTotal').textContent = fmt(owedToMe);

  // Recent (last 5)
  const recentList = document.getElementById('recentList');
  const recent = all.slice(0, 5);
  if (recent.length === 0) {
    recentList.innerHTML = '<div class="empty-state">No activity yet</div>';
  } else {
    recentList.innerHTML = recent.map(t => txnCard(t)).join('');
  }
}

// ---- Render History ----
function renderHistory() {
  const all = getTransactions();
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const list = document.getElementById('historyList');

  const filtered = all.filter(t =>
    t.name.toLowerCase().includes(search) ||
    t.reason.toLowerCase().includes(search) ||
    t.amount.toString().includes(search)
  );

  if (filtered.length === 0) {
    list.innerHTML = '<div class="empty-state">No transactions found</div>';
    return;
  }
  list.innerHTML = filtered.map(t => txnCard(t, true)).join('');
}

// ---- Render Debts ----
function renderDebts() {
  const all = getTransactions();
  const iOweMap = {}, theyOweMap = {};

  all.forEach(t => {
    if (t.debtType === 'i_owe') {
      if (!iOweMap[t.name]) iOweMap[t.name] = { total: 0, reasons: [] };
      iOweMap[t.name].total += t.amount;
      iOweMap[t.name].reasons.push(t.reason);
    }
    if (t.debtType === 'they_owe') {
      if (!theyOweMap[t.name]) theyOweMap[t.name] = { total: 0, reasons: [] };
      theyOweMap[t.name].total += t.amount;
      theyOweMap[t.name].reasons.push(t.reason);
    }
  });

  const iOweTotal = Object.values(iOweMap).reduce((s, v) => s + v.total, 0);
  const theyOweTotal = Object.values(theyOweMap).reduce((s, v) => s + v.total, 0);

  document.getElementById('iOweTotalDebt').textContent = fmt(iOweTotal);
  document.getElementById('theyOweTotalDebt').textContent = fmt(theyOweTotal);

  const iOweList = document.getElementById('iOweList');
  const theyOweList = document.getElementById('theyOweList');

  iOweList.innerHTML = Object.keys(iOweMap).length === 0
    ? '<div class="empty-state">Nothing here 🎉</div>'
    : Object.entries(iOweMap).map(([name, d]) => `
        <div class="debt-card i-owe">
          <div>
            <div class="debt-name">${esc(name)}</div>
            <div class="debt-reason">${esc(d.reasons.slice(-1)[0])}</div>
          </div>
          <span class="debt-amt">${fmt(d.total)}</span>
        </div>`).join('');

  theyOweList.innerHTML = Object.keys(theyOweMap).length === 0
    ? '<div class="empty-state">No one owes you</div>'
    : Object.entries(theyOweMap).map(([name, d]) => `
        <div class="debt-card they-owe">
          <div>
            <div class="debt-name">${esc(name)}</div>
            <div class="debt-reason">${esc(d.reasons.slice(-1)[0])}</div>
          </div>
          <span class="debt-amt">${fmt(d.total)}</span>
        </div>`).join('');
}

// ---- Transaction Card HTML ----
function txnCard(t, showDel = false) {
  const badge = t.debtType === 'i_owe'
    ? '<span class="debt-badge badge-owe">I Owe</span>'
    : t.debtType === 'they_owe'
    ? '<span class="debt-badge badge-they">Owes Me</span>'
    : '';

  return `
    <div class="txn-card ${t.direction}">
      <div class="txn-left">
        <span class="txn-name">${esc(t.name)}</span>
        <span class="txn-reason">${esc(t.reason)} ${badge}</span>
        <span class="txn-date">${fmtDate(t.date)}</span>
      </div>
      <div class="txn-right">
        <span class="txn-amount ${t.direction}">${t.direction === 'in' ? '+' : '−'}${fmt(t.amount)}</span>
        ${showDel ? `<button class="del-btn" onclick="deleteTransaction(${t.id})">✕</button>` : ''}
      </div>
    </div>`;
}

// ---- Switch Tab ----
function switchTab(tab) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('panel-' + tab).classList.add('active');
  document.getElementById('nav-' + tab).classList.add('active');
  updateAll();
}

// ---- Update All ----
function updateAll() {
  updateBalance();
  renderHistory();
  renderDebts();
}

// ---- Helpers ----
function fmt(n) {
  return '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 0 });
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) +
    ' · ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ---- Init ----
document.getElementById('headerDate').textContent = new Date().toLocaleDateString('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short'
});

updateAll();