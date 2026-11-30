'use client';

import { useEffect, useRef } from 'react';

interface TetrisGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLinesChange: (lines: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}

type Shape = number[][]; // 0 = vacía, 1–8 = índice de color

interface Piece {
  type: number;
  shape: Shape;
  x: number;
  y: number;
}

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const W = 480;
const H = 600;
const BOARD_W = COLS * BLOCK; // 300
const PANEL_X = BOARD_W;
const PANEL_W = W - BOARD_W; // 180

// Skin neon (fija)
const COLORS: (string | null)[] = [
  null,
  '#00ffff', // I
  '#ffff00', // O
  '#ff00ff', // T
  '#00ff00', // S
  '#ff0040', // Z
  '#00aaff', // J
  '#ff8000', // L
  '#8000ff', // N (tuerca)
];

const PIECES: (Shape | null)[] = [
  null,
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  [[8, 8, 8], [8, 0, 8], [8, 8, 8]], // N (tuerca)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

export default function TetrisGame({
  paused,
  onScoreChange,
  onLinesChange,
  onLevelChange,
  onGameOver,
}: TetrisGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Refs so the game loop always reads the latest prop values without re-running the effect
  const pausedRef = useRef(paused);
  const cbScore = useRef(onScoreChange);
  const cbLines = useRef(onLinesChange);
  const cbLevel = useRef(onLevelChange);
  const cbOver = useRef(onGameOver);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    cbScore.current = onScoreChange;
  }, [onScoreChange]);
  useEffect(() => {
    cbLines.current = onLinesChange;
  }, [onLinesChange]);
  useEffect(() => {
    cbLevel.current = onLevelChange;
  }, [onLevelChange]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    // ── State ────────────────────────────────────────────────────────────────
    let board: number[][] = [];
    let current: Piece;
    let next: Piece;
    let score = 0;
    let lines = 0;
    let level = 1;
    let dropAccum = 0;
    let dropInterval = 1000;
    let gameOver = false;

    let prevScore = -1;
    let prevLines = -1;
    let prevLevel = -1;
    let gameOverFired = false;
    let lastTime: number | null = null;
    let rafId = 0;

    // ── Logic ────────────────────────────────────────────────────────────────
    function createBoard(): number[][] {
      return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
    }

    function randomPiece(): Piece {
      const type = Math.floor(Math.random() * 8) + 1;
      const shape = PIECES[type]!.map((row) => [...row]);
      return {
        type,
        shape,
        x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
        y: 0,
      };
    }

    function collide(shape: Shape, ox: number, oy: number): boolean {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const nx = ox + c;
          const ny = oy + r;
          if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
          if (ny >= 0 && board[ny][nx]) return true;
        }
      }
      return false;
    }

    function rotateCW(shape: Shape): Shape {
      const rows = shape.length;
      const cols = shape[0].length;
      const result: Shape = Array.from({ length: cols }, () =>
        new Array<number>(rows).fill(0),
      );
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
      return result;
    }

    function tryRotate() {
      const rotated = rotateCW(current.shape);
      const kicks = [0, -1, 1, -2, 2];
      for (const kick of kicks) {
        if (!collide(rotated, current.x + kick, current.y)) {
          current.shape = rotated;
          current.x += kick;
          return;
        }
      }
    }

    function merge() {
      for (let r = 0; r < current.shape.length; r++)
        for (let c = 0; c < current.shape[r].length; c++)
          if (current.shape[r][c] && current.y + r >= 0)
            board[current.y + r][current.x + c] = current.shape[r][c];
    }

    function clearLines() {
      let cleared = 0;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every((v) => v !== 0)) {
          board.splice(r, 1);
          board.unshift(new Array<number>(COLS).fill(0));
          cleared++;
          r++;
        }
      }
      if (cleared) {
        lines += cleared;
        score += (LINE_SCORES[cleared] || 0) * level;
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 90);
      }
    }

    function ghostY(): number {
      let gy = current.y;
      while (!collide(current.shape, current.x, gy + 1)) gy++;
      return gy;
    }

    function spawn() {
      current = next;
      next = randomPiece();
      if (collide(current.shape, current.x, current.y)) gameOver = true;
    }

    function lockPiece() {
      merge();
      clearLines();
      spawn();
    }

    function softDrop() {
      if (!collide(current.shape, current.x, current.y + 1)) {
        current.y++;
        score += 1;
      } else {
        lockPiece();
      }
    }

    function hardDrop() {
      const gy = ghostY();
      score += (gy - current.y) * 2;
      current.y = gy;
      lockPiece();
    }

    function update(dt: number) {
      if (gameOver) return;
      dropAccum += dt;
      if (dropAccum >= dropInterval) {
        dropAccum = 0;
        if (!collide(current.shape, current.x, current.y + 1)) current.y++;
        else lockPiece();
      }
    }

    // ── Input ────────────────────────────────────────────────────────────────
    function onKeyDown(e: KeyboardEvent) {
      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      )
        e.preventDefault();
      if (pausedRef.current || gameOver) return;
      switch (e.code) {
        case 'ArrowLeft':
          if (!collide(current.shape, current.x - 1, current.y)) current.x--;
          break;
        case 'ArrowRight':
          if (!collide(current.shape, current.x + 1, current.y)) current.x++;
          break;
        case 'ArrowDown':
          softDrop();
          break;
        case 'ArrowUp':
        case 'KeyX':
          tryRotate();
          break;
        case 'Space':
          if (!e.repeat) hardDrop();
          break;
      }
    }

    window.addEventListener('keydown', onKeyDown);

    // ── Drawing ──────────────────────────────────────────────────────────────
    function drawBlock(
      px: number,
      py: number,
      colorIndex: number,
      size: number,
      alpha = 1,
    ) {
      if (!colorIndex) return;
      const color = COLORS[colorIndex]!;
      ctx.globalAlpha = alpha;
      // Glow solo en bloques opacos (rendimiento)
      if (alpha === 1) {
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
      }
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      ctx.fillStyle = `rgba(${r},${g},${b},0.55)`;
      ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 1.75, py + 1.75, size - 3.5, size - 3.5);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    function drawGrid() {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.5;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * BLOCK, 0);
        ctx.lineTo(c * BLOCK, ROWS * BLOCK);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * BLOCK);
        ctx.lineTo(BOARD_W, r * BLOCK);
        ctx.stroke();
      }
    }

    function drawPanel() {
      ctx.fillStyle = '#05050c';
      ctx.fillRect(PANEL_X, 0, PANEL_W, H);
      ctx.strokeStyle = '#ff00ff';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ff00ff';
      ctx.beginPath();
      ctx.moveTo(PANEL_X + 1, 0);
      ctx.lineTo(PANEL_X + 1, H);
      ctx.stroke();
      ctx.shadowBlur = 0;

      const cx = PANEL_X + PANEL_W / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';

      // NEXT
      ctx.fillStyle = '#ff00ff';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('NEXT', cx, 40);
      const NB = 24;
      const boxSize = NB * 4;
      const boxX = cx - boxSize / 2;
      const boxY = 56;
      ctx.strokeStyle = 'rgba(255,0,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(boxX - 6, boxY - 6, boxSize + 12, boxSize + 12);
      const shape = next.shape;
      const offX = (4 - shape[0].length) / 2;
      const offY = (4 - shape.length) / 2;
      for (let r = 0; r < shape.length; r++)
        for (let c = 0; c < shape[r].length; c++)
          drawBlock(
            boxX + (offX + c) * NB,
            boxY + (offY + r) * NB,
            shape[r][c],
            NB,
          );

      // Stats
      const stats: [string, string, string][] = [
        ['SCORE', score.toLocaleString('es-ES'), '#00ffff'],
        ['LINES', String(lines), '#00ff00'],
        ['LEVEL', String(level).padStart(2, '0'), '#ffff00'],
      ];
      stats.forEach(([label, value, color], i) => {
        const y = 230 + i * 90;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(label, cx, y);
        ctx.fillStyle = color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = color;
        ctx.font = 'bold 26px monospace';
        ctx.fillText(value, cx, y + 34);
        ctx.shadowBlur = 0;
      });
    }

    function draw() {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      drawGrid();

      // board
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          drawBlock(c * BLOCK, r * BLOCK, board[r][c], BLOCK);

      if (!gameOver) {
        // ghost
        const gy = ghostY();
        for (let r = 0; r < current.shape.length; r++)
          for (let c = 0; c < current.shape[r].length; c++)
            drawBlock(
              (current.x + c) * BLOCK,
              (gy + r) * BLOCK,
              current.shape[r][c],
              BLOCK,
              0.2,
            );
        // current piece
        for (let r = 0; r < current.shape.length; r++)
          for (let c = 0; c < current.shape[r].length; c++)
            drawBlock(
              (current.x + c) * BLOCK,
              (current.y + r) * BLOCK,
              current.shape[r][c],
              BLOCK,
            );
      }

      drawPanel();
    }

    // ── Loop ─────────────────────────────────────────────────────────────────
    function loop(ts: number) {
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
      lastTime = ts;

      if (!pausedRef.current) update(dt);
      draw();

      // Notify React of state changes
      if (score !== prevScore) {
        cbScore.current(score);
        prevScore = score;
      }
      if (lines !== prevLines) {
        cbLines.current(lines);
        prevLines = lines;
      }
      if (level !== prevLevel) {
        cbLevel.current(level);
        prevLevel = level;
      }
      if (gameOver && !gameOverFired) {
        gameOverFired = true;
        cbOver.current(score);
      }

      rafId = requestAnimationFrame(loop);
    }

    function initGame() {
      board = createBoard();
      score = 0;
      lines = 0;
      level = 1;
      dropInterval = 1000;
      dropAccum = 0;
      gameOver = false;
      next = randomPiece();
      spawn();
    }

    initGame();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'contain',
      }}
    />
  );
}
