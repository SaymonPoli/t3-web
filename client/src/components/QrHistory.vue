<script setup>
defineProps({
  qrCodes: {
    type: Array,
    required: true
  }
});

const emit = defineEmits(['refresh']);

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString("pt-BR");
}
</script>

<template>
  <section class="history-section card">
    <div class="history-header">
      <h2>Seus QR-Codes Cadastrados</h2>
      <button class="btn-icon" @click="emit('refresh')" title="Atualizar Lista">Atualizar</button>
    </div>
    
    <div v-if="qrCodes.length === 0" class="no-codes">
      Nenhum QR-Code cadastrado. Escaneie uma embalagem para começar!
    </div>
    <ul v-else class="codes-list">
      <li v-for="qr in qrCodes" :key="qr._id" class="code-item">
        <span class="code-value">QR: {{ qr.code }}</span>
        <span class="code-date">{{ formatDate(qr.scanDate) }}</span>
      </li>
    </ul>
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

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.history-header h2 {
  margin: 0;
}

.btn-icon {
  background: #f1f5f9;
  color: #475569;
  border: none;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  padding: 8px 14px;
  border-radius: 8px;
  box-shadow: none;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-icon:hover {
  background: #e2e8f0;
}

.no-codes {
  color: #94a3b8;
  text-align: center;
  font-size: 0.9rem;
  padding: 24px 0;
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
  padding: 12px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.95rem;
}

.code-item:last-child {
  border-bottom: none;
}

.code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 700;
  word-break: break-all;
  color: #1e293b;
}

.code-date {
  font-size: 0.8rem;
  color: #64748b;
  white-space: nowrap;
}
</style>
