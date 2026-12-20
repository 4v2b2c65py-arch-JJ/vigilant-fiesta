<script setup lang="ts">
import { computed, ref } from 'vue';
import { connection, models, settings } from '../store';

const emit = defineEmits<{
  (event: 'start', text: string): void;
  (event: 'settings'): void;
}>();

const prompt = ref('');
const suggestions = [
  'Explain what a black hole is, simply.',
  'Help me plan a build for tonight.',
  'Make a short, clever introduction about myself.',
  'Tell me a thought experiment about time.',
];

function autoGrow(event: Event): void {
  const element = event.target as HTMLTextAreaElement;
  element.style.height = 'auto';
  element.style.height = `${Math.min(element.scrollHeight, 180)}px`;
}

function send(): void {
  const value = prompt.value.trim();
  if (!value) return;
  prompt.value = '';
  emit('start', value);
}

function pick(value: string): void {
  prompt.value = value;
  send();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    send();
  }
}

const statusLabel = computed(() => {
  if (connection.value === 'offline') return 'model offline';
  if (connection.value === 'online') {
    return models.value.length
      ? `model online · ${models.value.length} model${models.value.length === 1 ? '' : 's'}`
      : 'model online';
  }
  return 'checking model…';
});

function openSettings(): void {
  emit('settings');
}
</script>

<template>
  <div class="landing">
    <header class="nav">
      <div class="brand">
        <div class="brand-mark">◈</div>
        <div class="brand-text">
          <div class="brand-name">KKQM SHADOW</div>
          <div class="brand-sub">true-js-map · chat</div>
        </div>
      </div>
      <div class="nav-actions">
        <span class="status-pill" :class="connection">
          <span class="dot"></span>
          {{ statusLabel }}
        </span>
        <button class="ghost" type="button" @click="openSettings">Settings</button>
      </div>
    </header>

    <main class="hero">
      <div class="orb"></div>
      <div class="hero-inner">
        <div class="eyebrow">No login · no queue · talks back</div>
        <h1>
          Ask anything.<br />
          <span>Hear it come alive.</span>
        </h1>
        <p class="lede">
          A quiet place to think out loud with a local model — then listen to the answer.
        </p>

        <form class="composer" @submit.prevent="send">
          <textarea
            v-model="prompt"
            rows="1"
            placeholder="Message KKQM Shadow…"
            @input="autoGrow"
            @keydown="onKeydown"
          ></textarea>
          <button class="send" type="submit" :disabled="!prompt.trim()" aria-label="Send message">
            Send
          </button>
        </form>

        <div class="suggestions">
          <button v-for="item in suggestions" :key="item" type="button" @click="pick(item)">
            {{ item }}
          </button>
        </div>

        <div class="meta">
          <span>Model: {{ settings.model }}</span>
          <span class="sep">·</span>
          <span class="endpoint">{{ settings.baseUrl }}</span>
        </div>
      </div>
    </main>

    <footer class="foot">
      <span>Built on True-JS-map · Babylon.js universe sandbox</span>
      <button type="button" class="link" @click="openSettings">Change model / voice</button>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  position: relative;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(900px 600px at 50% -10%, rgba(109, 94, 252, 0.22), transparent 60%),
    radial-gradient(700px 500px at 90% 110%, rgba(34, 211, 238, 0.14), transparent 60%),
    #07080c;
}

.nav {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 28px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: linear-gradient(140deg, #8b5cf6, #22d3ee);
  color: #08090d;
  font-size: 20px;
  font-weight: 900;
  box-shadow: 0 8px 28px rgba(139, 92, 246, 0.4);
}

.brand-name {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 1.2px;
}

.brand-sub {
  font-size: 11px;
  color: #8b93a7;
  letter-spacing: 0.4px;
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  font-size: 12px;
  color: #b9c0d2;
  white-space: nowrap;
}

.status-pill.online {
  color: #9be9c0;
  border-color: rgba(45, 212, 191, 0.35);
}

.status-pill.offline {
  color: #f0b3a8;
  border-color: rgba(248, 113, 113, 0.35);
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 10px currentColor;
}

.status-pill.online .dot {
  background: #34d399;
}

.status-pill.offline .dot {
  background: #f87171;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: #dbe1f0;
  border-radius: 999px;
  padding: 9px 16px;
  font-size: 13px;
  transition: 0.2s ease;
}

.ghost:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.24);
}

.hero {
  position: relative;
  flex: 1;
  display: grid;
  place-items: center;
  padding: 40px 24px 120px;
}

.orb {
  position: absolute;
  top: 42%;
  left: 50%;
  width: min(760px, 120vw);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  background:
    radial-gradient(circle at 35% 35%, rgba(139, 92, 246, 0.42), transparent 45%),
    radial-gradient(circle at 65% 65%, rgba(34, 211, 238, 0.24), transparent 50%);
  filter: blur(70px);
  opacity: 0.8;
  pointer-events: none;
  animation: breathe 9s ease-in-out infinite;
}

@keyframes breathe {
  0%,
  100% {
    transform: translate(-50%, -50%) scale(1);
  }
  50% {
    transform: translate(-50%, -50%) scale(1.08);
  }
}

.hero-inner {
  position: relative;
  z-index: 1;
  width: min(820px, 100%);
  text-align: center;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: #a8b0c6;
  font-size: 12px;
  letter-spacing: 0.4px;
  margin-bottom: 22px;
}

.eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22d3ee;
  box-shadow: 0 0 12px #22d3ee;
}

h1 {
  margin: 0 0 16px;
  font-size: clamp(38px, 6vw, 72px);
  line-height: 0.98;
  letter-spacing: -2.5px;
  font-weight: 850;
}

h1 span {
  background: linear-gradient(100deg, #a78bfa, #67e8f9 60%, #a7f3d0);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.lede {
  margin: 0 auto 30px;
  max-width: 540px;
  color: #9aa3b8;
  font-size: 16px;
  line-height: 1.6;
}

.composer {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  width: min(720px, 100%);
  margin: 0 auto;
  padding: 12px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 18, 28, 0.86);
  backdrop-filter: blur(20px);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  text-align: left;
}

.composer textarea {
  flex: 1;
  min-height: 44px;
  max-height: 180px;
  resize: none;
  border: 0;
  outline: 0;
  background: transparent;
  color: #eef1fa;
  font-size: 16px;
  line-height: 1.5;
  padding: 8px 6px;
}

.composer textarea::placeholder {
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
  box-shadow: 0 10px 30px rgba(109, 94, 252, 0.35);
  transition: transform 0.2s ease, opacity 0.2s ease;
  flex-shrink: 0;
}

.send:hover:not(:disabled) {
  transform: translateY(-1px);
}

.send:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin: 22px auto 0;
  max-width: 760px;
}

.suggestions button {
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: rgba(255, 255, 255, 0.035);
  color: #b7bfd1;
  border-radius: 999px;
  padding: 9px 14px;
  font-size: 12.5px;
  transition: 0.2s ease;
  text-align: left;
}

.suggestions button:hover {
  background: rgba(139, 92, 246, 0.16);
  border-color: rgba(167, 139, 250, 0.45);
  color: #eceffd;
}

.meta {
  margin-top: 26px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: #747d94;
}

.meta .endpoint {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #616a82;
}

.sep {
  color: #3f465c;
}

.foot {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 28px 24px;
  color: #626a80;
  font-size: 12px;
}

.foot .link {
  border: 0;
  background: none;
  color: #8b93ad;
  padding: 0;
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.foot .link:hover {
  color: #c7cce0;
}

@media (max-width: 640px) {
  .nav {
    padding: 16px;
  }

  .brand-sub,
  .status-pill {
    display: none;
  }

  .hero {
    padding-top: 24px;
  }

  .composer {
    flex-direction: column;
    align-items: stretch;
  }

  .send {
    width: 100%;
  }

  .foot {
    flex-direction: column;
    align-items: flex-start;
    padding: 14px 18px 22px;
  }
}
</style>
