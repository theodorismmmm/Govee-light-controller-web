# OpenLights Cloud

A professional smart lighting panel for Govee and LIFX, with optional Bluetooth (BLE) control, Clerk accounts, and a Groq lighting assistant.

## Features

- Liquid glass home panel over changeable room wallpapers, sized to fit an iPad screen
- Lights grouped by room, shown as bulbs, strips, floor lamps, and bars
- Dedicated Groups tab for making and controlling light sets
- Groq assistant for natural-language scenes, brightness, color, and animations
- Clerk sign-in for cloud accounts
- One-tap power, brightness, color, presets, and whole-home scenes
- Govee / LIFX credentials stored in browser local storage
- Web Bluetooth pairing for nearby Govee lights (Chrome, Edge, Opera; **Bluefy** on iOS)
- Client-side schedules while the dashboard is open
- Sample home for exploring the UI without a key

## Groq assistant

Open the **AI** tab and ask for scenes such as “warm evening across the home” or “candle flicker in the bedroom.” Save a local Groq API key on the **Advanced** tab, or set `GROQ_API_KEY` on the server. The assistant uses Groq GPT-OSS.

## Clerk

Clerk is configured through the Clerk plugin / CLI. Development keys live in `.env.local`. Sign in or sign up from the header.

## Bluetooth / Bluefy

Safari on iPhone and iPad does not support Web Bluetooth. Open OpenLights Cloud in [Bluefy](https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055) over HTTPS, choose **Bluetooth** on the connect page, then pair a nearby light.

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Stack

Next.js App Router, TypeScript, Tailwind CSS, Clerk, and Groq. Server routes proxy the official Govee and LIFX cloud APIs so the browser avoids CORS issues. Light API keys are never stored on the server. BLE control runs entirely in the browser.
