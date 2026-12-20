import { ref, watch } from 'vue';
import { settings, updateSettings, refreshModels } from './store';

export interface MeshPeer {
  callsign: string;
  instanceId: string;
  city: string;
  country: string;
  x: number;
  z: number;
  ts: number;
  range?: number;
  modelUrl?: string;
  modelId?: string;
  probe?: string;
  phrase?: string;
  returnIp?: string;
  sector?: number;
  fresh: boolean;
}

export interface MeshMessage {
  type: 'mesh-msg';
  channel: string;           // destination sector channel, e.g. 'bh-3' or 'sector-7'
  from: string;              // sender callsign
  content: string;
  ts: number;
  replyTo?: string;          // set when this message is a response to another
}

export const meshPeers = ref<MeshPeer[]>([]);
export const meshOnline = ref(false);
export const sectorPeers = ref<Map<number, MeshPeer[]>>(new Map());
export const sectorModelCache = ref<Map<number, MeshPeer>>(new Map());

// Per-channel subscribers and pending request/response promises.
const channelSubs = new Map<string, Set<(msg: MeshMessage) => void>>();
const pendingRequests = new Map<string, { resolve: (content: string) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }>();

const CHANNEL = 'rj-mesh-presence';
const BEAT_MS = 2000;
const EXPIRE_MS = 6000;

const instanceId =
  (localStorage.getItem('kkqm-mesh-instance') as string | null) ??
  (() => {
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('kkqm-mesh-instance', id);
    return id;
  })();

const myCallsign =
  (localStorage.getItem('kkqm-mesh-callsign') as string | null) ??
  (() => {
    const callsign = `NODE-${Math.floor(Math.random() * 65536).toString(36).toUpperCase()}`;
    localStorage.setItem('kkqm-mesh-callsign', callsign);
    return callsign;
  })();

const env = (import.meta as unknown as { env?: Record<string, string> }).env;
const wsUrl = env?.VITE_PRESENCE_WS_URL ?? 'ws://127.0.0.1:8791';
const range = Number(env?.VITE_MESH_RANGE ?? 25000);
const probe = 'i am recovery atomic';
const phrases = ['i am atomic', 'i am atomic, here', 'atomic probe', 'probe from this node'];
let beatIndex = 0;

let socket: WebSocket | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function advertiseUrl(): string {
  const base = settings.baseUrl.trim();
  if (!base) return '';
  return base.startsWith('/') ? new URL(base, window.location.origin).toString() : base;
}

function sendBeacon(): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  const beacon = {
    callsign: myCallsign,
    instanceId,
    city: '',
    country: '',
    x: 0,
    z: 0,
    ts: Date.now(),
    range,
    modelUrl: advertiseUrl(),
    modelId: settings.model,
    probe,
    phrase: phrases[beatIndex++ % phrases.length],
  };
  try {
    socket.send(JSON.stringify(beacon));
  } catch {
    // socket dropped; next beat retries
  }
}

function prune(): void {
  const now = Date.now();
  const before = meshPeers.value.length;
  meshPeers.value = meshPeers.value.filter((peer) => now - peer.ts <= EXPIRE_MS);
  if (meshPeers.value.length !== before) meshPeers.value = [...meshPeers.value];
}

export function startMesh(): void {
  if (socket) return;
  try {
    socket = new WebSocket(wsUrl);
  } catch {
    meshOnline.value = false;
    return;
  }
  socket.onopen = () => {
    meshOnline.value = true;
    sendBeacon();
  };
  socket.onmessage = (event) => {
    try {
      const raw = JSON.parse(String(event.data));

      // Mesh channel message (radio/comms style): route to subscribers and pending requests.
      if (raw && raw.type === 'mesh-msg') {
        const msg = raw as MeshMessage;
        if (!msg.channel || !msg.content) return;

        // Deliver to channel subscribers.
        const subs = channelSubs.get(msg.channel);
        if (subs) {
          for (const cb of [...subs]) {
            try { cb(msg); } catch { /* ignore subscriber errors */ }
          }
        }

        // Resolve a pending request if this is a reply to one.
        if (msg.replyTo) {
          const pending = pendingRequests.get(msg.replyTo);
          if (pending) {
            clearTimeout(pending.timer);
            pendingRequests.delete(msg.replyTo);
            pending.resolve(msg.content);
          }
        }
        return;
      }

      // Otherwise treat as a presence beacon.
      const beacon = raw as MeshPeer;
      if (!beacon || !beacon.instanceId || beacon.instanceId === instanceId) return;
      const peer: MeshPeer = { ...beacon, fresh: true };
      meshPeers.value = [
        ...meshPeers.value.filter((p) => p.instanceId !== beacon.instanceId),
        peer,
      ];
      if (meshPeers.value.length > 200) meshPeers.value = meshPeers.value.slice(-200);

      // Index peers by sector and remember the latest model each sector offers.
      const sector = typeof peer.sector === 'number' && peer.sector > 0 ? peer.sector : 0;
      const bySector = new Map<number, MeshPeer[]>(sectorPeers.value);
      const list = [...(bySector.get(sector) ?? []).filter((p) => p.instanceId !== peer.instanceId), peer];
      bySector.set(sector, list);
      sectorPeers.value = bySector;

      if (peer.modelId && peer.modelUrl) {
        sectorModelCache.value.set(sector, peer);
        try {
          localStorage.setItem(
            `kkqm-sector-cache-${sector}`,
            JSON.stringify({ modelId: peer.modelId, modelUrl: peer.modelUrl, callsign: peer.callsign, ts: Date.now() }),
          );
        } catch {
          // storage unavailable; ignore
        }
      }
    } catch {
      // ignore malformed message
    }
  };
  socket.onclose = () => {
    meshOnline.value = false;
    socket = null;
    if (timer) clearInterval(timer);
    timer = null;
  };
  socket.onerror = () => {
    meshOnline.value = false;
  };
  timer = setInterval(() => {
    sendBeacon();
    prune();
  }, BEAT_MS);
  prune();
  loadSectorCache();

  // Re-advertise when settings change (after mesh is started, avoiding circular import at module load).
  const settingsWatcher = watch(
    () => `${settings.baseUrl}\u0000${settings.model}`,
    () => sendBeacon(),
  );
  (startMesh as any)._settingsWatcher = settingsWatcher;
}

export function stopMesh(): void {
  const watcher = (startMesh as any)._settingsWatcher;
  if (watcher) watcher();
  if (timer) clearInterval(timer);
  timer = null;
  socket?.close();
  socket = null;
  meshOnline.value = false;
  meshPeers.value = [];
}

export function usePeerModel(peer: MeshPeer): void {
  if (!peer.modelUrl || !peer.modelId) return;
  updateSettings({ baseUrl: peer.modelUrl, model: peer.modelId });
  void refreshModels();
}

export function peersBySector(sector: number): MeshPeer[] {
  return [...(sectorPeers.value.get(sector) ?? [])];
}

export function allSectors(): number[] {
  return [...sectorPeers.value.keys()].sort((a, b) => a - b);
}

export function getSectorCache(sector: number): MeshPeer | null {
  return (sectorModelCache.value.get(sector) ?? null) || null;
}

export function loadSectorCache(): void {
  try {
    for (let sector = 1; sector <= 12; sector++) {
      const raw = localStorage.getItem(`kkqm-sector-cache-${sector}`);
      if (!raw) continue;
      const cached = JSON.parse(raw) as { modelId?: string; modelUrl?: string; callsign?: string; ts?: number };
      if (!cached.modelId || !cached.modelUrl) continue;
      sectorModelCache.value.set(sector, {
        callsign: cached.callsign ?? '',
        instanceId: '',
        city: '',
        country: '',
        x: 0,
        z: 0,
        ts: cached.ts ?? 0,
        modelId: cached.modelId,
        modelUrl: cached.modelUrl,
        sector,
        fresh: false,
      });
    }
  } catch {
    // ignore
  }
}

// --- Radio/comms channel layer ---

function sendMeshMessage(msg: Omit<MeshMessage, 'type'>): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(JSON.stringify({ type: 'mesh-msg', ...msg }));
  } catch {
    // socket dropped; message dropped
  }
}

export function subscribeToChannel(channel: string, cb: (msg: MeshMessage) => void): () => void {
  let subs = channelSubs.get(channel);
  if (!subs) {
    subs = new Set();
    channelSubs.set(channel, subs);
  }
  subs.add(cb);
  return () => {
    const s = channelSubs.get(channel);
    if (s) { s.delete(cb); if (s.size === 0) channelSubs.delete(channel); }
  };
}

export function publishToChannel(channel: string, content: string): void {
  sendMeshMessage({ channel, from: myCallsign, content, ts: Date.now() });
}

/**
 * Send a message to a sector channel and wait for a reply on the same channel.
 * Resolves when another node sends back a mesh-msg with replyTo set to our request id.
 * Rejects on timeout.
 */
export function requestViaChannel(
  channel: string,
  content: string,
  timeoutMs = 30000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const msgId = `${instanceId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = setTimeout(() => {
      pendingRequests.delete(msgId);
      reject(new Error(`Mesh channel ${channel}: no response within ${timeoutMs}ms`));
    }, timeoutMs);

    pendingRequests.set(msgId, { resolve, reject, timer });

    const unsubscribe = subscribeToChannel(channel, (msg) => {
      if (msg.replyTo === msgId) {
        unsubscribe();
        clearTimeout(timer);
        pendingRequests.delete(msgId);
        resolve(msg.content);
      }
    });

    sendMeshMessage({ channel, from: myCallsign, content, ts: Date.now(), replyTo: msgId });
  });
}
