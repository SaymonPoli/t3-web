<script setup>
import { ref } from 'vue';

const props = defineProps({
  isSubscribed: {
    type: Boolean,
    required: true
  },
  username: {
    type: String,
    required: true
  }
});

const emit = defineEmits(['subscription-changed']);

const VAPID_PUBLIC_KEY = "BB-rNO3GBPNODFGJrfWbt6rPzVoLU-PmNoucLD0ouneqSAJuWidieOLISEymN0mBiGDf3Ka9v8R_A82Q3YzcTRQ";
const notificationPermission = ref("default");

if ("Notification" in window) {
  notificationPermission.value = Notification.permission;
}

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

      await sendSubscriptionToServer(subscription);
      emit('subscription-changed', true);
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
  try {
    await fetch(`/api/users/${props.username}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription })
    });
  } catch (err) {
    console.error("Erro ao sincronizar pushSubscription:", err);
  }
}
</script>

<template>
  <section class="notification-box card">
    <div v-if="isSubscribed" class="status-active">
      <span>[OK] Notificações Ativadas! Você receberá um aviso se for sorteado.</span>
    </div>
    <div v-else class="status-inactive">
      <span>Quer ser notificado se ganhar prêmios?</span>
      <button class="btn-small" @click="requestNotificationPermission">Ativar Notificações</button>
    </div>
  </section>
</template>

<style scoped>
.card {
  background: #ffffff;
  border: 1px solid #f1f5f9;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 20px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.02), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
}

.notification-box {
  font-size: 0.875rem;
  text-align: center;
  background: #fffbeb;
  border: 1px solid #fef3c7;
  color: #92400e;
  display: flex;
  justify-content: center;
}

.status-active {
  color: #065f46;
  background: transparent;
  font-weight: 600;
}

.status-inactive {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

button {
  background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);
  color: #ffffff;
  border: none;
  padding: 8px 16px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.8rem;
  font-family: inherit;
  transition: all 0.2s ease;
  box-shadow: 0 4px 6px -1px rgba(185, 28, 28, 0.2);
}

button:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 15px -3px rgba(185, 28, 28, 0.3);
}

button:active {
  transform: translateY(0);
}
</style>
