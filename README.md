# Espacio Z

## Project Overview
- **Name**: Espacio Z
- **Goal**: Spanish-learning 2D space training game. The player flies a ship through 5 glowing rings using only on-screen buttons.
- **Tech**: HTML5 + JavaScript with Phaser 3 (CDN), served by Hono on Cloudflare Pages.

## Features
- Dark starfield background with simple-shape ship and rings
- Five large Spanish command buttons: arriba, abajo, izquierda, derecha, gira (English meaning shown under each)
- Button order is shuffled at every game start
- No arrow keys; each click moves the ship one step (or rotates 90°)
- Training goal: fly through 5 rings, then "¡Entrenamiento completo!" appears with a replay button

## Entry URIs
- `GET /` - game page
- `GET /static/espacio-z.js` - game logic (Phaser scene)
- `GET /static/style.css` - page styles

## Not Yet Implemented
- Sound effects, scoring over time, touch-specific tuning
- Multiple levels

## Recommended Next Steps
- Add audio feedback when a command is pressed and when a ring is passed
- Add more training levels with obstacles and new vocabulary

## Deployment
- **Local dev**: `npm run build` then `pm2 start ecosystem.config.cjs` (port 3000)
- **Platform**: Cloudflare Pages (not yet deployed)
