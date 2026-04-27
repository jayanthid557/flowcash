// ---- Data Layer (localStorage) ----
function getTransactions() {
  return JSON.parse(localStorage.getItem('flowcash_transactions') || '[]');
}

function saveTransactions(data) {
  localStorage.setItem('flowcash_transactions', JSON.stringify(data));
}

// ---- Add Transaction ----
function addTransaction(direction) {
  const amount = parseFloat(document.getElementById('amount').value);
  const name = document.getElementById('name').value.trim();
  const reason = document.getElementById('reason').value.trim();
  const debtType = document.getElementById('debtType').value;

  if (!amount || amount <= 0) {
    alert('Please enter a valid amount.');
    return;
  }

  const transaction = {
    id: Date.now(),
    amount,
    name: name || 'Unknown',
    reason: reason || '—',
    direction, // 'in' or 'out'
    debtType,  // 'none', 'i_owe', 'they_owe'
    date: new Date().toISOString()
  };

  const all = getTransactions();
  all.unshift(transaction);
  saveTransactions(all);

  // Clear form
  document.getElementById('amount').value = '';
  document.getElementById('name').value = '';
  document.getElementById('reason').value = '';
  document.getElementById('debtType').value = 'none';

  updateAll();

  // Flash balance
  const bal = document.getElementById('balanceDisplay');
  bal.style.transform = 'scale(1.15)';
  setTimeout(() => bal.style.transform = 'scale(1)', 300);
}

// ---- Summary ----
function updateSummary() {
  const all = getTransactions();
  let totalIn = 0, totalOut = 0;

  all.forEach(t => {
    if (t.direction === 'in') totalIn += t.amount;
    else totalOut += t.amount;
  });

  const balance = totalIn - totalOut;

  document.getElementById('balanceDisplay').textContent = formatAmount(balance);
  document.getElementById('balanceDisplay').style.color = balance >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('totalIn').textContent = formatAmount(totalIn);
  document.getElementById('totalOut').textContent = formatAmount(totalOut);
  document.getElementById('totalCount').textContent = all.length;
}

// ---- History ----
function renderHistory() {
  const all = getTransactions();
  const search = document.getElementById('searchInput').value.toLowerCase();
  const list = document.getElementById('historyList');

  const filtered = all.filter(t =>
    t.name.toLowerCase().includes(search) ||
    t.reason.toLowerCase().includes(search) ||
    t.amount.toString().includes(search)
  );

  if (filtered.length === 0) {
    list.innerHTML = '<div class="empty-state">No transactions yet. Add one!</div>';
    return;
  }

  list.innerHTML = filtered.map(t => `
    <div class="transaction-card ${t.direction}">
      <div class="t-info">
        <span class="t-name">${escapeHtml(t.name)}</span>
        <span class="t-reason">${escapeHtml(t.reason)}</span>
        <span class="t-date">${formatDate(t.date)}</span>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
        <span class="t-amount ${t.direction}">${t.direction === 'in' ? '+' : '−'}${formatAmount(t.amount)}</span>
        <button onclick="deleteTransaction(${t.id})" style="background:none;border:none;color:#666;cursor:pointer;font-size:12px;">✕</button>
      </div>
    </div>
  `).join('');
}

// ---- Debts ----
function renderDebts() {
  const all = getTransactions();
  const iOwe = {};
  const theyOwe = {};

  all.forEach(t => {
    if (t.debtType === 'i_owe') {
      iOwe[t.name] = (iOwe[t.name] || 0) + t.amount;
    } else if (t.debtType === 'they_owe') {
      theyOwe[t.name] = (theyOwe[t.name] || 0) + t.amount;
    }
  });

  const iOweList = document.getElementById('iOweList');
  const theyOweList = document.getElementById('theyOweList');

  if (Object.keys(iOwe).length === 0) {
    iOweList.innerHTML = '<div class="empty-state">Nothing here 🎉</div>';
  } else {
    iOweList.innerHTML = Object.entries(iOwe).map(([name, amount]) => `
      <div class="debt-card i-owe">
        <span style="font-weight:700">${escapeHtml(name)}</span>
        <span style="color:var(--red);font-family:var(--mono);font-weight:700">${formatAmount(amount)}</span>
      </div>
    `).join('');
  }

  if (Object.keys(theyOwe).length === 0) {
    theyOweList.innerHTML = '<div class="empty-state">No one owes you yet</div>';
  } else {
    theyOweList.innerHTML = Object.entries(theyOwe).map(([name, amount]) => `
      <div class="debt-card they-owe">
        <span style="font-weight:700">${escapeHtml(name)}</span>
        <span style="color:var(--green);font-family:var(--mono);font-weight:700">${formatAmount(amount)}</span>
      </div>
    `).join('');
  }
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
    localStorage.removeItem('flowcash_transactions');
    updateAll();
  }
}

// ---- Tabs ----
function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.getElementById('panel-' + tab).classList.add('active');
  updateAll();
}

// ---- Helpers ----
function formatAmount(n) {
  return '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 0 });
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function updateAll() {
  updateSummary();
  renderHistory();
  renderDebts();
}

// ---- Init ----
updateAll();
