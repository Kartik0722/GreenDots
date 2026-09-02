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

  const rows = grid.length;
  const cols = grid[0].length;

  // Measure container and compute exact fitted dimensions preserving aspect ratio with generous mobile clearance
  const updateBoardDimensions = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    if (containerWidth <= 0 || containerHeight <= 0) return;

    // Generous safe padding (24px horizontal, 28px vertical) to guarantee bottom row & wall glow are 100% visible
    const maxW = Math.max(50, containerWidth - 20);
    const maxH = Math.max(50, containerHeight - 28);

    let targetW = maxW;
    let targetH = targetW * (rows / cols);

    if (targetH > maxH) {
      targetH = maxH;
      targetW = targetH * (cols / rows);
    }

    setBoardSize({
      width: Math.floor(targetW),
      height: Math.floor(targetH),
    });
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

  // Clear selected cell if active player changes or turn ends
  useEffect(() => {
    setSelectedCell(null);
  }, [activePlayer.id]);

  // Handle new cascade step projectiles and particles
  useEffect(() => {
    if (!currentStepData) return;

    const cellWidth = boardSize.width / cols;
    const cellHeight = boardSize.height / rows;

    const newFlyingOrbs: FlyingOrb[] = [];
    currentStepData.flyingOrbs.forEach((fo, idx) => {
      const player = players.find((p) => p.id === fo.playerId) || activePlayer;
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
      const expPlayer = players.find((p) => p.id === exp.playerId) || activePlayer;
      const originX = (exp.col + 0.5) * cellWidth;
      const originY = (exp.row + 0.5) * cellHeight;

      for (let i = 0; i < 18; i++) {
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
          decay: 0.03 + Math.random() * 0.04,
        });
      }
    });
  }, [currentStepData, rows, cols, players, activePlayer, boardSize]);

  // Main Canvas Render Loop (60 FPS) with DPI scale support
  useEffect(() => {
    let lastTime = performance.now();

    const render = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      rotationAngleRef.current += dt * 2.5;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const cssWidth = boardSize.width;
      const cssHeight = boardSize.height;

      const targetBufferW = Math.round(cssWidth * dpr);
      const targetBufferH = Math.round(cssHeight * dpr);
      if (canvas.width !== targetBufferW || canvas.height !== targetBufferH) {
        canvas.width = targetBufferW;
        canvas.height = targetBufferH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const cellWidth = cssWidth / cols;
      const cellHeight = cssHeight / rows;
      const baseRadius = Math.min(cellWidth, cellHeight) * 0.23;

      ctx.clearRect(0, 0, cssWidth, cssHeight);

      // 1. Draw Grid Lines
      ctx.strokeStyle = theme.gridLineColor;
      ctx.lineWidth = theme.gridLineWidth;

      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const x = c * cellWidth;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssHeight);
      }
      for (let r = 0; r <= rows; r++) {
        const y = r * cellHeight;
        ctx.moveTo(0, y);
        ctx.lineTo(cssWidth, y);
      }
      ctx.stroke();

      // 2. Draw Last Move Highlight - Bottom Plate
      if (lastMove && lastMove.row >= 0 && lastMove.row < rows && lastMove.col >= 0 && lastMove.col < cols) {
        const lx = lastMove.col * cellWidth;
        const ly = lastMove.row * cellHeight;

        // Bright high-visibility background fill
        ctx.fillStyle = `${lastMove.color}35`;
        ctx.fillRect(lx + 1.5, ly + 1.5, cellWidth - 3, cellHeight - 3);

        // Animated inner glow box
        ctx.strokeStyle = `${lastMove.color}`;
        ctx.lineWidth = 2;
        ctx.strokeRect(lx + 2.5, ly + 2.5, cellWidth - 5, cellHeight - 5);
      }

      // 3. Draw Hover & Selection highlights (only if user turn and not animating)
      if (!isAnimating && isMyTurn) {
        if (hoveredCell) {
          const { row: hr, col: hc } = hoveredCell;
          ctx.fillStyle = theme.cellHoverColor;
          ctx.fillRect(hc * cellWidth, hr * cellHeight, cellWidth, cellHeight);
        }

        if (selectedCell) {
          const { row: sr, col: sc } = selectedCell;
          const sx = sc * cellWidth;
          const sy = sr * cellHeight;

          ctx.strokeStyle = activePlayer.color;
          ctx.lineWidth = 3;
          ctx.strokeRect(sx + 2, sy + 2, cellWidth - 4, cellHeight - 4);

          ctx.fillStyle = `${activePlayer.color}25`;
          ctx.fillRect(sx, sy, cellWidth, cellHeight);
        }
      }

      // Helper function to draw a shaded 3D sphere orb
      const draw3DSphere = (cx: number, cy: number, radius: number, hexColor: string, pulse: number = 1) => {
        const r = radius * pulse;
        if (r <= 0) return;

        const grad = ctx.createRadialGradient(
          cx - r * 0.3,
          cy - r * 0.35,
          r * 0.05,
          cx,
          cy,
          r
        );

        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.2, hexColor);
        grad.addColorStop(0.85, hexColor);
        grad.addColorStop(1, '#050505');

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.shadowColor = hexColor;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      };

      // 4. Draw Orbs in Grid Cells
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = grid[r][c];
          if (cell.playerId === null || cell.orbs === 0) continue;

          const player = players.find((p) => p.id === cell.playerId) || activePlayer;
          const cellCenterX = (c + 0.5) * cellWidth;
          const cellCenterY = (r + 0.5) * cellHeight;
          const orbs = cell.orbs;
          const isCritical = orbs >= cell.criticalMass - 1;

          // Subtle vibration effect near critical mass
          const jitterX = isCritical ? (Math.random() - 0.5) * 1.5 : 0;
          const jitterY = isCritical ? (Math.random() - 0.5) * 1.5 : 0;
          const cx = cellCenterX + jitterX;
          const cy = cellCenterY + jitterY;

          if (orbs === 1) {
            const pulse = 1 + Math.sin(time * 0.003) * 0.04;
            draw3DSphere(cx, cy, baseRadius, player.color, pulse);
          } else if (orbs === 2) {
            const dist = baseRadius * 0.75;
            const angle = rotationAngleRef.current;
            const x1 = cx + Math.cos(angle) * dist;
            const y1 = cy + Math.sin(angle) * dist;
            const x2 = cx - Math.cos(angle) * dist;
            const y2 = cy - Math.sin(angle) * dist;

            draw3DSphere(x1, y1, baseRadius * 0.9, player.color);
            draw3DSphere(x2, y2, baseRadius * 0.9, player.color);
          } else if (orbs >= 3) {
            const dist = baseRadius * 0.85;
            const angle = rotationAngleRef.current * 1.2;

            for (let i = 0; i < 3; i++) {
              const a = angle + (i * Math.PI * 2) / 3;
              const ox = cx + Math.cos(a) * dist;
              const oy = cy + Math.sin(a) * dist;
              draw3DSphere(ox, oy, baseRadius * 0.85, player.color);
            }
          }
        }
      }

      // 5. Draw Last Move Highlight - Top High-Visibility Neon Frame & Radar Ping
      if (lastMove && lastMove.row >= 0 && lastMove.row < rows && lastMove.col >= 0 && lastMove.col < cols) {
        const lx = lastMove.col * cellWidth;
        const ly = lastMove.row * cellHeight;
        const lcx = lx + cellWidth * 0.5;
        const lcy = ly + cellHeight * 0.5;

        // Glowing outer border box
        ctx.strokeStyle = lastMove.color;
        ctx.lineWidth = 3;
        ctx.shadowColor = lastMove.color;
        ctx.shadowBlur = 12;
        ctx.strokeRect(lx + 2, ly + 2, cellWidth - 4, cellHeight - 4);

        // Bold corner markers for extra pop on small mobile screens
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

        // Expanding radar pulse ring around the target cell
        const radarProgress = (time % 1200) / 1200;
        const maxRadarRadius = Math.min(cellWidth, cellHeight) * 0.48;
        const radarRadius = maxRadarRadius * (0.3 + radarProgress * 0.7);
        ctx.beginPath();
        ctx.arc(lcx, lcy, radarRadius, 0, Math.PI * 2);
        ctx.strokeStyle = lastMove.color;
        ctx.lineWidth = 2 * (1 - radarProgress);
        ctx.globalAlpha = (1 - radarProgress) * 0.8;
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.shadowBlur = 0;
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

          draw3DSphere(currentX, currentY + arcOffset, baseRadius * 0.8, fo.color, 1.1);
          remainingFlying.push(fo);
        }
      }
      flyingOrbsRef.current = remainingFlying;

      // 7. Update & Draw Particles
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
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [grid, rows, cols, players, activePlayer, theme, isAnimating, isMyTurn, lastMove, hoveredCell, selectedCell, boardSize]);

  // Click & Touch handling
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isAnimating || !isMyTurn) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const col = Math.floor((x / rect.width) * cols);
    const row = Math.floor((y / rect.height) * rows);

    if (row < 0 || row >= rows || col < 0 || col >= cols) return;

    const cell = grid[row][col];
    const isValid = cell.playerId === null || cell.playerId === activePlayer.id || cell.orbs === 0;
    if (!isValid) return;

    if (confirmMoves) {
      if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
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
    if (isAnimating || !isMyTurn) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const col = Math.floor((x / rect.width) * cols);
    const row = Math.floor((y / rect.height) * rows);

    if (row >= 0 && row < rows && col >= 0 && col < cols) {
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
