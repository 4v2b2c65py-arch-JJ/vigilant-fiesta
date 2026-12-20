<script setup lang="ts">
import { onMounted, ref } from 'vue';
import ChatView from './components/ChatView.vue';
import LandingView from './components/LandingView.vue';
import SettingsModal from './components/SettingsModal.vue';
import {
  activeId,
  conversations,
  refreshModels,
  sendUserText,
  startNewChat,
} from './store';
import {
  startMesh,
  stopMesh,
  meshPeers,
  meshOnline,
  sectorPeers,
  allSectors,
  peersBySector,
  getSectorCache,
  usePeerModel,
} from './mesh';

const view = ref<'landing' | 'chat'>('landing');
const settingsOpen = ref(false);
const meshOpen = ref(false);

onMounted(() => {
  void refreshModels();
  startMesh();
  if (!activeId.value && conversations.value.length > 0) {
    activeId.value = conversations.value[0].id;
  }
});

async function startChat(text: string): Promise<void> {
  view.value = 'chat';
  startNewChat();
  if (text.trim()) await sendUserText(text);
}

function adopt(peer: ReturnType<typeof getSectorCache>): void {
  if (!peer) return;
  usePeerModel(peer);
  meshOpen.value = false;
}
</script>

<template>
  <LandingView v-if="view === 'landing'" @start="startChat" @settings="settingsOpen = true" />
  <ChatView v-else @settings="settingsOpen = true" @land="view = 'landing'" />
  <SettingsModal v-if="settingsOpen" @close="settingsOpen = false" />

  <div v-if="meshOnline" class="mesh-panel" :class="{ open: meshOpen }">
    <button @click="meshOpen = !meshOpen" class="mesh-toggle">
      {{ meshOpen ? 'Hide' : 'Show' }} mesh ({{ meshPeers.length }} peers)
    </button>
    <div v-if="meshOpen" class="mesh-body">
      <div class="mesh-sectors" v-for="sector in allSectors()" :key="sector">
        <div class="mesh-sector-header">Sector {{ sector }}</div>
        <div class="mesh-sector-list">
          <div
            v-for="peer in peersBySector(sector)"
            :key="peer.instanceId"
            class="mesh-peer"
          >
            <div class="mesh-peer-callsign">{{ peer.callsign }}</div>
            <div class="mesh-peer-model">{{ peer.modelId }} @ {{ peer.modelUrl }}</div>
            <button
              v-if="peer.modelId && peer.modelUrl"
              class="mesh-adopt"
              @click="usePeerModel(peer)"
            >
              Use this model
            </button>
          </div>
          <div v-if="peersBySector(sector).length === 0" class="mesh-empty">
            Cached: {{ getSectorCache(sector)?.modelId ?? 'none' }}
            <button
              v-if="getSectorCache(sector)?.modelId"
              class="mesh-adopt mesh-adopt-cached"
              @click="adopt(getSectorCache(sector))"
            >
              Restore cached
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mesh-panel {
  position: fixed;
  right: 10px;
  bottom: 10px;
  width: 320px;
  font: 12px/1.4 system-ui, sans-serif;
  z-index: 50;
}
.mesh-toggle {
  width: 100%;
  padding: 6px 10px;
  background: #1f2937;
  color: #e5e7eb;
  border: 1px solid #374151;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
}
.mesh-body {
  margin-top: 6px;
  background: #111827;
  border: 1px solid #374151;
  border-radius: 6px;
  color: #e5e7eb;
  max-height: 300px;
  overflow: auto;
}
.mesh-sector-header {
  padding: 6px 10px;
  border-bottom: 1px solid #374151;
  font-weight: 600;
  color: #93c5fd;
}
.mesh-sector-list {
  padding: 4px 8px;
}
.mesh-peer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 6px;
  border-bottom: 1px solid #1f2937;
}
.mesh-peer-callsign {
  font-weight: 600;
  color: #cbd5e1;
}
.mesh-peer-model {
  font-size: 11px;
  color: #9ca3af;
  word-break: break-all;
}
.mesh-adopt {
  font-size: 11px;
  padding: 2px 6px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.mesh-adopt-cached {
  background: #475569;
}
.mesh-empty {
  font-size: 11px;
  color: #6b7280;
  padding: 4px 6px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
