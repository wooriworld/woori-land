<template>
  <div class="game-canvas">
    <div ref="container" class="game" />
    <div v-if="menu" class="menu" role="menu" :style="{ left: menu.left, top: menu.top }">
      <button
        v-for="{ choice, label, selected } in menu.items"
        :key="choice"
        type="button"
        role="menuitem"
        :class="{ selected }"
        @click="choose(choice)"
      >
        {{ label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { Game } from 'phaser';
import { createGame } from '@/game/createGame';
import {
  CHOOSE,
  CONTROLLED,
  MENU,
  MUTED,
  type MenuChoice,
  type Menu,
  type MenuItem,
} from '@/game/home/HomeScene';

const props = defineProps<{
  /** 클릭으로 조종할 캐릭터의 ID. 없으면 모두 스스로 생활한다 */
  controlled: string | undefined;
  muted: boolean;
}>();

const container = useTemplateRef<HTMLDivElement>('container');
/** 상대 캐릭터나 옷장을 눌렀을 때 그 위에 띄우는 메뉴 */
const menu = ref<{ left: string; top: string; items: readonly MenuItem[] }>();
let game: Game | undefined;

function applyProps() {
  game?.registry.set({ [CONTROLLED]: props.controlled, [MUTED]: props.muted });
}

function placeMenu(position: Menu | undefined) {
  if (!position || !game || !container.value) {
    menu.value = undefined;
    return;
  }
  const canvas = game.canvas.getBoundingClientRect();
  const parent = container.value.getBoundingClientRect();
  menu.value = {
    items: position.items,
    // 가장자리에서도 메뉴가 잘리지 않게 한다
    left: `clamp(110px, ${canvas.left - parent.left + position.x * canvas.width}px, calc(100% - 110px))`,
    top: `${canvas.top - parent.top + position.y * canvas.height}px`,
  };
}

function choose(choice: MenuChoice) {
  game?.events.emit(CHOOSE, choice);
}

onMounted(() => {
  if (!container.value) return;
  game = createGame(container.value);
  game.events.on(MENU, placeMenu);
  applyProps();
});
watch(props, applyProps);

onBeforeUnmount(() => {
  game?.destroy(true);
});
</script>

<style scoped>
.game-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

.game {
  width: 100%;
  height: 100%;
}

.menu {
  position: absolute;
  display: flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid #8a7146;
  border-radius: 6px;
  background: rgb(30 24 22 / 90%);
  transform: translate(-50%, -100%);
}

.menu button {
  padding: 6px 10px;
  border: 0;
  border-radius: 4px;
  background: #5b4636;
  color: #f5ecd9;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
}

.menu button.selected {
  background: #8a7146;
}

.menu button:hover {
  background: #a8455a;
}
</style>
