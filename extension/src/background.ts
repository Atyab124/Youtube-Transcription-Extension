const WS_URL = 'ws://127.0.0.1:8787/ws';

let ws: WebSocket | null = null;
let captureTabId: number | null = null;

chrome.runtime.onMessage.addListener(
  (msg: { type: string; tabId?: number; targetLang?: 'en' | 'hi'; streamId?: string }, _sender, sendResponse) => {
    if (msg.type === 'start') {
      handleStart(msg.tabId!, msg.targetLang ?? 'hi', msg.streamId!).then(sendResponse);
      return true;
    }
    if (msg.type === 'stop') {
      handleStop().then(sendResponse);
      return true;
    }
  }
);

async function handleStart(tabId: number, targetLang: 'en' | 'hi', streamId: string): Promise<void> {
  captureTabId = tabId;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['contentScript.js'] });
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['styles.css'] });
  } catch (e) {
    console.warn('[Captions] Inject content script:', e);
  }

  ws = new WebSocket(WS_URL);
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => {
    ws!.send(JSON.stringify({ type: 'start', targetLang }));
  };

  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data as string);
      if (msg.type === 'caption') {
        chrome.tabs.sendMessage(tabId, { type: 'caption', text: msg.text, isFinal: msg.isFinal }).catch((e) => {
          console.warn('[Captions] Send to tab failed:', e);
        });
      } else if (msg.type === 'status') {
        chrome.runtime.sendMessage(msg);
      }
    } catch {
      // ignore
    }
  };

  ws.onerror = () => {
    chrome.runtime.sendMessage({ type: 'status', status: 'error', message: 'WebSocket error' });
  };

  ws.onclose = () => {
    ws = null;
    chrome.runtime.sendMessage({ type: 'status', status: 'disconnected' });
  };

  chrome.tabs.sendMessage(tabId, { type: 'capture:start', streamId });
}

async function handleStop(): Promise<void> {
  if (ws) {
    ws.send(JSON.stringify({ type: 'stop' }));
    ws.close();
    ws = null;
  }

  if (captureTabId) {
    chrome.tabs.sendMessage(captureTabId, { type: 'capture:stop' }).catch(() => {});
    captureTabId = null;
  }
}

// Forward audio from content script to backend
chrome.runtime.onMessage.addListener((msg: { type: string; pcm16?: ArrayBuffer }, _sender, sendResponse) => {
  if (msg.type === 'audio' && msg.pcm16 && ws?.readyState === WebSocket.OPEN) {
    const bytes = new Uint8Array(msg.pcm16);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    ws.send(JSON.stringify({ type: 'audio', pcm16: base64 }));
  }
  sendResponse?.();
  return false;
});
