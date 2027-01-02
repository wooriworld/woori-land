<template>
  <main class="map-page">
    <GameCanvas
      :controlled="session?.character"
      :muted="muted"
      @login-needed="loginBar?.remind()"
    />
    <LoginBar ref="loginBar" v-model:session="session" v-model:muted="muted" />
    <a class="weather-credit" href="https://open-meteo.com/" target="_blank" rel="noopener">
      Weather data by Open-Meteo.com
    </a>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref, useTemplateRef, watch } from 'vue';
import GameCanvas from '@/components/GameCanvas.vue';
import LoginBar from '@/components/LoginBar.vue';
import { authenticate, type Session } from '@/login';

const ID_KEY = 'woori-land:id';
const MUTED_KEY = 'woori-land:muted';

const loginBar = useTemplateRef('loginBar');
const session = ref<Session>();
// 새로고침해도 로그인과 소리 설정이 이어진다
const muted = ref(localStorage.getItem(MUTED_KEY) === 'true');

onMounted(async () => {
  const saved = localStorage.getItem(ID_KEY);
  if (!saved) return;
  try {
    // 그사이 지워진 ID 일 수 있으니 다시 확인한다
    const restored = await authenticate(saved);
    if (!restored) localStorage.removeItem(ID_KEY);
    else session.value ??= restored;
  } catch (error) {
    console.warn('로그인을 이어 가지 못했습니다', error);
  }
});
watch(session, (value) => {
  if (value) localStorage.setItem(ID_KEY, value.loginId);
  else localStorage.removeItem(ID_KEY);
});
watch(muted, (value) => localStorage.setItem(MUTED_KEY, String(value)));
</script>

<style scoped>
.map-page {
  position: relative;
  height: 100vh;
}

.weather-credit {
  position: absolute;
  bottom: 6px;
  left: 8px;
  color: #8a8a8a;
  font-size: 11px;
  text-decoration: none;
}
</style>
