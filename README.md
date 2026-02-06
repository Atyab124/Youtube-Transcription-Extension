# YouTube Realtime Captions (Translated)

A Chrome Extension + local Node.js backend that provides realtime translated captions for YouTube videos.

## Features

- Captures tab audio when you click "Start captions"
- Streams audio to a local backend WebSocket
- Transcribes via OpenAI Realtime API (server-to-server)
- Translates transcript to English or Hindi
- Overlays captions on the YouTube player (reels-style)

## Prerequisites

- Node.js 18+
- Chrome browser
- OpenAI API key

## Installation

### 1. Clone and install dependencies

```bash
cd yt-realtime-captions
```

### 2. Backend setup

```bash
cd backend
npm install
# Copy .env.example to .env (Windows: copy .env.example .env  |  macOS/Linux: cp .env.example .env)
# Edit .env and add your OPENAI_API_KEY
```

### 3. Extension setup

```bash
cd ../extension
npm install
npm run build
```

### 4. Load unpacked extension in Chrome

1. Open Chrome and go to `chrome://extensions`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `extension/dist` folder (the folder containing `manifest.json`)

## Usage

### 1. Start the backend

```bash
cd backend
npm run dev
```

The server runs at `ws://127.0.0.1:8787/ws`.

### 2. Use the extension

1. Open a YouTube video (e.g. `https://www.youtube.com/watch?v=...`)
2. Click the extension icon in the toolbar
3. Select target language (English or Hindi)
4. Click "Start captions"
5. Captions appear over the video as the audio is transcribed and translated

### 3. Stop captions

Click the extension icon and click "Stop captions".

## Project structure

```
/backend
  package.json, tsconfig.json
  src/
    config.ts         - env config
    server.ts         - WebSocket server
    openaiRealtimeClient.ts - OpenAI Realtime transcription
    translate.ts      - OpenAI translation
    captionFormat.ts  - caption line breaking
    types.ts          - shared types
  scripts/
    smoke.ts          - WebSocket smoke test

/extension
  manifest.json       - Chrome MV3 manifest
  src/
    background.ts     - service worker
    popup.html/ts     - popup UI
    offscreen.html/ts - audio capture
    contentScript.ts  - caption overlay
    audio-worklet-processor.js - resample 24kHz mono PCM16
    styles.css        - overlay styles
```

## Environment variables (backend/.env)

| Variable | Default | Description |
|----------|---------|-------------|
| OPENAI_API_KEY | (required) | Your OpenAI API key |
| OPENAI_REALTIME_URL | wss://api.openai.com/v1/realtime?intent=transcription | Realtime API URL |
| OPENAI_ASR_MODEL | gpt-4o-mini-transcribe | ASR model |
| OPENAI_TRANSLATE_MODEL | gpt-4o-mini | Translation model |
| BACKEND_HOST | 127.0.0.1 | Server host |
| BACKEND_PORT | 8787 | Server port |
| CAPTION_MAX_CHARS_PER_LINE | 42 | Max chars per caption line |
| CAPTION_MAX_LINES | 2 | Max caption lines |
| CAPTION_ROLLING_WINDOW_MS | 8000 | Rolling window for captions |

## Testing

### Smoke test (verify backend WebSocket)

```bash
cd backend
npm run dev   # in one terminal
npm run smoke # in another terminal
```

### Test on YouTube

1. Ensure backend is running
2. Load the extension
3. Open `https://www.youtube.com/watch?v=dQw4w9WgXcQ` (or any video)
4. Click extension → Start captions
5. Captions should appear as the video plays

## Troubleshooting

### "No active tab" or "Open a YouTube video first"

- Make sure the active tab is a YouTube watch page (`youtube.com/watch?...`)

### Captions don't appear

- Check backend is running: `curl http://127.0.0.1:8787` (should 404)
- Check extension popup status for errors
- Open DevTools on the extension: `chrome://extensions` → Details → Service worker → Inspect

### "Error starting tab capture"

- Tab capture requires a user gesture: click the extension button, then click "Start captions" immediately
- Ensure `tabCapture` permission is granted

### Audio stops playing when captions start

- The extension connects the tab stream to `audioContext.destination` to preserve playback
- If audio still mutes, try refreshing the page and starting again

### OpenAI errors

- Verify `OPENAI_API_KEY` in backend/.env
- Check you have access to `gpt-4o-mini-transcribe` and `gpt-4o-mini` models
