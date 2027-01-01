<template>
  <div ref="container" class="game-canvas" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import type { Game } from 'phaser';
import { createGame } from '@/game/createGame';

const container = useTemplateRef<HTMLDivElement>('container');
let game: Game | undefined;

onMounted(() => {
  if (container.value) game = createGame(container.value);
});

onBeforeUnmount(() => {
  game?.destroy(true);
});
</script>

<style scoped>
.game-canvas {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}
</style>
