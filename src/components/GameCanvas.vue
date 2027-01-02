<template>
  <div ref="container" class="game-canvas" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import type { Game } from 'phaser';
import { createGame } from '@/game/createGame';
import { CONTROLLED, LOGIN_NEEDED, MUTED } from '@/game/home/HomeScene';

const props = defineProps<{
  /** 클릭으로 조종할 캐릭터의 ID. 없으면 모두 스스로 생활한다 */
  controlled: string | undefined;
  muted: boolean;
}>();
const emit = defineEmits<{ loginNeeded: [] }>();

const container = useTemplateRef<HTMLDivElement>('container');
let game: Game | undefined;

function applyProps() {
  game?.registry.set({ [CONTROLLED]: props.controlled, [MUTED]: props.muted });
}

onMounted(() => {
  if (!container.value) return;
  game = createGame(container.value);
  game.events.on(LOGIN_NEEDED, () => emit('loginNeeded'));
  applyProps();
});
watch(props, applyProps);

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
