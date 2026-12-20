<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{ isStreaming: boolean }>();
const emit = defineEmits<{
  (event: 'send', text: string): void;
  (event: 'stop'): void;
}>();

const text = ref('');
const textarea = ref<HTMLTextAreaElement | null>(null);

function grow(): void {
  const element = textarea.value;
  if (!element) return;
  element.style.height = 'auto';
  element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
}

watch(text, grow);

function submit(): void {
  if (props.isStreaming) {
    emit('stop');
    return;
  }
  const value = text.value.trim();
  if (!value) return;
  emit('send', value);
  text.value = '';
  void nextTick(grow);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    submit();
  }
}
</script>

<template>
  <form class="composer" @submit.prevent="submit">
    <div class="inner">
      <textarea
        ref="textarea"
        v-model="text"
        rows="1"
        :placeholder="isStreaming ? 'Answering…' : 'Message KKQM Shadow…'"
        @input="grow"
        @keydown="onKeydown"
      ></textarea>
      <button class="send" type="submit" :disabled="!isStreaming && !text.trim()">
        {{ isStreaming ? 'Stop' : 'Send' }}
      </button>
    </div>
    <div class="hint">
      Enter to send · Shift+Enter for a new line · voice output is a local browser setting
    </div>
  </form>
</template>

<style scoped>
.composer {
  width: min(880px, 100%);
  margin: 0 auto;
  padding: 12px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 18, 28, 0.9);
  backdrop-filter: blur(20px);
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.07);
}

.inner {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

textarea {
  flex: 1;
  min-height: 44px;
  max-height: 200px;
  resize: none;
  border: 0;
  outline: 0;
  background: transparent;
  color: #eef1fa;
  font-size: 16px;
  line-height: 1.5;
  padding: 8px 6px;
}

textarea::placeholder {
  color: #717991;
}

.send {
  border: 0;
  border-radius: 13px;
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 700;
  color: #08090d;
  background: linear-gradient(140deg, #c4b5fd, #67e8f9);
  box-shadow: 0 10px 30px rgba(109, 94, 252, 0.32);
  transition: transform 0.2s ease, opacity 0.2s ease;
  flex-shrink: 0;
  min-width: 92px;
}

.send:hover:not(:disabled) {
  transform: translateY(-1px);
}

.send:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}

.hint {
  text-align: center;
  font-size: 11px;
  color: #6a7288;
  padding: 8px 4px 2px;
}

@media (max-width: 640px) {
  .inner {
    flex-direction: column;
    align-items: stretch;
  }

  .send {
    width: 100%;
  }
}
</style>
