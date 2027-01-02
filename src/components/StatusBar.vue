<template>
  <div class="status-bar">
    <span v-if="user"
      >Playing as <b>{{ user }}</b></span
    >
    <button type="button" :aria-pressed="muted" @click="muted = !muted">
      {{ muted ? 'Sound on' : 'Sound off' }}
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** 조종하는 사람의 이름. 없으면 구경만 한다 */
  user: string | undefined;
}>();
const muted = defineModel<boolean>('muted', { required: true });
</script>

<style scoped>
.status-bar {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgb(30 24 22 / 85%);
  color: #f5ecd9;
  font-size: 13px;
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
</style>
