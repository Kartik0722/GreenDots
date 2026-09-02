import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CellData, PlayerConfig, ThemeConfig, CascadeStep, FlyingOrb, ExplosionParticle, LastMoveData } from '../types/game';
import { soundEngine } from '../engine/soundEngine';

interface GameBoardProps {
  grid: CellData[][];
  players: PlayerConfig[];
  activePlayer: PlayerConfig;
  theme: ThemeConfig;
  confirmMoves: boolean;
  isAnimating: boolean;
  isMyTurn?: boolean;
  lastMove?: LastMoveData | null;
  onCellClick: (row: number, col: number) => void;
  currentStepData: CascadeStep | null;
}

// Global offscreen sprite cache for zero-allocation 3D orb rendering
const orbSpriteCache = new Map<string, HTMLCanvasElement>();

function getOrCreateOrbSprite(hexColor: string, size: number): HTMLCanvasElement {
  const roundedSize = Math.max(16, Math.min(256, Math.round(size)));
  const cacheKey = `${hexColor}_${roundedSize}`;

  let cached = orbSpriteCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = roundedSize;
  canvas.height = roundedSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const half = roundedSize / 2;
  const radius = half * 0.92;

  // 3D Specular Spherical Gradient
  const grad = ctx.createRadialGradient(
    half - radius * 0.3,
    half - radius * 0.35,
    radius * 0.05,
    half,
    half,
    radius
  );

  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.2, hexColor);
  grad.addColorStop(0.85, hexColor);
  grad.addColorStop(1, '#050505');

  ctx.beginPath();
  ctx.arc(half, half, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.shadowColor = hexColor;
  ctx.shadowBlur = 6;
  ctx.fill();

  orbSpriteCache.set(cacheKey, canvas);
  return canvas;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  grid,
  players,
  activePlayer,
  theme,
  confirmMoves,
  isAnimating,
  isMyTurn = true,
  lastMove = null,
  onCellClick,
  currentStepData,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);
  const [boardSize, setBoardSize] = useState<{ width: number; height: number }>({ width: 300, height: 500 });

  // Animation references
  const flyingOrbsRef = useRef<FlyingOrb[]>([]);
  const particlesRef = useRef<ExplosionParticle[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const rotationAngleRef = useRef<number>(0);

  // Mutable refs for zero-overhead continuous 60 FPS rendering
  const gridRef = useRef(grid);
  const playersRef = useRef(players);
  const activePlayerRef = useRef(activePlayer);
  const themeRef = useRef(theme);
  const isAnimatingRef = useRef(isAnimating);
  const isMyTurnRef = useRef(isMyTurn);
  const lastMoveRef = useRef(lastMove);
  const hoveredCellRef = useRef(hoveredCell);
  const selectedCellRef = useRef(selectedCell);
  const boardSizeRef = useRef(boardSize);

  // Keep refs in sync with incoming props
  gridRef.current = grid;
  playersRef.current = players;
  activePlayerRef.current = activePlayer;
  themeRef.current = theme;
  isAnimatingRef.current = isAnimating;
  isMyTurnRef.current = isMyTurn;
  lastMoveRef.current = lastMove;
  hoveredCellRef.current = hoveredCell;
  selectedCellRef.current = selectedCell;
  boardSizeRef.current = boardSize;

  const rows = grid.length;
  const cols = grid[0].length;
  const rowsRef = useRef(rows);
  const colsRef = useRef(cols);
  rowsRef.current = rows;
  colsRef.current = cols;

  // Measure container and compute exact fitted dimensions preserving aspect ratio
  const updateBoardDimensions = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    if (containerWidth <= 0 || containerHeight <= 0) return;

    // Generous safe padding (20px horizontal, 28px vertical) for mobile clearance
    const maxW = Math.max(50, containerWidth - 20);
    const maxH = Math.max(50, containerHeight - 28);

    let targetW = maxW;
    let targetH = targetW * (rows / cols);

    if (targetH > maxH) {
      targetH = maxH;
      targetW = targetH * (cols / rows);
    }

    const nextSize = {
      width: Math.floor(targetW),
      height: Math.floor(targetH),
    };
    setBoardSize(nextSize);
    boardSizeRef.current = nextSize;
  }, [rows, cols]);

  useEffect(() => {
    updateBoardDimensions();

    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(() => {
      updateBoardDimensions();
    });
    resizeObserver.observe(container);

    window.addEventListener('resize', updateBoardDimensions);
    window.addEventListener('orientationchange', updateBoardDimensions);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateBoardDimensions);
      window.removeEventListener('orientationchange', updateBoardDimensions);
    };
  }, [updateBoardDimensions]);

  // Clear selected cell if active player changes
  useEffect(() => {
    setSelectedCell(null);
  }, [activePlayer.id]);

  // Handle new cascade step projectiles and particles
  useEffect(() => {
    if (!currentStepData) return;

    const curCols = colsRef.current;
    const curRows = rowsRef.current;
    const cellWidth = boardSizeRef.current.width / curCols;
    const cellHeight = boardSizeRef.current.height / curRows;

    const newFlyingOrbs: FlyingOrb[] = [];
    currentStepData.flyingOrbs.forEach((fo, idx) => {
      const player = playersRef.current.find((p) => p.id === fo.playerId) || activePlayerRef.current;
      const startX = (fo.fromCol + 0.5) * cellWidth;
      const startY = (fo.fromRow + 0.5) * cellHeight;
      const targetX = (fo.toCol + 0.5) * cellWidth;
      const targetY = (fo.toRow + 0.5) * cellHeight;

      newFlyingOrbs.push({
        id: `fly-${Date.now()}-${idx}-${Math.random()}`,
        fromRow: fo.fromRow,
        fromCol: fo.fromCol,
        toRow: fo.toRow,
        toCol: fo.toCol,
        playerId: fo.playerId,
        color: player.color,
        progress: 0,
        startX,
        startY,
        targetX,
        targetY,
      });
    });
    flyingOrbsRef.current = newFlyingOrbs;

    // Spawn explosion particle bursts
    currentStepData.explodingCells.forEach((exp) => {
      const expPlayer = playersRef.current.find((p) => p.id === exp.playerId) || activePlayerRef.current;
      const originX = (exp.col + 0.5) * cellWidth;
      const originY = (exp.row + 0.5) * cellHeight;

      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 4.5;
        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2 + Math.random() * 2.5,
          color: expPlayer.glowColor || expPlayer.color,
          alpha: 1,
          decay: 0.035 + Math.random() * 0.04,
        });
      }
    });
  }, [currentStepData]);

  // UNINTERRUPTED CONTINUOUS 60 FPS Canvas Render Loop (Zero Garbage Collection overhead)
  useEffect(() => {
    let lastTime = performance.now();
    let isRunning = true;

    const render = (time: number) => {
      if (!isRunning) return;

      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      rotationAngleRef.current += dt * 2.5;

      const canvas = canvasRef.current;
      if (!canvas) {
        animationFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        animationFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const curGrid = gridRef.current;
      const curRows = rowsRef.current;
      const curCols = colsRef.current;
      const curTheme = themeRef.current;
      const curPlayers = playersRef.current;
      const curActivePlayer = activePlayerRef.current;
      const curLastMove = lastMoveRef.current;
      const curHoveredCell = hoveredCellRef.current;
      const curSelectedCell = selectedCellRef.current;
      const curIsAnimating = isAnimatingRef.current;
      const curIsMyTurn = isMyTurnRef.current;

      const dpr = window.devicePixelRatio || 1;
      const cssWidth = boardSizeRef.current.width;
      const cssHeight = boardSizeRef.current.height;

      const targetBufferW = Math.round(cssWidth * dpr);
      const targetBufferH = Math.round(cssHeight * dpr);
      if (canvas.width !== targetBufferW || canvas.height !== targetBufferH) {
        canvas.width = targetBufferW;
        canvas.height = targetBufferH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const cellWidth = cssWidth / curCols;
      const cellHeight = cssHeight / curRows;
      const baseRadius = Math.min(cellWidth, cellHeight) * 0.23;
      const spriteDiameter = Math.max(20, Math.round(baseRadius * 2 * dpr));

      // 0. Fill Background
      ctx.fillStyle = curTheme.boardBg || '#020617';
      ctx.fillRect(0, 0, cssWidth, cssHeight);

      // 1. Draw Grid Lines
      ctx.strokeStyle = curTheme.gridLineColor;
      ctx.lineWidth = curTheme.gridLineWidth;

      ctx.beginPath();
      for (let c = 0; c <= curCols; c++) {
        const x = c * cellWidth;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssHeight);
      }
      for (let r = 0; r <= curRows; r++) {
        const y = r * cellHeight;
        ctx.moveTo(0, y);
        ctx.lineTo(cssWidth, y);
      }
      ctx.stroke();

      // 2. Draw Last Move Highlight - Background Plate
      if (
        curLastMove &&
        curLastMove.row >= 0 &&
        curLastMove.row < curRows &&
        curLastMove.col >= 0 &&
        curLastMove.col < curCols
      ) {
        const lx = curLastMove.col * cellWidth;
        const ly = curLastMove.row * cellHeight;

        ctx.fillStyle = `${curLastMove.color}35`;
        ctx.fillRect(lx + 1.5, ly + 1.5, cellWidth - 3, cellHeight - 3);

        ctx.strokeStyle = `${curLastMove.color}`;
        ctx.lineWidth = 2;
        ctx.strokeRect(lx + 2.5, ly + 2.5, cellWidth - 5, cellHeight - 5);
      }

      // 3. Draw Hover & Selection highlights
      if (!curIsAnimating && curIsMyTurn) {
        if (curHoveredCell) {
          const { row: hr, col: hc } = curHoveredCell;
          ctx.fillStyle = curTheme.cellHoverColor;
          ctx.fillRect(hc * cellWidth, hr * cellHeight, cellWidth, cellHeight);
        }

        if (curSelectedCell) {
          const { row: sr, col: sc } = curSelectedCell;
          const sx = sc * cellWidth;
          const sy = sr * cellHeight;

          ctx.strokeStyle = curActivePlayer.color;
          ctx.lineWidth = 3;
          ctx.strokeRect(sx + 2, sy + 2, cellWidth - 4, cellHeight - 4);

          ctx.fillStyle = `${curActivePlayer.color}25`;
          ctx.fillRect(sx, sy, cellWidth, cellHeight);
        }
      }

      // 4. Draw Orbs via Pre-cached Offscreen Sprites (Zero GC allocation!)
      for (let r = 0; r < curRows; r++) {
        for (let c = 0; c < curCols; c++) {
          const cell = curGrid[r]?.[c];
          if (!cell || cell.playerId === null || cell.orbs === 0) continue;

          const player = curPlayers.find((p) => p.id === cell.playerId) || curActivePlayer;
          const orbSprite = getOrCreateOrbSprite(player.color, spriteDiameter);
          const cellCenterX = (c + 0.5) * cellWidth;
          const cellCenterY = (r + 0.5) * cellHeight;
          const orbs = cell.orbs;
          const isCritical = orbs >= cell.criticalMass - 1;

          const jitterX = isCritical ? (Math.random() - 0.5) * 1.5 : 0;
          const jitterY = isCritical ? (Math.random() - 0.5) * 1.5 : 0;
          const cx = cellCenterX + jitterX;
          const cy = cellCenterY + jitterY;

          if (orbs === 1) {
            const pulse = 1 + Math.sin(time * 0.003) * 0.04;
            const r1 = baseRadius * pulse;
            ctx.drawImage(orbSprite, cx - r1, cy - r1, r1 * 2, r1 * 2);
          } else if (orbs === 2) {
            const dist = baseRadius * 0.75;
            const angle = rotationAngleRef.current;
            const r2 = baseRadius * 0.9;

            const x1 = cx + Math.cos(angle) * dist;
            const y1 = cy + Math.sin(angle) * dist;
            const x2 = cx - Math.cos(angle) * dist;
            const y2 = cy - Math.sin(angle) * dist;

            ctx.drawImage(orbSprite, x1 - r2, y1 - r2, r2 * 2, r2 * 2);
            ctx.drawImage(orbSprite, x2 - r2, y2 - r2, r2 * 2, r2 * 2);
          } else if (orbs >= 3) {
            const dist = baseRadius * 0.85;
            const angle = rotationAngleRef.current * 1.2;
            const r3 = baseRadius * 0.85;

            for (let i = 0; i < 3; i++) {
              const a = angle + (i * Math.PI * 2) / 3;
              const ox = cx + Math.cos(a) * dist;
              const oy = cy + Math.sin(a) * dist;
              ctx.drawImage(orbSprite, ox - r3, oy - r3, r3 * 2, r3 * 2);
            }
          }
        }
      }

      // 5. Draw Last Move Highlight - Top Neon Frame & Radar Ping
      if (
        curLastMove &&
        curLastMove.row >= 0 &&
        curLastMove.row < curRows &&
        curLastMove.col >= 0 &&
        curLastMove.col < curCols
      ) {
        const lx = curLastMove.col * cellWidth;
        const ly = curLastMove.row * cellHeight;
        const lcx = lx + cellWidth * 0.5;
        const lcy = ly + cellHeight * 0.5;

        // Glowing outer border box
        ctx.strokeStyle = curLastMove.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(lx + 2, ly + 2, cellWidth - 4, cellHeight - 4);

        // Bold corner markers for small mobile screens
        const pad = 2;
        const cornerLen = Math.min(cellWidth, cellHeight) * 0.32;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        // Top-Left
        ctx.moveTo(lx + pad, ly + pad + cornerLen);
        ctx.lineTo(lx + pad, ly + pad);
        ctx.lineTo(lx + pad + cornerLen, ly + pad);
        // Top-Right
        ctx.moveTo(lx + cellWidth - pad - cornerLen, ly + pad);
        ctx.lineTo(lx + cellWidth - pad, ly + pad);
        ctx.lineTo(lx + cellWidth - pad, ly + pad + cornerLen);
        // Bottom-Left
        ctx.moveTo(lx + pad, ly + cellHeight - pad - cornerLen);
        ctx.lineTo(lx + pad, ly + cellHeight - pad);
        ctx.lineTo(lx + pad + cornerLen, ly + cellHeight - pad);
        // Bottom-Right
        ctx.moveTo(lx + cellWidth - pad - cornerLen, ly + cellHeight - pad);
        ctx.lineTo(lx + cellWidth - pad, ly + cellHeight - pad);
        ctx.lineTo(lx + cellWidth - pad, ly + cellHeight - pad - cornerLen);
        ctx.stroke();

        // Expanding radar pulse ring
        const radarProgress = (time % 1200) / 1200;
        const maxRadarRadius = Math.min(cellWidth, cellHeight) * 0.48;
        const radarRadius = maxRadarRadius * (0.3 + radarProgress * 0.7);
        ctx.beginPath();
        ctx.arc(lcx, lcy, radarRadius, 0, Math.PI * 2);
        ctx.strokeStyle = curLastMove.color;
        ctx.lineWidth = 2 * (1 - radarProgress);
        ctx.globalAlpha = (1 - radarProgress) * 0.8;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 6. Update & Draw Flying Projectiles during cascade
      const speed = dt * 4.5;
      const remainingFlying: FlyingOrb[] = [];

      for (const fo of flyingOrbsRef.current) {
        fo.progress += speed;
        if (fo.progress < 1) {
          const currentX = fo.startX + (fo.targetX - fo.startX) * fo.progress;
          const currentY = fo.startY + (fo.targetY - fo.startY) * fo.progress;
          const arcOffset = Math.sin(fo.progress * Math.PI) * -10;
          const flySprite = getOrCreateOrbSprite(fo.color, spriteDiameter);
          const flyR = baseRadius * 0.8;

          ctx.drawImage(flySprite, currentX - flyR, currentY + arcOffset - flyR, flyR * 2, flyR * 2);
          remainingFlying.push(fo);
        }
      }
      flyingOrbsRef.current = remainingFlying;

      // 7. Update & Draw Explosion Particles
      const remainingParticles: ExplosionParticle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha;
          ctx.fill();
          ctx.globalAlpha = 1;
          remainingParticles.push(p);
        }
      }
      particlesRef.current = remainingParticles;

      ctx.restore();

      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []); // Run single continuous loop on mount

  // Click & Touch handling
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isAnimatingRef.current || !isMyTurnRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const curCols = colsRef.current;
    const curRows = rowsRef.current;
    const col = Math.floor((x / rect.width) * curCols);
    const row = Math.floor((y / rect.height) * curRows);

    if (row < 0 || row >= curRows || col < 0 || col >= curCols) return;

    const cell = gridRef.current[row]?.[col];
    if (!cell) return;

    const curActiveId = activePlayerRef.current.id;
    const isValid = cell.playerId === null || cell.playerId === curActiveId || cell.orbs === 0;
    if (!isValid) return;

    if (confirmMoves) {
      if (selectedCellRef.current && selectedCellRef.current.row === row && selectedCellRef.current.col === col) {
        soundEngine.playPlaceOrb();
        setSelectedCell(null);
        onCellClick(row, col);
      } else {
        soundEngine.playPlaceOrb();
        setSelectedCell({ row, col });
      }
    } else {
      soundEngine.playPlaceOrb();
      onCellClick(row, col);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isAnimatingRef.current || !isMyTurnRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const curCols = colsRef.current;
    const curRows = rowsRef.current;
    const col = Math.floor((x / rect.width) * curCols);
    const row = Math.floor((y / rect.height) * curRows);

    if (row >= 0 && row < curRows && col >= 0 && col < curCols) {
      setHoveredCell({ row, col });
    } else {
      setHoveredCell(null);
    }
  };

  const handlePointerLeave = () => {
    setHoveredCell(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full max-w-full max-h-full flex items-center justify-center p-1.5 sm:p-2 overflow-hidden box-border"
    >
      <div
        className="relative rounded-2xl overflow-hidden shadow-2xl transition-all duration-200 border border-white/15 flex-shrink-0"
        style={{
          background: theme.boardBg,
          boxShadow: `0 0 25px ${theme.wallGlow}`,
          width: `${boardSize.width}px`,
          height: `${boardSize.height}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={`w-full h-full block touch-none ${
            !isMyTurn ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'
          }`}
          style={{ width: '100%', height: '100%' }}
        />
      </div>
    </div>
  );
};
