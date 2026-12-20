import { computed, reactive, ref } from 'vue';
import { fetchModels, streamChat, ApiError } from './api';
import { makeId, loadConversations, loadSettings, saveConversations, saveSettings } from './storage';
import { speak, stop } from './tts';
import {
  subscribeToChannel,
  publishToChannel,
  requestViaChannel,
  type MeshMessage,
} from './mesh';
import type { Conversation, Settings } from './types';

export const settings = reactive<Settings>(loadSettings());
export const conversations = ref<Conversation[]>(loadConversations());
export const activeId = ref<string | null>(null);
export const isStreaming = ref(false);
export const streamError = ref<string | null>(null);
export const models = ref<string[]>([]);
export const modelsLoading = ref(false);
export const modelsError = ref<string | null>(null);
export const connection = ref<'online' | 'offline' | 'unknown'>('unknown');

let controller: AbortController | null = null;

export const activeConversation = computed(
  () => conversations.value.find((conversation) => conversation.id === activeId.value) ?? null,
);

function persist(): void {
  saveConversations(conversations.value);
}

function findPendingAssistant(conversation: Conversation) {
  return conversation.messages.find((message) => message.role === 'assistant' && message.pending);
}

export function ensureActive(): string {
  const existing = activeId.value
    ? conversations.value.find((conversation) => conversation.id === activeId.value)
    : undefined;
  if (existing) return existing.id;

  const conversation: Conversation = {
    id: makeId(),
    title: 'New chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  conversations.value.unshift(conversation);
  activeId.value = conversation.id;
  persist();
  return conversation.id;
}

export function startNewChat(): void {
  controller?.abort();
  controller = null;
  stop();
  isStreaming.value = false;
  streamError.value = null;
  const conversation: Conversation = {
    id: makeId(),
    title: 'New chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  conversations.value.unshift(conversation);
  activeId.value = conversation.id;
  persist();
}

export function selectConversation(id: string): void {
  controller?.abort();
  controller = null;
  stop();
  isStreaming.value = false;
  streamError.value = null;
  activeId.value = id;
}

export function deleteConversation(id: string): void {
  if (activeId.value === id) {
    controller?.abort();
    controller = null;
    stop();
    isStreaming.value = false;
    streamError.value = null;
  }
  conversations.value = conversations.value.filter((conversation) => conversation.id !== id);
  if (activeId.value === id) {
    activeId.value = conversations.value[0]?.id ?? null;
  }
  persist();
}

export async function sendUserText(raw: string): Promise<void> {
  const content = raw.trim();
  if (!content || isStreaming.value) return;

  streamError.value = null;
  stop();

  const id = ensureActive();
  const conversation = conversations.value.find((item) => item.id === id);
  if (!conversation) return;

  if (conversation.messages.length === 0) {
    conversation.title = content.slice(0, 48) || 'New chat';
  }

  conversation.messages.push({
    id: makeId(),
    role: 'user',
    content,
    createdAt: Date.now(),
  });
  conversation.messages.push({
    id: makeId(),
    role: 'assistant',
    content: '',
    reasoning: '',
    createdAt: Date.now(),
    pending: true,
  });
  conversation.updatedAt = Date.now();
  persist();

  isStreaming.value = true;
  controller = new AbortController();
  const history = conversation.messages.filter((message) => !message.pending);

  // Radio/comms mode: send via mesh sector channel instead of LLM API.
  if (settings.meshMode) {
    try {
      const response = await sendViaMesh(content);
      const assistant = findPendingAssistant(conversation);
      if (assistant) {
        assistant.content = response;
        assistant.pending = false;
        persist();
      }
      if (settings.speak && response.trim()) {
        speak(response, settings);
      }
    } catch (error) {
      const assistant = findPendingAssistant(conversation);
      if (assistant) {
        assistant.error = error instanceof Error ? error.message : String(error);
        assistant.pending = false;
        persist();
      }
      streamError.value = error instanceof Error ? error.message : String(error);
    } finally {
      isStreaming.value = false;
      controller = null;
    }
    return;
  }

  try {
    const result = await streamChat(
      settings,
      history,
      (delta) => {
        const assistant = findPendingAssistant(conversation);
        if (!assistant) return;
        assistant.content += delta;
        persist();
      },
      (delta) => {
        const assistant = findPendingAssistant(conversation);
        if (!assistant) return;
        assistant.reasoning = `${assistant.reasoning ?? ''}${delta}`;
        persist();
      },
      controller.signal,
    );

    const assistant = findPendingAssistant(conversation);
    if (assistant) {
      assistant.content = result.content || assistant.content;
      assistant.reasoning = result.reasoning || assistant.reasoning || '';
      assistant.pending = false;
      persist();
    }

    if (settings.speak && result.content.trim()) {
      speak(result.content, settings);
    }
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    const assistant = findPendingAssistant(conversation);

    if (aborted) {
      if (assistant) assistant.pending = false;
      persist();
      return;
    }

    const message =
      error instanceof ApiError
        ? `${error.message}${error.detail ? ` — ${error.detail.slice(0, 300)}` : ''}`
        : error instanceof Error
          ? error.message
          : String(error);

    if (assistant) {
      assistant.error = message;
      assistant.pending = false;
      persist();
    }
    streamError.value = message;
  } finally {
    isStreaming.value = false;
    controller = null;
  }
}

export async function sendViaMesh(raw: string): Promise<string> {
  const content = raw.trim();
  if (!content) throw new Error('Empty message');

  const channel = settings.meshDestination || 'bh-1';

  // Publish the outgoing message so other mesh nodes can see it.
  publishToChannel(channel, content);

  // Wait for a reply on the same channel (radio/comms request/response).
  try {
    return await requestViaChannel(channel, content, 30000);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`[mesh error] ${msg}`);
  }
}

export function stopStreaming(): void {
  controller?.abort();
  controller = null;
  stop();
  isStreaming.value = false;
}

export function updateSettings(patch: Partial<Settings>): void {
  Object.assign(settings, patch);
  saveSettings(settings);
}

export async function refreshModels(): Promise<string[]> {
  modelsLoading.value = true;
  modelsError.value = null;
  try {
    const list = await fetchModels(settings.baseUrl, settings.apiKey);
    models.value = list;
    connection.value = 'online';
    return list;
  } catch (error) {
    models.value = [];
    modelsError.value = error instanceof Error ? error.message : String(error);
    connection.value = 'offline';
    return [];
  } finally {
    modelsLoading.value = false;
  }
}
