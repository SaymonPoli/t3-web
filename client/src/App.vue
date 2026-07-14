<script setup>
import { ref, onMounted } from 'vue';
import AuthCard from './components/AuthCard.vue';
import QrScanner from './components/QrScanner.vue';
import QrHistory from './components/QrHistory.vue';
import NotificationPanel from './components/NotificationPanel.vue';

const currentUser = ref(null);
const qrCodes = ref([]);
const isSubscribed = ref(false);
const isScanning = ref(false);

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
});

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

// Setup Push Notifications state on mount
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

// Sync subscription with server if it exists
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

function handleLoginSuccess(username) {
  currentUser.value = username;
  localStorage.setItem("username", username);
  fetchQRCodes();
  setupPushNotifications();
}

function handleSubscriptionChanged(subscribed) {
  isSubscribed.value = subscribed;
}

function handleScanStateChange(scanning) {
  isScanning.value = scanning;
}

// Log Out
function logout() {
  currentUser.value = null;
  localStorage.removeItem("username");
  qrCodes.value = [];
  isSubscribed.value = false;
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
      <AuthCard @login-success="handleLoginSuccess" />
    </main>

    <!-- Main Content for Logged-In Users -->
    <main v-else class="main-section">
      <div class="user-bar">
        <span>Participante: <strong>{{ currentUser }}</strong></span>
        <button class="btn-secondary" @click="logout">Sair</button>
      </div>

      <!-- Push Notification Options -->
      <NotificationPanel 
        :is-subscribed="isSubscribed" 
        :username="currentUser"
        @subscription-changed="handleSubscriptionChanged" 
      />

      <!-- QR Scanner Control -->
      <QrScanner 
        :username="currentUser"
        @code-registered="fetchQRCodes"
        @scan-state-change="handleScanStateChange"
      />

      <!-- History of Registered QR Codes -->
      <QrHistory 
        :qr-codes="qrCodes" 
        @refresh="fetchQRCodes" 
      />
    </main>
  </div>
</template>

<style scoped>
:root {
  --primary: #b91c1c;
  --primary-hover: #991b1b;
  --bg-app: #f8fafc;
  --text-main: #0f172a;
  --text-muted: #64748b;
  --border: #e2e8f0;
  --card-bg: #ffffff;
}

.app-container {
  max-width: 480px;
  margin: 0 auto;
  padding: 24px 16px;
  font-family: 'Plus Jakarta Sans', 'Outfit', system-ui, -apple-system, sans-serif;
  color: #0f172a;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.app-header {
  text-align: center;
  margin-bottom: 32px;
}

.app-header h1 {
  font-family: 'Outfit', sans-serif;
  font-size: 1.8rem;
  font-weight: 800;
  margin: 0 0 8px 0;
  color: #b91c1c;
  letter-spacing: -0.025em;
  background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.subtitle {
  font-size: 0.95rem;
  color: #64748b;
  margin: 0;
  font-weight: 500;
}

.user-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  background: #f8fafc;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid #f1f5f9;
  font-size: 0.9rem;
  color: #334155;
}

.user-bar strong {
  color: #0f172a;
}

.btn-secondary {
  background: #f8fafc;
  color: #475569;
  border: 1.5px solid #e2e8f0;
  box-shadow: none;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-secondary:hover {
  background: #f1f5f9;
  color: #0f172a;
}
</style>
