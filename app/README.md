# Golan Smart Home (tablet, RTL Hebrew)

React + Vite implementation of the Claude Design handoff (`../project/Golan Smart Home.dc.html`).

    npm install && npm run dev      # or: npm run build

## Home Assistant
Settings → כללי → Home Assistant: enter the URL and a long-lived access token (live state over WebSocket, commands via REST).
Settings → ניהול התקנים: set each light / shade / camera `entity_id` (light.*, cover.*, camera.*). Media player and alarm panel entities are in the same HA card.
With no URL/token the app runs on local mock state. Config is stored in localStorage (the token too, so use a dedicated token).
Home Assistant must allow the app's origin (`http: cors_allowed_origins`).
