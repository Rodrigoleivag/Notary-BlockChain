const state = {
  token: localStorage.getItem('notary_token'),
  user: null
};

const elements = {
  authSection: document.getElementById('auth-section'),
  dashboard: document.getElementById('dashboard'),
  userInfo: document.getElementById('user-info'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  loginButton: document.getElementById('login-button'),
  googleLoginButton: document.getElementById('google-login-button'),
  registerEmail: document.getElementById('register-email'),
  registerPassword: document.getElementById('register-password'),
  authResult: document.getElementById('auth-result'),
  registerRole: document.getElementById('register-role'),
  registerAdminKey: document.getElementById('register-admin-key'),
  registerButton: document.getElementById('register-button'),
  logoutButton: document.getElementById('logout-button'),
  fileInput: document.getElementById('file-input'),
  uploadButton: document.getElementById('upload-button'),
  uploadWarning: document.getElementById('upload-warning'),
  uploadResult: document.getElementById('upload-result'),
  verifyFileInput: document.getElementById('verify-file-input'),
  verifyFileButton: document.getElementById('verify-file-button'),
  verifyHashInput: document.getElementById('verify-hash-input'),
  verifyHashButton: document.getElementById('verify-hash-button'),
  verifyResult: document.getElementById('verify-result'),
  refreshListButton: document.getElementById('refresh-list-button'),
  documentsContainer: document.getElementById('documents-container')
};

async function fetchJson(url, options = {}) {
  const headers = options.headers || {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(url, { ...options, headers });
  return res.json();
}

function setToken(token) {
  state.token = token;
  if (token) localStorage.setItem('notary_token', token);
  else localStorage.removeItem('notary_token');
}

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle('status-message', true);
  element.style.background = isError ? '#FEE2E2' : '#EFF6FF';
  element.style.color = isError ? '#B91C1C' : '#1D4ED8';
}

function updateUI() {
  const logged = !!state.user;
  elements.authSection.classList.toggle('hidden', logged);
  elements.dashboard.classList.toggle('hidden', !logged);
  if (state.user) {
    elements.userInfo.textContent = `Email: ${state.user.email} — Rol: ${state.user.role}`;
  }
  const isNotary = state.user && state.user.role === 'notary';
  elements.fileInput.disabled = !isNotary;
  elements.uploadButton.disabled = !isNotary;
  elements.uploadWarning.classList.toggle('hidden', isNotary);
}

async function loadUser() {
  if (!state.token) {
    updateUI();
    return;
  }
  const json = await fetchJson('/auth/me');
  if (json.ok) {
    state.user = json.user;
    updateUI();
    await refreshDocuments();
  } else {
    setToken(null);
    state.user = null;
    updateUI();
  }
}

async function login() {
  try {
    const email = elements.loginEmail.value.trim();
    const password = elements.loginPassword.value;
    const json = await fetchJson('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (json.ok) {
      setToken(json.token);
      state.user = json.user;
      updateUI();
      await refreshDocuments();
      setStatus(elements.authResult, 'Sesión iniciada correctamente.');
    } else {
      setStatus(elements.authResult, json.error || 'Error de login', true);
    }
  } catch (err) {
    setStatus(elements.uploadResult, err.message, true);
  }
}

async function registerUser() {
  try {
    const email = elements.registerEmail.value.trim();
    const password = elements.registerPassword.value;
    const role = elements.registerRole.value;
    const adminKey = elements.registerAdminKey.value.trim();
    const json = await fetchJson('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role, adminKey })
    });
    if (json.ok) {
      setStatus(elements.authResult, `Usuario registrado: ${json.email} (${json.role}). Inicia sesión.`);
    } else {
      setStatus(elements.authResult, json.error || 'Error de registro', true);
    }
  } catch (err) {
    setStatus(elements.uploadResult, err.message, true);
  }
}

function logout() {
  setToken(null);
  state.user = null;
  updateUI();
  elements.documentsContainer.innerHTML = '';
}

async function uploadDocument() {
  if (!state.user || state.user.role !== 'notary') {
    setStatus(elements.uploadResult, 'Solo notarios pueden certificar documentos.', true);
    return;
  }
  const file = elements.fileInput.files[0];
  if (!file) {
    setStatus(elements.uploadResult, 'Selecciona un archivo.', true);
    return;
  }
  try {
    const data = new FormData();
    data.append('file', file);
    const res = await fetch('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${state.token}` },
      body: data
    });
    const json = await res.json();
    if (json.ok) {
      setStatus(elements.uploadResult, `Documento registrado. Hash: ${json.hash}`);
      if (json.certificate) {
        setStatus(elements.uploadResult, `Certificado generado: ${json.certificate}`);
      }
      await refreshDocuments();
    } else {
      setStatus(elements.uploadResult, json.error || 'Error en registro', true);
    }
  } catch (err) {
    setStatus(elements.uploadResult, err.message, true);
  }
}

async function verifyFile() {
  const file = elements.verifyFileInput.files[0];
  if (!file) {
    setStatus(elements.verifyResult, 'Selecciona un archivo para verificar.', true);
    return;
  }
  try {
    const data = new FormData();
    data.append('file', file);
    const res = await fetch('/documents/verify', { method: 'POST', body: data });
    const json = await res.json();
    elements.verifyResult.textContent = JSON.stringify(json, null, 2);
  } catch (err) {
    setStatus(elements.verifyResult, err.message, true);
  }
}

async function verifyHash() {
  const hash = elements.verifyHashInput.value.trim();
  if (!hash) {
    setStatus(elements.verifyResult, 'Escribe un hash para verificar.', true);
    return;
  }
  try {
    const json = await fetchJson('/documents/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash })
    });
    elements.verifyResult.textContent = JSON.stringify(json, null, 2);
  } catch (err) {
    setStatus(elements.verifyResult, err.message, true);
  }
}

function renderDocuments(documents) {
  if (!documents || documents.length === 0) {
    elements.documentsContainer.innerHTML = '<p>No hay documentos registrados aún.</p>';
    return;
  }
  elements.documentsContainer.innerHTML = documents.map(doc => `
    <div class="document-card">
      <strong>${doc.name}</strong>
      <div class="document-row"><span><strong>Hash:</strong> ${doc.hash}</span></div>
      <div class="document-row"><span><strong>Issuer:</strong> ${doc.issuer}</span></div>
      <div class="document-row"><span><strong>Timestamp:</strong> ${new Date(doc.timestamp * 1000).toLocaleString()}</span></div>
      <div class="document-row"><span><strong>TxHash:</strong> ${doc.tx_hash}</span></div>
      <div class="document-row"><a target="_blank" rel="noopener noreferrer" href="/certs/${doc.hash}.pdf">Ver certificado PDF</a></div>
    </div>
  `).join('');
}

async function refreshDocuments() {
  try {
    const json = await fetchJson('/documents');
    if (json.error) {
      setStatus(elements.documentsContainer, json.error, true);
      return;
    }
    renderDocuments(json);
  } catch (err) {
    setStatus(elements.documentsContainer, err.message, true);
  }
}

function parseOAuthToken() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (token) {
    setToken(token);
    window.history.replaceState({}, document.title, window.location.pathname);
    setStatus(elements.uploadResult, 'Sesión iniciada con Google.');
  }
}

function oauthLogin() {
  window.location.href = '/auth/google';
}

function bindEvents() {
  elements.loginButton.addEventListener('click', login);
  elements.googleLoginButton.addEventListener('click', oauthLogin);
  elements.registerButton.addEventListener('click', registerUser);
  elements.logoutButton.addEventListener('click', logout);
  elements.uploadButton.addEventListener('click', uploadDocument);
  elements.verifyFileButton.addEventListener('click', verifyFile);
  elements.verifyHashButton.addEventListener('click', verifyHash);
  elements.refreshListButton.addEventListener('click', refreshDocuments);
  elements.registerRole.addEventListener('change', () => {
    elements.registerAdminKey.classList.toggle('hidden', elements.registerRole.value !== 'notary');
  });
}

bindEvents();
parseOAuthToken();
loadUser();
