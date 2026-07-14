<script setup>
import { ref, nextTick, onBeforeUnmount } from 'vue';
import { Html5Qrcode } from 'html5-qrcode';

const props = defineProps({
  username: {
    type: String,
    required: true
  }
});

const emit = defineEmits(['code-registered', 'scan-state-change']);

const isScanning = ref(false);
const scanError = ref("");
const scanSuccessMsg = ref("");
let html5QrCode = null;

async function startScanner() {
  isScanning.value = true;
  emit('scan-state-change', true);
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
    emit('scan-state-change', false);
  });
}

async function handleScannedCode(code) {
  stopScanner();
  
  try {
    const res = await fetch("/api/qrcodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: props.username,
        code: code
      })
    });
    
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Erro ao cadastrar QR Code");
    }
    
    scanSuccessMsg.value = `QR-Code "${code}" cadastrado com sucesso!`;
    emit('code-registered');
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
        emit('scan-state-change', false);
      }).catch(err => {
        console.error("Erro ao fechar câmera:", err);
      });
    } else {
      html5QrCode = null;
      isScanning.value = false;
      emit('scan-state-change', false);
    }
  } else {
    isScanning.value = false;
    emit('scan-state-change', false);
  }
}

onBeforeUnmount(() => {
  if (html5QrCode && html5QrCode.isScanning) {
    html5QrCode.stop();
  }
});
</script>

<template>
  <section class="scanner-section card">
    <h2>Cadastrar Biscoito</h2>
    <p class="card-desc">Aponte a câmera do seu celular para o QR-Code impresso na embalagem.</p>
    
    <div v-if="!isScanning" class="scanner-actions">
      <button class="btn-primary btn-full" @click="startScanner">Escanear QR-Code</button>
    </div>
    <div v-else class="scanner-actions">
      <button class="btn-danger btn-full" @click="stopScanner">Cancelar</button>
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
</template>

<style scoped>
.card {
  background: #ffffff;
  border: 1px solid #f1f5f9;
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.02), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
}

.card h2 {
  font-family: 'Outfit', sans-serif;
  font-size: 1.35rem;
  font-weight: 700;
  margin: 0 0 8px 0;
  color: #0f172a;
  letter-spacing: -0.01em;
}

.card-desc {
  font-size: 0.875rem;
  color: #64748b;
  margin: 0 0 20px 0;
  line-height: 1.5;
}

.scanner-section {
  text-align: center;
}

.btn-full {
  width: 100%;
}

button {
  background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);
  color: #ffffff;
  border: none;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  font-size: 0.95rem;
  font-family: inherit;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 6px -1px rgba(185, 28, 28, 0.2), 0 2px 4px -1px rgba(185, 28, 28, 0.1);
}

button:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 15px -3px rgba(185, 28, 28, 0.3), 0 4px 6px -2px rgba(185, 28, 28, 0.15);
}

button:active {
  transform: translateY(0);
}

.btn-primary {
  width: 100%;
}

.btn-danger {
  background: #334155;
  width: 100%;
  box-shadow: none;
}

.btn-danger:hover {
  background: #1e293b;
  box-shadow: none;
}

.reader-container {
  margin-top: 20px;
  border: 2px dashed #b91c1c;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  box-shadow: inset 0 2px 4px 0 rgba(0, 0, 0, 0.06);
}

#qr-reader {
  width: 100%;
}

.alert {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 0.875rem;
  line-height: 1.4;
  text-align: left;
}

.alert-success {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}

.alert-danger {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}
</style>
