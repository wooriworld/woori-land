<template>
  <main class="map-page">
    <GameCanvas />
  </main>
</template>

<script setup lang="ts">
import GameCanvas from '@/components/GameCanvas.vue';
</script>

<style scoped>
.map-page {
  height: 100vh;
}
</style>
