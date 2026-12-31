# OpenLights

A full-screen smart home panel for Govee and LIFX lights, with optional Bluetooth (BLE) control.

## Features

- Liquid glass home panel over changeable room wallpapers
- Lights grouped by room, shown as bulbs, strips, floor lamps, and bars
- One-tap power, brightness, color, presets, and whole-home scenes
- Govee / LIFX credentials stored in browser local storage
- Web Bluetooth pairing for nearby Govee lights (Chrome, Edge, Opera; **Bluefy** on iOS)
- Client-side schedules while the dashboard is open
- Sample home for exploring the UI without a key

## Bluetooth / Bluefy

Safari on iPhone and iPad does not support Web Bluetooth. Open OpenLights in [Bluefy](https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055) over HTTPS, choose **Bluetooth** on the connect page, then pair a nearby light.

## Develop

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Stack

Next.js App Router, TypeScript, Tailwind CSS. Server routes proxy the official Govee and LIFX cloud APIs so the browser avoids CORS issues. API keys are never stored on the server. BLE control runs entirely in the browser.
