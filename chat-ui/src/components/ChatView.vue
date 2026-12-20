<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Composer from './Composer.vue';
import MessageBubble from './MessageBubble.vue';
import {
  activeConversation,
  activeId,
  connection,
  conversations,
  deleteConversation,
  isStreaming,
  selectConversation,
  sendUserText,
  settings,
  startNewChat,
  stopStreaming,
  streamError,
  updateSettings,
  refreshModels,
} from '../store';
import { speak } from '../tts';
import { meshPeers, meshOnline, usePeerModel, type MeshPeer } from '../mesh';

const emit = defineEmits<{
  (event: 'settings'): void;
  (event: 'land'): void;
}>();

const sidebarOpen = ref(false);
const scrollEl = ref<HTMLDivElement | null>(null);
const showMesh = ref(false);

const modelStatus = computed(() => {
  if (settings.meshMode) return `mesh · ${settings.meshDestination}`;
  if (connection.value === 'online') return 'model online';
  if (connection.value === 'offline') return 'model offline';
  return 'checking model…';
});

function usePeer(peer: MeshPeer): void {
  usePeerModel(peer);
  showMesh.value = false;
}

onMounted(() => {
});

const quick = [
  'What can you help me with?',
  'Explain it like I am new to this.',
  'Give me three ideas, then a recommendation.',
  'Ask me what I need before answering.',
];

const sorted = computed(() => [...conversations.value].sort((a, b) => b.updatedAt - a.updatedAt));
const messages = computed(() => activeConversation.value?.messages ?? []);

function send(text: string): void {
  void sendUserText(text);
}

function stop(): void {
  stopStreaming();
}

function newChat(): void {
  startNewChat();
  sidebarOpen.value = false;
}

function open(id: string): void {
  selectConversation(id);
  sidebarOpen.value = false;
}

function remove(id: string): void {
  if (window.confirm('Delete this conversation?')) deleteConversation(id);
}

function suggestion(text: string): void {
  void sendUserText(text);
}

function speakIt(text: string): void {
  speak(text, settings);
}

function clearError(): void {
  streamError.value = null;
}

function scrollToBottom(): void {
  nextTick(() => {
    if (scrollEl.value) scrollEl.value.scrollTop = scrollEl.value.scrollHeight;
  });
}

watch(
  () => messages.value.length,
  () => scrollToBottom(),
);

watch(
  () => messages.value[messages.value.length - 1]?.content,
  () => scrollToBottom(),
);

watch(activeId, () => {
  sidebarOpen.value = false;
  scrollToBottom();
});
</script>

<template>
  <div class="chat">
    <aside class="sidebar" :class="{ open: sidebarOpen }">
      <div class="sidebar-head">
        <div class="brand">
          <div class="brand-mark">◈</div>
          <div>
            <div class="brand-name">KKQM SHADOW</div>
            <div class="brand-sub">true-js-map</div>
          </div>
        </div>
        <button class="icon" type="button" aria-label="Close sidebar" @click="sidebarOpen = false">×</button>
      </div>

      <button class="new-chat" type="button" @click="newChat">+ New chat</button>

      <div class="convos">
        <button
          v-for="conversation in sorted"
          :key="conversation.id"
          type="button"
          class="convo"
          :class="{ active: conversation.id === activeId }"
          @click="open(conversation.id)"
        >
          <span class="convo-title">{{ conversation.title }}</span>
          <span class="convo-meta">{{ conversation.messages.length }}</span>
        </button>
        <div v-if="!sorted.length" class="empty-side">No chats yet.</div>
      </div>

      <div class="sidebar-foot">
        <button type="button" class="link" @click="$emit('land')">← Landing</button>
        <span class="model" :title="settings.baseUrl">{{ settings.model }}</span>
      </div>
    </aside>

    <div v-if="sidebarOpen" class="backdrop" @click="sidebarOpen = false"></div>

    <main class="main">
      <header class="topbar">
        <button class="icon menu" type="button" aria-label="Open sidebar" @click="sidebarOpen = true">☰</button>
        <div class="model-badge">
          <span class="dot" :class="connection"></span>
          <div class="model-text">
            <div class="model-name">{{ settings.model }}</div>
            <div class="model-status">{{ modelStatus }}</div>
          </div>
        </div>
        <div class="topbar-actions">
          <button class="ghost" type="button" @click="showMesh = !showMesh">
            Mesh{{ meshPeers.length ? ` (${meshPeers.length})` : '' }}
          </button>
          <button class="ghost" type="button" @click="$emit('settings')">Settings</button>
        </div>
      </header>

      <div v-if="showMesh" class="mesh-panel">
        <div class="mesh-head">
          <strong>Mesh models</strong>
          <span>{{ meshOnline ? 'relay online' : 'relay offline · start server/presence-relay.mjs' }}</span>
          <button type="button" @click="showMesh = false">×</button>
        </div>
        <div v-if="meshPeers.length === 0" class="mesh-empty">
          No peer universes yet. Open True-JS-map in another tab with the presence relay running and
          VITE_MODEL_URL / VITE_MODEL_ID set so it advertises its model and rendered range.
        </div>
        <ul>
          <li v-for="peer in meshPeers" :key="peer.instanceId">
            <div class="mesh-peer">
              <div>
                <strong>{{ peer.callsign }}</strong>
                <span>{{ peer.city }}{{ peer.country ? ', ' + peer.country : '' }} · range {{ Math.round(peer.range ?? 0) }}u · return {{ peer.returnIp ?? '—' }}</span>
                <span v-if="peer.probe">probe: {{ peer.probe }} · “{{ peer.phrase }}”</span>
              </div>
              <button v-if="peer.modelUrl && peer.modelId" type="button" class="mesh-use" @click="usePeer(peer)">
                Use {{ peer.modelId }}
              </button>
              <span v-else class="mesh-none">no model advertised</span>
            </div>
          </li>
        </ul>
        <div class="mesh-local">Local model: {{ settings.model }} @ {{ settings.baseUrl }}</div>
      </div>

      <div v-if="streamError" class="banner">
        <div class="banner-text">
          <strong>Could not complete the reply.</strong>
          <span>{{ streamError }}</span>
        </div>
        <button type="button" class="dismiss" @click="clearError">Dismiss</button>
      </div>

      <div ref="scrollEl" class="messages">
        <div v-if="!messages.length" class="welcome">
          <div class="welcome-mark">◈</div>
          <h2>Ready when you are.</h2>
          <p>No login, no setup. Send a message and KKQM Shadow will answer — and speak it.</p>
          <div class="quick">
            <button v-for="item in quick" :key="item" type="button" @click="suggestion(item)">
              {{ item }}
            </button>
          </div>
        </div>

        <div v-for="message in messages" :key="message.id" class="message-row">
          <MessageBubble :message="message" @speak="speakIt" />
        </div>
      </div>

      <div class="composer-wrap">
        <Composer :is-streaming="isStreaming" @send="send" @stop="stop" />
        <div class="hint">
          Enter to send · Shift+Enter for a new line · replies are spoken when enabled in Settings
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(900px 600px at 85% -10%, rgba(109, 94, 252, 0.14), transparent 60%),
    #07080c;
}

.sidebar {
  width: 264px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 14px;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(10, 12, 18, 0.9);
  backdrop-filter: blur(20px);
}

.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: linear-gradient(140deg, #8b5cf6, #22d3ee);
  color: #08090d;
  font-weight: 900;
}

.brand-name {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.9px;
}

.brand-sub {
  font-size: 10.5px;
  color: #747d94;
}

.icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #c8cee0;
  font-size: 18px;
  line-height: 1;
}

.icon:hover {
  background: rgba(255, 255, 255, 0.09);
}

.menu {
  display: none;
}

.new-chat {
  border: 1px solid rgba(167, 139, 250, 0.4);
  background: rgba(139, 92, 246, 0.16);
  color: #ddd6ff;
  border-radius: 12px;
  padding: 11px 12px;
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  transition: 0.2s ease;
}

.new-chat:hover {
  background: rgba(139, 92, 246, 0.28);
}

.convos {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
}

.convo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #a7aec0;
  border-radius: 10px;
  padding: 10px;
  text-align: left;
  font-size: 13px;
  transition: 0.15s ease;
}

.convo:hover {
  background: rgba(255, 255, 255, 0.05);
  color: #e6e9f4;
}

.convo.active {
  background: rgba(139, 92, 246, 0.16);
  border-color: rgba(167, 139, 250, 0.3);
  color: #eceffd;
}

.convo-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.convo-meta {
  font-size: 10.5px;
  color: #6b7388;
  flex-shrink: 0;
}

.empty-side {
  font-size: 12px;
  color: #626a80;
  padding: 10px;
}

.sidebar-foot {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding: 12px 6px 0;
}

.link {
  border: 0;
  background: none;
  color: #8b93ad;
  padding: 0;
  font-size: 12px;
  text-align: left;
}

.link:hover {
  color: #d7dbe8;
}

.model {
  font-size: 10.5px;
  color: #626a80;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.backdrop {
  display: none;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 22px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(7, 8, 12, 0.72);
  backdrop-filter: blur(18px);
}

.model-badge {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
  flex-shrink: 0;
}

.dot.online {
  background: #34d399;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.7);
}

.dot.offline {
  background: #f87171;
}

.model-text {
  min-width: 0;
}

.model-name {
  font-size: 13px;
  font-weight: 700;
  color: #dbe1f0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 46vw;
}

.model-status {
  font-size: 10.5px;
  color: #747d94;
}

.topbar-actions {
  margin-left: auto;
}

.ghost {
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: rgba(255, 255, 255, 0.04);
  color: #cfd5e6;
  border-radius: 999px;
  padding: 8px 15px;
  font-size: 12.5px;
  transition: 0.2s ease;
}

.ghost:hover {
  background: rgba(255, 255, 255, 0.09);
}

.banner {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin: 14px 20px 0;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(248, 113, 113, 0.35);
  background: rgba(127, 29, 29, 0.35);
  color: #ffd9d4;
  font-size: 12.5px;
}

.banner-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.banner-text strong {
  color: #ffb4a8;
}

.banner-text span {
  color: #f2b8b0;
  white-space: pre-wrap;
}

.mesh-panel {
  margin: 14px 20px 0;
  max-width: 980px;
  border-radius: 16px;
  border: 1px solid rgba(103, 232, 249, 0.28);
  background: rgba(10, 16, 24, 0.94);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.mesh-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 13px;
}

.mesh-head span {
  color: #7f889f;
  font-size: 11.5px;
}

.mesh-head button {
  margin-left: auto;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: #b9c0d2;
  border-radius: 8px;
  width: 28px;
  height: 28px;
}

.mesh-empty {
  padding: 14px 16px;
  font-size: 12px;
  color: #8b93ad;
  line-height: 1.5;
}

.mesh-panel ul {
  list-style: none;
  margin: 0;
  padding: 8px 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mesh-peer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
}

.mesh-peer > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.mesh-peer strong {
  font-size: 13px;
}

.mesh-peer span {
  font-size: 11px;
  color: #7f889f;
}

.mesh-use {
  border: 1px solid rgba(103, 232, 249, 0.4);
  background: rgba(34, 211, 238, 0.12);
  color: #b8f4ff;
  border-radius: 999px;
  padding: 7px 12px;
  font-size: 11.5px;
  white-space: nowrap;
}

.mesh-use:hover {
  background: rgba(34, 211, 238, 0.22);
}

.mesh-none {
  font-size: 11px;
  color: #6b7388;
  white-space: nowrap;
}

.mesh-local {
  padding: 10px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11px;
  color: #747d94;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.dismiss {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: #e6d6d3;
  border-radius: 999px;
  padding: 5px 11px;
  font-size: 11.5px;
  flex-shrink: 0;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 24px 20px 40px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.message-row {
  max-width: 980px;
  width: 100%;
  margin: 0 auto;
  width: 100%;
}

.welcome {
  margin: auto;
  text-align: center;
  max-width: 520px;
  padding: 30px 20px;
}

.welcome-mark {
  width: 58px;
  height: 58px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  margin: 0 auto 18px;
  font-size: 26px;
  color: #08090d;
  background: linear-gradient(140deg, #a78bfa, #67e8f9);
  box-shadow: 0 16px 50px rgba(109, 94, 252, 0.4);
}

.welcome h2 {
  margin: 0 0 8px;
  font-size: 24px;
  letter-spacing: -0.5px;
}

.welcome p {
  margin: 0 0 22px;
  color: #8b93ad;
  font-size: 14px;
  line-height: 1.6;
}

.quick {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.quick button {
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: rgba(255, 255, 255, 0.04);
  color: #b7bfd1;
  border-radius: 999px;
  padding: 9px 13px;
  font-size: 12.5px;
  transition: 0.2s ease;
}

.quick button:hover {
  background: rgba(139, 92, 246, 0.16);
  border-color: rgba(167, 139, 250, 0.4);
  color: #eceffd;
}

.composer-wrap {
  padding: 0 20px 18px;
}

.hint {
  text-align: center;
  font-size: 10.5px;
  color: #5f677d;
  padding: 8px 0 0;
}

@media (max-width: 900px) {
  .sidebar {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 30;
    transform: translateX(-102%);
    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
    box-shadow: 24px 0 60px rgba(0, 0, 0, 0.5);
  }

  .sidebar.open {
    transform: translateX(0);
  }

  .backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 20;
    background: rgba(0, 0, 0, 0.55);
  }

  .menu {
    display: inline-grid;
    place-items: center;
  }

  .model-name {
    max-width: 34vw;
  }
}
</style>
