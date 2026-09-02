# ⚛️ Chain Reaction: Overload

[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![WebRTC](https://img.shields.io/badge/WebRTC-PeerJS-333333?logo=webrtc&logoColor=white)](https://peerjs.com/)
[![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> An explosive, fast-paced tactical board game built with **React**, **TypeScript**, **HTML5 Canvas 60 FPS 3D sphere physics**, **WebRTC Peer-to-Peer Online Multiplayer**, an unbeatable **Grandmaster Minimax AI**, and an installable **Progressive Web App (PWA)** for Android, iOS, and Desktop.

---

## 🌟 Key Features

### 🌐 Real-Time Online Multiplayer
* **Serverless Peer-to-Peer**: Powered by WebRTC (PeerJS) with public STUN/TURN clusters to connect seamlessly across strict 4G/5G mobile cellular networks without needing the same Wi-Fi.
* **Global Real-Time Room Browser**: Discover active public rooms across any device worldwide with 1-click Join, live player counts, and room code sharing.
* **Smart Reconnection Recovery**: Temporarily lost internet or refreshed the page? Rejoin the ongoing match instantly with full board state synchronization under your original player identity.
* **Host Controls & Spectating**: Host can kick unwanted players, and eliminated/disconnected players spectate smoothly without interrupting the match.
* **Live In-Game Chat & Floating Emojis**: Send quick messages and reactive emoji bursts during high-stakes cascades.

### 🧠 Unbeatable "Impossible" Grandmaster AI
* **Minimax with Alpha-Beta Pruning**: Simulates deep multi-ply lookahead branches.
* **Positional Fortress Evaluation**: Heavily fortifies corners ($CM = 2$) and boundary perimeter walls.
* **Vulnerability Penalty Matrix**: Actively detects and avoids placing orbs next to primed enemy danger zones.
* **4 Difficulty Modes**: `Easy` (Casual), `Medium` (Tactical), `Hard` (Lookahead), and `🔥 Impossible` (Grandmaster).

### 🎨 60 FPS HTML5 Canvas Physics & Visuals
* **3D Specular Shading**: Procedurally shaded 3D spheres with planetary multi-orb orbital dynamics (1 pulse, 2 revolving bodies, 3 rotating equilateral triangle).
* **Parabolic Arc Projectiles**: Smooth flying orbs with particle shockwaves on detonation.
* **Dynamic Last Move Highlighting**: High-contrast neon frame and expanding radar ping highlighting the last placed move.
* **Multiple Visual Themes**: *Ocean (Classic)*, *Neon Cyber*, *Midnight Purple*, *Forest*, *Lava Inferno*, and *Monochrome Minimal*.
* **Custom Board Dimensions**: Classic ($6 \times 10$), Standard ($9 \times 6$), Compact ($5 \times 5$), Huge ($10 \times 15$), and customizable grid setups.

### 📱 Installable Android & Mobile PWA
* **1-Tap Android App Installation**: Installs directly to the Android Home Screen and App Drawer with its own app icon.
* **Standalone Full-Screen Mode**: Launches cleanly with zero browser URL bar or navigation clutter.
* **100% Offline Play**: Pass & Play and vs AI work completely offline via Service Worker caching.

### 🎵 Procedural Web Audio API Sound Engine
* Synthesizes dynamic musical explosion chords that escalate in frequency along a harmonic ladder as chain reactions grow larger.

---

## 🕹️ How to Play

1. **Objective**: Take control of the entire grid by detonating and converting your opponents' orbs.
2. **Placing Orbs**: On your turn, tap any empty cell or a cell you already control to add $+1$ orb.
3. **Critical Mass (Capacity)**:
   * **Corner cells** (2 neighbors) $\to$ Critical Mass = **2** (explodes on 2nd orb).
   * **Edge cells** (3 neighbors) $\to$ Critical Mass = **3** (explodes on 3rd orb).
   * **Interior cells** (4 neighbors) $\to$ Critical Mass = **4** (explodes on 4th orb).
4. **Chain Reaction Explosions**: When a cell reaches critical mass, it explodes, sending 1 orb to each adjacent neighbor, converting those cells to your color. If any neighbor reaches critical mass, it explodes too, triggering an explosive cascade!
5. **Elimination & Victory**: A player is eliminated when they have completed $\ge 1$ turn and have 0 orbs left on the board. The last surviving player wins!

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) |
| **Build Tool** | [Vite 6](https://vitejs.dev/) |
| **Styling** | [TailwindCSS 3](https://tailwindcss.com/) + [Lucide Icons](https://lucide.dev/) |
| **Rendering** | HTML5 Canvas 2D Context (60 FPS Native Resolution) |
| **Networking** | [PeerJS](https://peerjs.com/) (WebRTC DataChannel) + Secure WebSocket Signaling |
| **Audio** | Native Web Audio API Synthesizer |
| **PWA** | Web App Manifest + Service Worker Cache API |
| **Celebration** | [canvas-confetti](https://www.npmjs.com/package/canvas-confetti) |

---

## 🚀 Quick Start (Run Locally)

### 1. Clone the repository
```bash
git clone https://github.com/your-username/chain-reaction-game.git
cd chain-reaction-game
```

### 2. Install dependencies
```bash
npm install
```

### 3. Start development server
```bash
npm run dev
```
Open **`http://localhost:5173/`** in your browser.

### 4. Build for Production
```bash
npm run build
```
Outputs optimized production bundle to the `dist/` directory.

---

## ☁️ 1-Click Deployment

Deploy live 24/7 for free:

### Deploy to Vercel (Recommended)
```bash
npx vercel
```
*Or connect your GitHub repository directly on [vercel.com](https://vercel.com).*

### Deploy to Netlify
Drag and drop the `dist/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.
