<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { fetchModels } from '../api';
import { getVoices } from '../tts';
import { models, modelsError, refreshModels, settings, updateSettings } from '../store';
import type { Settings } from '../types';

const emit = defineEmits<{
  (event: 'close'): void;
}>();

const form = reactive<Settings>({ ...settings });
const voices = ref<SpeechSynthesisVoice[]>([]);
const testState = ref<'idle' | 'testing' | 'ok' | 'error'>('idle');
const testMessage = ref('');

function loadVoices(): void {
  if (typeof speechSynthesis === 'undefined') return;
  voices.value = getVoices();
  speechSynthesis.onvoiceschanged = () => {
    voices.value = getVoices();
  };
}

function close(): void {
  emit('close');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close();
}

onMounted(() => {
  loadVoices();
  window.addEventListener('keydown', onKeydown);
  void refreshModels();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
});

function save(): void {
  updateSettings({ ...form });
  emit('close');
}

async function test(): Promise<void> {
  testState.value = 'testing';
  testMessage.value = '';
  try {
    const list = await fetchModels(form.baseUrl, form.apiKey);
    if (list.length > 0) {
      testState.value = 'ok';
      testMessage.value = `Connected — ${list.length} model${list.length === 1 ? '' : 's'} found.`;
    } else {
      testState.value = 'error';
      testMessage.value = 'Connected, but the server returned no models.';
    }
  } catch (error) {
    testState.value = 'error';
    testMessage.value = error instanceof Error ? error.message : String(error);
  }
}
</script>

<template>
  <div class="overlay" @click.self="close">
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="head">
        <div>
          <div class="eyebrow">KKQM Shadow</div>
          <h2 id="settings-title">Model & voice</h2>
        </div>
        <button class="icon" type="button" aria-label="Close settings" @click="close">×</button>
      </div>

      <div class="body">
        <label class="block">
          API base URL
          <input v-model="form.baseUrl" type="text" placeholder="http://127.0.0.1:8081/v1" />
        </label>

        <label class="block">
          Model
          <input v-model="form.model" type="text" list="model-options" placeholder="model id" />
          <datalist id="model-options">
            <option v-for="item in models" :key="item" :value="item" />
          </datalist>
        </label>

        <div class="helper">
          <span v-if="models.length === 0 && !modelsError">Loading models…</span>
          <span v-else-if="modelsError">{{ modelsError }}</span>
          <span v-else>{{ models.length }} model{{ models.length === 1 ? '' : 's' }} available.</span>
        </div>

        <label class="block">
          API key
          <span class="optional">optional</span>
          <input v-model="form.apiKey" type="password" placeholder="Leave empty for local models" />
        </label>

        <div class="grid">
          <label class="block">
            Temperature
            <span class="value">{{ form.temperature }}</span>
            <input v-model.number="form.temperature" type="range" min="0" max="2" step="0.05" />
          </label>

          <label class="block">
            Max tokens
            <span class="value">{{ form.maxTokens }}</span>
            <input v-model.number="form.maxTokens" type="number" min="1" max="8192" step="1" />
          </label>
        </div>

        <label class="check">
          <input v-model="form.speak" type="checkbox" />
          <span>
            Speak replies aloud
            <small>Uses the browser's built-in text-to-speech.</small>
          </span>
        </label>

        <label class="check">
          <input v-model="form.meshMode" type="checkbox" />
          <span>
            Mesh / radio mode
            <small>Send messages to a sector channel ({{ form.meshDestination }}) instead of the LLM API. Replies return over the same channel.</small>
          </span>
        </label>

        <label class="block">
          Mesh destination channel
          <input v-model="form.meshDestination" type="text" placeholder="bh-1" />
          <small>e.g. bh-1 through bh-12, or sector-1 through sector-12</small>
        </label>

        <div class="grid">
          <label class="block span-two">
            Voice
            <select v-model="form.voiceURI">
              <option value="">System default</option>
              <option v-for="voice in voices" :key="voice.voiceURI" :value="voice.voiceURI">
                {{ voice.name }} ({{ voice.lang }})
              </option>
            </select>
          </label>

          <label class="block">
            Rate
            <span class="value">{{ form.rate.toFixed(2) }}</span>
            <input v-model.number="form.rate" type="range" min="0.5" max="2" step="0.05" />
          </label>

          <label class="block">
            Pitch
            <span class="value">{{ form.pitch.toFixed(2) }}</span>
            <input v-model.number="form.pitch" type="range" min="0" max="2" step="0.05" />
          </label>

          <label class="block">
            Volume
            <span class="value">{{ form.volume.toFixed(2) }}</span>
            <input v-model.number="form.volume" type="range" min="0" max="1" step="0.05" />
          </label>
        </div>

        <div class="test">
          <button class="secondary" type="button" :disabled="testState === 'testing'" @click="test">
            {{ testState === 'testing' ? 'Testing…' : 'Test connection' }}
          </button>
          <span v-if="testMessage" :class="testState">{{ testMessage }}</span>
        </div>
      </div>

      <div class="foot">
        <button class="secondary" type="button" @click="close">Cancel</button>
        <button class="primary" type="button" @click="save">Save settings</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(3, 4, 8, 0.68);
  backdrop-filter: blur(8px);
}

.modal {
  width: min(700px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: #0c0f17;
  box-shadow: 0 40px 120px rgba(0, 0, 0, 0.65);
  color: #e7ebf5;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 24px 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.eyebrow {
  font-size: 10.5px;
  letter-spacing: 1.4px;
  text-transform: uppercase;
  color: #8b93ad;
  margin-bottom: 4px;
}

.head h2 {
  margin: 0;
  font-size: 22px;
  letter-spacing: -0.4px;
}

.icon {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: rgba(255, 255, 255, 0.04);
  color: #cfd5e6;
  font-size: 20px;
  line-height: 1;
}

.icon:hover {
  background: rgba(255, 255, 255, 0.09);
}

.body {
  padding: 20px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 12.5px;
  color: #b3bad0;
}

.block > input,
.block > select {
  width: 100%;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.045);
  color: #e7ebf5;
  padding: 11px 13px;
  font-size: 13.5px;
  outline: none;
}

.block > input:focus,
.block > select:focus {
  border-color: rgba(167, 139, 250, 0.65);
  box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.16);
}

.block > input::placeholder {
  color: #626a80;
}

.optional {
  color: #6b7388;
  font-size: 11px;
}

.helper {
  font-size: 11.5px;
  color: #7b8399;
  margin-top: -6px;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.span-two {
  grid-column: 1 / -1;
}

.value {
  color: #c9b8ff;
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
}

input[type='range'] {
  width: 100%;
  accent-color: #a78bfa;
}

input[type='number'] {
  -moz-appearance: textfield;
}

input[type='number']::-webkit-outer-spin-button,
input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  color: #cfd5e6;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
}

.check input {
  margin-top: 3px;
  accent-color: #a78bfa;
}

.check small {
  display: block;
  color: #7b8399;
  font-size: 11px;
  margin-top: 3px;
}

.test {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.test span {
  font-size: 12px;
}

.test span.ok {
  color: #9be9c0;
}

.test span.error {
  color: #ffb4a8;
}

.test span.idle {
  color: #8b93ad;
}

.secondary,
.primary {
  border-radius: 11px;
  padding: 11px 18px;
  font-size: 13px;
  font-weight: 650;
  transition: 0.2s ease;
}

.secondary {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.045);
  color: #dbe1f0;
}

.secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.09);
}

.secondary:disabled {
  opacity: 0.55;
  cursor: wait;
}

.primary {
  border: 0;
  background: linear-gradient(140deg, #c4b5fd, #67e8f9);
  color: #08090d;
  box-shadow: 0 10px 30px rgba(109, 94, 252, 0.3);
}

.primary:hover {
  filter: brightness(1.05);
}

.foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 18px 24px 22px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  position: sticky;
  bottom: 0;
  background: #0c0f17;
}

@media (max-width: 560px) {
  .grid {
    grid-template-columns: 1fr;
  }

  .span-two {
    grid-column: auto;
  }

  .head,
  .body,
  .foot {
    padding-left: 18px;
    padding-right: 18px;
  }
}
</style>
