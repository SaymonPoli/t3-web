<script setup>
import { ref, onMounted, nextTick } from 'vue';
import { Html5Qrcode } from 'html5-qrcode';

const VAPID_PUBLIC_KEY = "BB-rNO3GBPNODFGJrfWbt6rPzVoLU-PmNoucLD0ouneqSAJuWidieOLISEymN0mBiGDf3Ka9v8R_A82Q3YzcTRQ";

const usernameInput = ref("");
const currentUser = ref(null);
const qrCodes = ref([]);
const isScanning = ref(false);
const scanError = ref("");
const scanSuccessMsg = ref("");
const notificationPermission = ref("default");
const isSubscribed = ref(false);

let html5QrCode = null;

// Convert VAPID public key for push manager subscription
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

onMounted(() => {
  const savedUser = localStorage.getItem("username");
  if (savedUser) {
    currentUser.value = savedUser;
    fetchQRCodes();
    setupPushNotifications();
  }

  // Register Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js")
      .then((reg) => {
        console.log("Service Worker registrado com sucesso", reg);
      })
      .catch((err) => {
        console.error("Falha ao registrar Service Worker", err);
      });
  }
  
  if ("Notification" in window) {
    notificationPermission.value = Notification.permission;
  }
});

// Create/Fetch User Session
async function login() {
  const name = usernameInput.value.trim();
  if (!name) return;

  try {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: name })
    });
    if (!res.ok) throw new Error("Erro ao fazer login");
    const data = await res.json();
    currentUser.value = data.username;
    localStorage.setItem("username", data.username);
    
    fetchQRCodes();
    setupPushNotifications();
  } catch (err) {
    alert("Falha na autenticação: " + err.message);
  }
}

// Log Out
function logout() {
  stopScanner();
  currentUser.value = null;
  localStorage.removeItem("username");
  qrCodes.value = [];
  isSubscribed.value = false;
}

// Fetch QR codes for current user
async function fetchQRCodes() {
  if (!currentUser.value) return;
  try {
    const res = await fetch(`/api/qrcodes?username=${currentUser.value}`);
    if (res.ok) {
      qrCodes.value = await res.json();
    }
  } catch (err) {
    console.error("Erro ao buscar QR codes:", err);
  }
}

// Setup Push Notifications state
async function setupPushNotifications() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    console.warn("Push notifications não suportadas");
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      isSubscribed.value = true;
      await sendSubscriptionToServer(subscription);
    }
  } catch (err) {
    console.error("Erro ao verificar inscrição push:", err);
  }
}

// Request permissions and subscribe
async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    alert("Este navegador não suporta notificações.");
    return;
  }

  const permission = await Notification.requestPermission();
  notificationPermission.value = permission;

  if (permission === "granted") {
    try {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        const subscribeOptions = {
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        };
        subscription = await registration.pushManager.subscribe(subscribeOptions);
      }

      isSubscribed.value = true;
      await sendSubscriptionToServer(subscription);
      alert("Notificações ativadas com sucesso!");
    } catch (err) {
      console.error("Erro ao inscrever para notificações push:", err);
      alert("Não foi possível ativar as notificações push.");
    }
  } else {
    alert("Permissão para notificações foi negada.");
  }
}

// Save subscription key under client account
async function sendSubscriptionToServer(subscription) {
  if (!currentUser.value) return;
  try {
    await fetch(`/api/users/${currentUser.value}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription })
    });
  } catch (err) {
    console.error("Erro ao sincronizar pushSubscription:", err);
  }
}

// Camera Scanner Controls
async function startScanner() {
  isScanning.value = true;
  scanError.value = "";
  scanSuccessMsg.value = "";
  
  await nextTick(); // Wait for #qr-reader to be available in the DOM

  html5QrCode = new Html5Qrcode("qr-reader");
  const config = { fps: 10, qrbox: { width: 250, height: 250 } };

  html5QrCode.start(
    { facingMode: "environment" },
    config,
    async (decodedText) => {
      console.log("Código lido:", decodedText);
      await handleScannedCode(decodedText);
    },
    () => {
      // Verbose scanning logs are ignored
    }
  ).catch(err => {
    console.error("Erro ao acessar a câmera:", err);
    scanError.value = "Erro ao acessar a câmera. Certifique-se de conceder permissão e tente novamente.";
    isScanning.value = false;
  });
}

async function handleScannedCode(code) {
  stopScanner();
  
  try {
    const res = await fetch("/api/qrcodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: currentUser.value,
        code: code
      })
    });
    
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Erro ao cadastrar QR Code");
    }
    
    scanSuccessMsg.value = `QR-Code "${code}" cadastrado com sucesso!`;
    fetchQRCodes();
  } catch (err) {
    scanError.value = err.message;
  }
}

function stopScanner() {
  if (html5QrCode) {
    if (html5QrCode.isScanning) {
      html5QrCode.stop().then(() => {
        html5QrCode = null;
        isScanning.value = false;
      }).catch(err => {
        console.error("Erro ao fechar câmera:", err);
      });
    } else {
      html5QrCode = null;
      isScanning.value = false;
    }
  } else {
    isScanning.value = false;
  }
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString("pt-BR");
}
</script>

<template>
  <div class="app-container">
    <header class="app-header">
      <h1>Promoção Biscoitos Marca X</h1>
      <p class="subtitle">Cadastre os QR-Codes da promoção e concorra!</p>
    </header>

    <!-- Authentication Area -->
    <main v-if="!currentUser" class="auth-section">
      <div class="card">
        <h2>Entrar</h2>
        <p>Informe o seu nome de usuário para participar.</p>
        <div class="form-group">
          <input
            v-model="usernameInput"
            type="text"
            placeholder="Nome de usuário"
            @keyup.enter="login"
          />
          <button @click="login">Acessar</button>
        </div>
      </div>
    </main>

    <!-- Main Content for Logged-In Users -->
    <main v-else class="main-section">
      <div class="user-bar">
        <span>Participante: <strong>{{ currentUser }}</strong></span>
        <button class="btn-secondary" @click="logout">Sair</button>
      </div>

      <!-- Push Notification Options -->
      <section class="notification-box card">
        <div v-if="isSubscribed" class="status-active">
          <span>🔔 Notificações Ativadas! Você receberá um aviso se for sorteado.</span>
        </div>
        <div v-else class="status-inactive">
          <span>Quer ser notificado se ganhar prêmios?</span>
          <button class="btn-small" @click="requestNotificationPermission">Ativar Notificações</button>
        </div>
      </section>

      <!-- QR Scanner Control -->
      <section class="scanner-section card">
        <h2>Cadastrar Biscoito</h2>
        <p class="description">Aponte a câmera do seu celular para o QR-Code impresso na embalagem.</p>
        
        <div v-if="!isScanning" class="scanner-actions">
          <button class="btn-primary" @click="startScanner">Escanear QR-Code</button>
        </div>
        <div v-else class="scanner-actions">
          <button class="btn-danger" @click="stopScanner">Cancelar</button>
        </div>

        <div v-if="isScanning" class="reader-container">
          <div id="qr-reader"></div>
        </div>

        <div v-if="scanSuccessMsg" class="alert alert-success">
          {{ scanSuccessMsg }}
        </div>
        <div v-if="scanError" class="alert alert-danger">
          {{ scanError }}
        </div>
      </section>

      <!-- History of Registered QR Codes -->
      <section class="history-section card">
        <div class="history-header">
          <h2>Seus QR-Codes Cadastrados</h2>
          <button class="btn-icon" @click="fetchQRCodes" title="Atualizar Lista">🔄</button>
        </div>
        
        <div v-if="qrCodes.length === 0" class="no-codes">
          Nenhum QR-Code cadastrado. Escaneie uma embalagem para começar!
        </div>
        <ul v-else class="codes-list">
          <li v-for="qr in qrCodes" :key="qr._id" class="code-item">
            <span class="code-value">📦 {{ qr.code }}</span>
            <span class="code-date">{{ formatDate(qr.scanDate) }}</span>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>

<style scoped>
.app-container {
  max-width: 480px;
  margin: 0 auto;
  padding: 16px;
  font-family: system-ui, -apple-system, sans-serif;
  color: #333;
}

.app-header {
  text-align: center;
  margin-bottom: 24px;
}

.app-header h1 {
  font-size: 1.45rem;
  margin: 0 0 6px 0;
  color: #b91c1c;
}

.subtitle {
  font-size: 0.85rem;
  color: #666;
  margin: 0;
}

.card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
}

.card h2 {
  font-size: 1.1rem;
  margin: 0 0 8px 0;
  color: #111827;
}

.card p {
  font-size: 0.875rem;
  color: #4b5563;
  margin: 0 0 16px 0;
}

.form-group {
  display: flex;
  gap: 8px;
}

input[type="text"] {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 0.95rem;
  outline: none;
}

input[type="text"]:focus {
  border-color: #b91c1c;
}

button {
  background: #b91c1c;
  color: #fff;
  border: none;
  padding: 8px 16px;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.95rem;
  transition: background-color 0.2s;
}

button:hover {
  background: #991b1b;
}

.btn-secondary {
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
}

.btn-secondary:hover {
  background: #e5e7eb;
}

.btn-primary {
  width: 100%;
}

.btn-danger {
  background: #374151;
  width: 100%;
}

.btn-danger:hover {
  background: #1f2937;
}

.btn-small {
  font-size: 0.8rem;
  padding: 6px 12px;
  border-radius: 4px;
}

.user-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  background: #f9fafb;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid #f3f4f6;
  font-size: 0.9rem;
}

.notification-box {
  font-size: 0.85rem;
  padding: 12px;
  text-align: center;
  background: #fef3c7;
  border: 1px solid #fde68a;
  color: #92400e;
  border-radius: 8px;
}

.status-active {
  color: #065f46;
  background: transparent;
  font-weight: 500;
}

.status-inactive {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.scanner-section {
  text-align: center;
}

.description {
  margin-bottom: 12px;
}

.reader-container {
  margin-top: 16px;
  border: 2px dashed #b91c1c;
  border-radius: 8px;
  overflow: hidden;
  background: #000;
}

#qr-reader {
  width: 100%;
}

.alert {
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: 6px;
  font-size: 0.875rem;
  text-align: left;
}

.alert-success {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.alert-danger {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.history-header h2 {
  margin: 0;
}

.btn-icon {
  background: transparent;
  color: inherit;
  border: none;
  font-size: 1.1rem;
  cursor: pointer;
  padding: 4px 8px;
}

.no-codes {
  color: #6b7280;
  text-align: center;
  font-size: 0.875rem;
  padding: 16px 0;
}

.codes-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.code-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.9rem;
}

.code-item:last-child {
  border-bottom: none;
}

.code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 600;
  word-break: break-all;
  color: #111827;
}

.code-date {
  font-size: 0.75rem;
  color: #6b7280;
  white-space: nowrap;
}
</style>
