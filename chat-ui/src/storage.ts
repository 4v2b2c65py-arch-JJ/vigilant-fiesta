import type { Conversation, Settings } from './types';

const SETTINGS_KEY = 'kkqm-shadow-settings-v1';
const CONVERSATIONS_KEY = 'kkqm-shadow-conversations-v1';

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: '/v1',
  model: 'gemma-2-2b.Q4_K_M.gguf',
  apiKey: '',
  temperature: 0.7,
  maxTokens: 512,
  speak: true,
  voiceURI: '',
  rate: 1,
  pitch: 1,
  volume: 1,
  meshMode: false,
  meshDestination: 'bh-1',
};

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    let merged: Settings = { ...DEFAULT_SETTINGS, ...parsed };
    // Migrate old absolute local-provider URLs to the same-origin proxied path
    // so the browser stays same-origin (avoids CORS via the Vite dev proxy).
    if (
      merged.baseUrl &&
      (merged.baseUrl.includes('127.0.0.1:8081') || merged.baseUrl.includes('localhost:8081'))
    ) {
      merged = { ...merged, baseUrl: '/v1' };
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be unavailable (private mode/quota); settings still work in memory.
  }
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Conversation =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Conversation).id === 'string' &&
        Array.isArray((item as Conversation).messages),
      )
      .slice(0, 100);
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations.slice(0, 100)));
  } catch {
    // Ignore quota/storage errors; the active chat still works for the session.
  }
}
