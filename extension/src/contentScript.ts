const CONTAINER_ID = 'yt-realtime-captions-overlay';
const TARGET_SAMPLE_RATE = 24000;

let audioContext: AudioContext | null = null;
let mediaStream: MediaStream | null = null;

function getOrCreateContainer(): HTMLElement {
  let el = document.getElementById(CONTAINER_ID);
  if (el) return el;

  el = document.createElement('div');
  el.id = CONTAINER_ID;
  el.className = CONTAINER_ID;
  document.body.appendChild(el);
  return el;
}

function showCaption(text: string, isFinal: boolean): void {
  const container = getOrCreateContainer();
  container.textContent = text;
  container.dataset.final = String(isFinal);
  container.style.display = text ? 'block' : 'none';
}

function hideCaption(): void {
  const el = document.getElementById(CONTAINER_ID);
  if (el) el.style.display = 'none';
}

function stopCapture(): void {
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
}

async function startCapture(streamId: string): Promise<void> {
  stopCapture();

  const constraints = {
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    } as unknown as MediaTrackConstraints,
    video: false,
  } as MediaStreamConstraints;

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    console.error('[Captions] getUserMedia failed:', e);
    chrome.runtime.sendMessage({ type: 'status', status: 'error', message: 'Tab capture failed: ' + (e as Error).message });
    return;
  }

  audioContext = new AudioContext({ sampleRate: 48000 });

  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  const source = audioContext.createMediaStreamSource(mediaStream);
  source.connect(audioContext.destination);

  try {
    await audioContext.audioWorklet.addModule(chrome.runtime.getURL('audio-worklet-processor.js'));
  } catch (e) {
    console.error('[Captions] Worklet load failed:', e);
    stopCapture();
    chrome.runtime.sendMessage({ type: 'status', status: 'error', message: 'Audio processor failed' });
    return;
  }

  const workletNode = new AudioWorkletNode(audioContext, 'pcm-resampler-processor', {
    processorOptions: { targetSampleRate: TARGET_SAMPLE_RATE },
  });

  source.connect(workletNode);

  workletNode.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
    if (ev.data) {
      chrome.runtime.sendMessage({ type: 'audio', pcm16: ev.data });
    }
  };
}

chrome.runtime.onMessage.addListener((msg: { type: string; text?: string; isFinal?: boolean; streamId?: string }) => {
  if (msg.type === 'caption') {
    if (msg.text) {
      showCaption(msg.text, msg.isFinal ?? false);
    } else {
      hideCaption();
    }
  } else if (msg.type === 'capture:start' && msg.streamId) {
    startCapture(msg.streamId);
  } else if (msg.type === 'capture:stop') {
    stopCapture();
  }
});
