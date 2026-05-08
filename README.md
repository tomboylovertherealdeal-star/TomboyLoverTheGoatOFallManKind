# NVIDIA NIM → OpenAI Proxy

A lightweight Node.js reverse proxy that exposes the NVIDIA NIM API as a
standard OpenAI-compatible endpoint — plug it straight into **Janitor AI**,
SillyTavern, or any client that speaks the OpenAI API format.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy the env template and fill in your key
cp .env.example .env
#    → edit .env and set NVIDIA_API_KEY

# 3. Start the proxy (reads .env automatically via Node 20.6+ --env-file)
node --env-file=.env server.js

# Or export the key inline:
NVIDIA_API_KEY=nvapi-xxx node server.js
```

The proxy starts on **http://localhost:3000** by default.

---

## Janitor AI Setup

1. Open **Janitor AI → Settings → AI Settings**
2. Choose **"Use your own API"**
3. Set **API Type** to `OpenAI`
4. Set **API Base URL** to: `http://localhost:3000/v1`
5. Set **API Key** to anything (e.g. `nim`) — the proxy ignores this value
6. Pick a model from the dropdown (it will list all NIM models)

> **Tip**: If Janitor AI is opened in a browser on the same machine as the proxy,
> `localhost` just works. For remote access, replace `localhost` with your
> machine's LAN IP (e.g. `http://192.168.1.10:3000/v1`) and make sure your
> firewall allows port 3000.

---

## Available Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Health check / info |
| GET | `/v1/models` | Lists supported NIM models |
| POST | `/v1/chat/completions` | Proxies to NIM (streaming + non-streaming) |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NVIDIA_API_KEY` | — | **Required.** Your NIM API key from build.nvidia.com |
| `PORT` | `3000` | Port to listen on |
| `DEFAULT_MODEL` | `meta/llama-3.1-70b-instruct` | Fallback model when client sends `gpt-3.5-turbo`/`gpt-4` |
| `NIM_BASE_URL` | `https://integrate.api.nvidia.com/v1` | NIM API base (change for self-hosted NIM) |

---

## Supported Models (built-in list)

- `meta/llama-3.1-8b-instruct`
- `meta/llama-3.1-70b-instruct`
- `meta/llama-3.1-405b-instruct`
- `meta/llama-3.3-70b-instruct`
- `mistralai/mistral-7b-instruct-v0.3`
- `mistralai/mixtral-8x7b-instruct-v0.1`
- `mistralai/mixtral-8x22b-instruct-v0.1`
- `mistralai/mistral-large-2-instruct`
- `google/gemma-2-9b-it`
- `google/gemma-2-27b-it`
- `nvidia/nemotron-4-340b-instruct`
- `microsoft/phi-3-mini-128k-instruct`
- `microsoft/phi-3-medium-128k-instruct`

Get your free API key and browse all available models at:
**https://build.nvidia.com**

---

## Getting an NVIDIA NIM API Key

1. Go to **https://build.nvidia.com**
2. Sign in / create a free account
3. Click **Get API Key** on any model page
4. Copy the `nvapi-...` key into your `.env` file

Free tier includes 1,000 inference credits per month.

---

## Self-Hosted NIM

If you're running NIM locally (e.g. via Docker on a machine with an NVIDIA GPU),
set `NIM_BASE_URL` to your local NIM instance:

```bash
NIM_BASE_URL=http://localhost:8000/v1 NVIDIA_API_KEY=any node server.js
```

---

## Requirements

- Node.js 18 or newer
- An NVIDIA NIM API key (free at build.nvidia.com)
