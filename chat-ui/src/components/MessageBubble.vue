<script setup lang="ts">
import type { ChatMessage } from '../types';

const props = defineProps<{ message: ChatMessage }>();
const emit = defineEmits<{
  (event: 'speak', text: string): void;
}>();

const time = new Date(props.message.createdAt).toLocaleTimeString([], {
  hour: '2-digit',
  minute: '2-digit',
});
</script>

<template>
  <div class="row" :class="message.role">
    <div v-if="message.role === 'assistant'" class="avatar">◈</div>
    <div class="wrap">
      <div v-if="message.reasoning" class="reasoning">
        <details>
          <summary>Reasoning tokens</summary>
          <pre>{{ message.reasoning }}</pre>
        </details>
      </div>

      <div class="bubble" :class="{ pending: message.pending, error: Boolean(message.error) }">
        <span v-if="message.pending && !message.content" class="typing">
          <i></i><i></i><i></i>
        </span>
        <template v-else>{{ message.content }}</template>
        <span v-if="message.pending && message.content" class="cursor">▍</span>
        <div v-if="message.error" class="error">{{ message.error }}</div>
      </div>

      <div class="meta">
        <button
          v-if="message.role === 'assistant' && message.content"
          type="button"
          class="listen"
          @click="emit('speak', message.content)"
        >
          ♪ Listen
        </button>
        <span class="time">{{ time }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  gap: 12px;
  justify-content: flex-start;
  animation: rise 0.25s ease both;
}

.row.user {
  justify-content: flex-end;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: linear-gradient(140deg, rgba(139, 92, 246, 0.9), rgba(34, 211, 238, 0.9));
  color: #08090d;
  font-size: 16px;
  font-weight: 900;
  margin-top: 4px;
}

.wrap {
  max-width: min(760px, 86%);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.row.user .wrap {
  align-items: flex-end;
}

.bubble {
  padding: 12px 15px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.045);
  color: #e9edf7;
  font-size: 15px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.row.user .bubble {
  background: linear-gradient(140deg, rgba(139, 92, 246, 0.9), rgba(34, 211, 238, 0.82));
  color: #08090d;
  border: 0;
  border-bottom-right-radius: 5px;
  font-weight: 500;
}

.bubble.pending {
  min-height: 46px;
}

.bubble.error {
  border-color: rgba(248, 113, 113, 0.5);
  background: rgba(127, 29, 29, 0.35);
}

.reasoning {
  font-size: 12px;
}

.reasoning summary {
  cursor: pointer;
  color: #8b93ad;
  user-select: none;
}

.reasoning pre {
  margin: 8px 0 0;
  padding: 12px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #9aa3b8;
  font-size: 12px;
  line-height: 1.5;
  max-height: 260px;
  overflow: auto;
  white-space: pre-wrap;
}

.typing {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  height: 20px;
}

.typing i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #9aa3b8;
  display: inline-block;
  animation: blink 1.2s infinite ease-in-out;
}

.typing i:nth-child(2) {
  animation-delay: 0.15s;
}

.typing i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

.cursor {
  animation: blink 1s infinite;
}

.meta {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 4px;
}

.row.user .meta {
  justify-content: flex-end;
}

.listen {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: #9aa3b8;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11px;
  transition: 0.2s ease;
}

.listen:hover {
  color: #e5e9f5;
  border-color: rgba(255, 255, 255, 0.28);
}

.time {
  font-size: 11px;
  color: #5f677d;
}

.error {
  margin-top: 8px;
  color: #ffb4a8;
  font-size: 13px;
  white-space: pre-wrap;
}
</style>
