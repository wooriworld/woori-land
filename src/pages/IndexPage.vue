<template>
  <main class="map-page">
    <GameCanvas :controlled="character?.id" :muted="muted" />
    <StatusBar v-model:muted="muted" :user="character?.user" />
    <a class="weather-credit" href="https://open-meteo.com/" target="_blank" rel="noopener">
      Weather data by Open-Meteo.com
    </a>
  </main>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import GameCanvas from '@/components/GameCanvas.vue';
import StatusBar from '@/components/StatusBar.vue';
import { findCharacter } from '@/game/player/characters';

const MUTED_KEY = 'woori-land:muted';

// 링크의 ?user= 로 조종할 캐릭터를 정한다. 없거나 모르는 이름이면 구경만 한다
const character = findCharacter(new URLSearchParams(location.search).get('user') ?? '');
// 새로고침해도 소리 설정이 이어진다
const muted = ref(localStorage.getItem(MUTED_KEY) === 'true');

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
