<template>
  <main class="map-page">
    <GameCanvas />
    <a class="weather-credit" href="https://open-meteo.com/" target="_blank" rel="noopener">
      Weather data by Open-Meteo.com
    </a>
  </main>
</template>

<script setup lang="ts">
import GameCanvas from '@/components/GameCanvas.vue';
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
