const langSelect = document.getElementById('langSelect') as HTMLSelectElement;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const stopBtn = document.getElementById('stopBtn') as HTMLButtonElement;
const statusEl = document.getElementById('status') as HTMLDivElement;

function setStatus(text: string): void {
  statusEl.textContent = text;
}

function setRunning(running: boolean): void {
  startBtn.style.display = running ? 'none' : 'block';
  stopBtn.style.display = running ? 'block' : 'none';
  langSelect.disabled = running;
}

chrome.runtime.onMessage.addListener((msg: { type: string; status?: string; message?: string }) => {
  if (msg.type === 'status') {
    setStatus(msg.message ?? msg.status ?? 'Unknown');
    setRunning(msg.status === 'streaming' || msg.status === 'connected');
  }
});

startBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    setStatus('No active tab');
    return;
  }
  if (!tab.url?.includes('youtube.com/watch')) {
    setStatus('Open a YouTube video first');
    return;
  }
  const targetLang = (langSelect.value as 'en' | 'hi') || 'hi';
  setStatus('Starting...');
  startBtn.disabled = true;
  try {
    await chrome.runtime.sendMessage({ type: 'stop' });
    await new Promise((r) => setTimeout(r, 500));
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id, consumerTabId: tab.id });
    await chrome.runtime.sendMessage({ type: 'start', tabId: tab.id, targetLang, streamId });
    setRunning(true);
  } catch (e) {
    setStatus(`Error: ${e}`);
  } finally {
    startBtn.disabled = false;
  }
});

stopBtn.addEventListener('click', async () => {
  setStatus('Stopping...');
  try {
    await chrome.runtime.sendMessage({ type: 'stop' });
    setRunning(false);
    setStatus('Disconnected');
  } catch (e) {
    setStatus(`Error: ${e}`);
  }
});
