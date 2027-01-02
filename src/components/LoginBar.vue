<template>
  <div class="login-bar">
    <template v-if="session">
      <span
        >Playing as <b>{{ session.loginId }}</b></span
      >
      <button type="button" @click="session = undefined">Logout</button>
    </template>
    <form v-else @submit.prevent="login">
      <input
        v-model="typed"
        aria-label="ID"
        placeholder="ID"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
        @input="message = ''"
      />
      <button type="submit" :disabled="checking">Login</button>
    </form>
    <button type="button" :aria-pressed="muted" @click="muted = !muted">
      {{ muted ? 'Sound on' : 'Sound off' }}
    </button>
    <p v-if="message && !session" role="status">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { authenticate, type Session } from '@/login';

const session = defineModel<Session | undefined>('session', { required: true });
const muted = defineModel<boolean>('muted', { required: true });

const typed = ref('');
const message = ref('');
const checking = ref(false);

async function login() {
  if (checking.value || !typed.value.trim()) return;
  checking.value = true;
  message.value = '';
  try {
    session.value = await authenticate(typed.value);
    if (session.value) typed.value = '';
    else message.value = 'ID not found';
  } catch (error) {
    console.warn('로그인하지 못했습니다', error);
    message.value = "Can't log in right now. Please try again later.";
  } finally {
    checking.value = false;
  }
}

defineExpose({
  /** 로그인하지 않고 집 안을 눌렀을 때 알려 준다 */
  remind() {
    message.value = 'Log in to move your character';
  },
});
</script>

<style scoped>
.login-bar {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  justify-content: flex-end;
  max-width: calc(100% - 16px);
  padding: 6px 8px;
  border-radius: 6px;
  background: rgb(30 24 22 / 85%);
  color: #f5ecd9;
  font-size: 13px;
}

form {
  display: flex;
  gap: 6px;
}

input {
  width: 110px;
  padding: 4px 8px;
  border: 1px solid #8a7146;
  border-radius: 4px;
  background: #fbf8ec;
  color: #3b2b24;
  /* iOS 가 입력할 때 화면을 확대하지 않는 크기 */
  font-size: 16px;
}

button {
  padding: 5px 10px;
  border: 1px solid #8a7146;
  border-radius: 4px;
  background: #5b4636;
  color: inherit;
  cursor: pointer;
}

button:hover {
  background: #735a45;
}

p {
  flex-basis: 100%;
  margin: 0;
  text-align: right;
}
</style>
