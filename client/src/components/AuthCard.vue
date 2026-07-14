<script setup>
import { ref } from 'vue';

const emit = defineEmits(['login-success']);

const authMode = ref("login"); // 'login' | 'register'
const loginCpf = ref("");
const loginPassword = ref("");
const registerUsername = ref("");
const registerCpf = ref("");
const registerPassword = ref("");
const registerConfirmPassword = ref("");
const showPassword = ref(false);
const authError = ref("");
const loading = ref(false);

// CPF validation helper
function validateCPF(cpf) {
  const cleanCPF = cpf.replace(/\D/g, "");
  if (cleanCPF.length !== 11 || /^(\d)\1{10}$/.test(cleanCPF)) {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cleanCPF.charAt(9))) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cleanCPF.charAt(10))) return false;

  return true;
}

// CPF input formatter
function formatCpfInput(fieldName) {
  let val = fieldName === 'loginCpf' ? loginCpf.value : registerCpf.value;
  val = val.replace(/\D/g, "");
  val = val.slice(0, 11);
  if (val.length > 9) {
    val = `${val.slice(0, 3)}.${val.slice(3, 6)}.${val.slice(6, 9)}-${val.slice(9)}`;
  } else if (val.length > 6) {
    val = `${val.slice(0, 3)}.${val.slice(3, 6)}.${val.slice(6)}`;
  } else if (val.length > 3) {
    val = `${val.slice(0, 3)}.${val.slice(3)}`;
  }
  
  if (fieldName === 'loginCpf') {
    loginCpf.value = val;
  } else {
    registerCpf.value = val;
  }
}

// Switch between Login and Register modes
function switchAuthMode(mode) {
  authMode.value = mode;
  authError.value = "";
  showPassword.value = false;
}

// Handle User Registration
async function handleRegister() {
  authError.value = "";
  
  const username = registerUsername.value.trim();
  const cpf = registerCpf.value.replace(/\D/g, "");
  const password = registerPassword.value;
  const confirmPassword = registerConfirmPassword.value;
  
  if (!username) {
    authError.value = "Por favor, informe seu nome completo.";
    return;
  }
  if (!cpf) {
    authError.value = "Por favor, informe seu CPF.";
    return;
  }
  if (!validateCPF(cpf)) {
    authError.value = "O CPF informado é inválido.";
    return;
  }
  if (!password) {
    authError.value = "Por favor, defina uma senha.";
    return;
  }
  if (password.length < 6) {
    authError.value = "A senha deve ter pelo menos 6 caracteres.";
    return;
  }
  if (password !== confirmPassword) {
    authError.value = "As senhas não coincidem.";
    return;
  }
  
  loading.value = true;
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, cpf, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Erro ao criar conta.");
    }
    
    emit('login-success', data.username);
    
    // Clear inputs
    registerUsername.value = "";
    registerCpf.value = "";
    registerPassword.value = "";
    registerConfirmPassword.value = "";
  } catch (err) {
    authError.value = err.message;
  } finally {
    loading.value = false;
  }
}

// Handle User Login
async function handleLogin() {
  authError.value = "";
  
  const cpf = loginCpf.value.replace(/\D/g, "");
  const password = loginPassword.value;
  
  if (!cpf) {
    authError.value = "Por favor, informe seu CPF.";
    return;
  }
  if (!validateCPF(cpf)) {
    authError.value = "O CPF informado é inválido.";
    return;
  }
  if (!password) {
    authError.value = "Por favor, informe sua senha.";
    return;
  }
  
  loading.value = true;
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cpf, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "CPF ou senha incorretos.");
    }
    
    emit('login-success', data.username);
    
    // Clear inputs
    loginCpf.value = "";
    loginPassword.value = "";
  } catch (err) {
    authError.value = err.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-section">
    <!-- Login Card -->
    <div v-if="authMode === 'login'" class="card auth-card animate-fade-in">
      <h2>Acesse sua conta</h2>
      <p class="card-desc">Informe seu CPF e senha para gerenciar seus códigos da promoção.</p>
      
      <div class="form-group-vertical">
        <label class="form-label" for="login-cpf">CPF</label>
        <input
          id="login-cpf"
          v-model="loginCpf"
          type="text"
          class="form-input"
          placeholder="000.000.000-00"
          @input="formatCpfInput('loginCpf')"
          @keyup.enter="handleLogin"
        />
      </div>

      <div class="form-group-vertical">
        <label class="form-label" for="login-password">Senha</label>
        <div class="password-input-wrapper">
          <input
            id="login-password"
            v-model="loginPassword"
            :type="showPassword ? 'text' : 'password'"
            class="form-input password-input"
            placeholder="Sua senha"
            @keyup.enter="handleLogin"
          />
          <button class="btn-toggle-password" type="button" @click="showPassword = !showPassword" tabindex="-1">
            {{ showPassword ? 'Ocultar' : 'Mostrar' }}
          </button>
        </div>
      </div>

      <div v-if="authError" class="alert alert-danger">
        {{ authError }}
      </div>

      <button class="btn-primary btn-submit" :disabled="loading" @click="handleLogin">
        <span v-if="loading">Entrando...</span>
        <span v-else>Entrar</span>
      </button>

      <div class="auth-switch">
        <span>Não possui cadastro?</span>
        <button class="btn-link" type="button" @click="switchAuthMode('register')">Cadastre-se</button>
      </div>
    </div>

    <!-- Register Card -->
    <div v-else class="card auth-card animate-fade-in">
      <h2>Crie sua conta</h2>
      <p class="card-desc">Cadastre seus dados para participar da promoção dos biscoitos Marca X.</p>

      <div class="form-group-vertical">
        <label class="form-label" for="reg-username">Nome Completo</label>
        <input
          id="reg-username"
          v-model="registerUsername"
          type="text"
          class="form-input"
          placeholder="Ex: João Silva"
        />
      </div>

      <div class="form-group-vertical">
        <label class="form-label" for="reg-cpf">CPF</label>
        <input
          id="reg-cpf"
          v-model="registerCpf"
          type="text"
          class="form-input"
          placeholder="000.000.000-00"
          @input="formatCpfInput('registerCpf')"
        />
      </div>

      <div class="form-group-vertical">
        <label class="form-label" for="reg-password">Senha</label>
        <div class="password-input-wrapper">
          <input
            id="reg-password"
            v-model="registerPassword"
            :type="showPassword ? 'text' : 'password'"
            class="form-input password-input"
            placeholder="Mínimo 6 caracteres"
          />
          <button class="btn-toggle-password" type="button" @click="showPassword = !showPassword" tabindex="-1">
            {{ showPassword ? 'Ocultar' : 'Mostrar' }}
          </button>
        </div>
      </div>

      <div class="form-group-vertical">
        <label class="form-label" for="reg-confirm-password">Confirmar Senha</label>
        <input
          id="reg-confirm-password"
          v-model="registerConfirmPassword"
          :type="showPassword ? 'text' : 'password'"
          class="form-input"
          placeholder="Repita sua senha"
          @keyup.enter="handleRegister"
        />
      </div>

      <div v-if="authError" class="alert alert-danger">
        {{ authError }}
      </div>

      <button class="btn-primary btn-submit" :disabled="loading" @click="handleRegister">
        <span v-if="loading">Cadastrando...</span>
        <span v-else>Cadastrar</span>
      </button>

      <div class="auth-switch">
        <span>Já tem cadastro?</span>
        <button class="btn-link" type="button" @click="switchAuthMode('login')">Faça login</button>
      </div>
    </div>
  </div>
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

.auth-card {
  box-shadow: 0 20px 25px -5px rgba(185, 28, 28, 0.05), 0 10px 10px -5px rgba(185, 28, 28, 0.02);
  border: 1px solid rgba(185, 28, 28, 0.08);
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

.form-group-vertical {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  text-align: left;
}

.form-label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.form-input {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  font-size: 0.95rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
  color: #0f172a;
}

.form-input:focus {
  border-color: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.15);
}

.password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.password-input {
  padding-right: 75px;
}

.btn-toggle-password {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.2s;
}

.btn-toggle-password:hover {
  color: #b91c1c;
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

button:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 10px 15px -3px rgba(185, 28, 28, 0.3), 0 4px 6px -2px rgba(185, 28, 28, 0.15);
}

button:active:not(:disabled) {
  transform: translateY(0);
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-submit {
  width: 100%;
  margin-top: 8px;
}

.btn-link {
  background: none;
  color: #b91c1c;
  padding: 0;
  border-radius: 0;
  font-weight: 700;
  box-shadow: none;
  display: inline;
  font-size: 0.9rem;
  transition: none;
}

.btn-link:hover {
  color: #ef4444;
  background: none;
  transform: none;
  box-shadow: none;
  text-decoration: underline;
}

.auth-switch {
  text-align: center;
  margin-top: 20px;
  font-size: 0.9rem;
  color: #64748b;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}

.alert {
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 10px;
  font-size: 0.875rem;
  line-height: 1.4;
  text-align: left;
}

.alert-danger {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

.animate-fade-in {
  animation: fadeIn 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
</style>
