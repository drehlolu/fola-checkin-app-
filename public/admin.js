const loginView = document.querySelector('#loginView');
const adminView = document.querySelector('#adminView');
let guests = [];

const fmtTime = (value) => value ? new Date(value).toLocaleString() : '';
const statusLabel = (status) => status === 'checked_in' ? 'Checked In' : 'Not Checked In';

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
    ...options
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Request failed');
  }
  return response.json();
}

async function checkSession() {
  const session = await api('/api/admin/session');
  if (session.loggedIn) {
    loginView.classList.add('hidden');
    adminView.classList.remove('hidden');
    await loadDashboard();
    setInterval(loadDashboard, 20000);
  }
}

async function loadDashboard() {
  const data = await api('/api/admin/dashboard');
  guests = data.guests;
  document.querySelector('#eventLine').textContent = data.event.name;
  document.querySelector('#eventName').value = data.event.name || '';
  document.querySelector('#eventDate').value = data.event.date || '';
  document.querySelector('#eventVenue').value = data.event.venue || '';
  document.querySelector('#totalGuests').textContent = data.stats.total;
  document.querySelector('#checkedIn').textContent = data.stats.checkedIn;
  document.querySelector('#remaining').textContent = data.stats.remaining;
  document.querySelector('#attendance').textContent = `${data.stats.attendancePercent}%`;
  renderRecent(data.recent);
  renderGuests();
}

function renderRecent(recent) {
  const box = document.querySelector('#recentList');
  box.innerHTML = recent.length
    ? recent.map((guest) => `<div class="guest-card" style="padding:12px"><strong>${guest.fullName}</strong><div class="muted">${guest.guestId} · ${fmtTime(guest.checkedInAt)}</div></div>`).join('')
    : '<p class="muted">No check-ins yet.</p>';
}

function renderGuests() {
  const query = document.querySelector('#search').value.trim().toLowerCase();
  const rows = guests.filter((guest) => {
    const haystack = `${guest.fullName} ${guest.guestId} ${statusLabel(guest.status)}`.toLowerCase();
    return haystack.includes(query);
  });
  document.querySelector('#guestRows').innerHTML = rows.map((guest) => `
    <tr>
      <td><strong>${guest.guestId}</strong></td>
      <td>${guest.fullName}</td>
      <td><span class="badge ${guest.status === 'checked_in' ? 'in' : 'out'}">${statusLabel(guest.status)}</span></td>
      <td>${fmtTime(guest.checkedInAt)}</td>
      <td class="actions">
        <button type="button" class="secondary" data-edit="${guest.id}">Edit</button>
        <a href="/api/admin/guests/${guest.id}/qr.png"><button type="button" class="secondary">QR</button></a>
        <a href="/api/admin/guests/${guest.id}/invitation.html" target="_blank"><button type="button" class="secondary">Invite</button></a>
        <button type="button" class="secondary" data-reset="${guest.id}">Reset</button>
        <button type="button" class="danger" data-delete="${guest.id}">Delete</button>
      </td>
    </tr>
  `).join('');
}

document.querySelector('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: document.querySelector('#password').value })
    });
    loginView.classList.add('hidden');
    adminView.classList.remove('hidden');
    await loadDashboard();
  } catch (error) {
    document.querySelector('#loginError').textContent = error.message;
  }
});

document.querySelector('#logoutBtn').addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST' });
  location.reload();
});

document.querySelector('#eventForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  await api('/api/admin/event', {
    method: 'POST',
    body: JSON.stringify({
      name: document.querySelector('#eventName').value,
      date: document.querySelector('#eventDate').value,
      venue: document.querySelector('#eventVenue').value
    })
  });
  await loadDashboard();
});

document.querySelector('#guestForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  await api('/api/admin/guests', {
    method: 'POST',
    body: JSON.stringify({
      fullName: document.querySelector('#fullName').value,
      phone: document.querySelector('#phone').value,
      invitationNumber: document.querySelector('#invitationNumber').value
    })
  });
  event.target.reset();
  await loadDashboard();
});

document.querySelector('#importForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData();
  form.append('file', document.querySelector('#importFile').files[0]);
  await api('/api/admin/import', { method: 'POST', body: form });
  event.target.reset();
  await loadDashboard();
});

document.querySelector('#guestRows').addEventListener('click', async (event) => {
  const id = event.target.dataset.reset || event.target.dataset.delete || event.target.dataset.edit;
  if (!id) return;
  const guest = guests.find((item) => String(item.id) === String(id));
  if (event.target.dataset.reset) {
    await api(`/api/admin/guests/${id}/reset`, { method: 'POST' });
  }
  if (event.target.dataset.delete && confirm(`Delete ${guest.fullName}?`)) {
    await api(`/api/admin/guests/${id}`, { method: 'DELETE' });
  }
  if (event.target.dataset.edit) {
    const fullName = prompt('Full name', guest.fullName);
    if (!fullName) return;
    const phone = prompt('Phone number', guest.phone || '') || '';
    const invitationNumber = prompt('Invitation number', guest.invitationNumber || '') || '';
    await api(`/api/admin/guests/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ fullName, phone, invitationNumber })
    });
  }
  await loadDashboard();
});

document.querySelector('#search').addEventListener('input', renderGuests);
document.querySelector('#refreshBtn').addEventListener('click', loadDashboard);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
checkSession();
