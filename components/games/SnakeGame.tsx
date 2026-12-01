'use client';

import { useEffect, useRef } from 'react';
import {
  FRUITS,
  FRUIT_NAMES,
  FRUITS_SRC,
  type FruitName,
} from '@/components/games/snake/sprites';

interface SnakeGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLevelChange: (level: number) => void;
  onLengthChange: (length: number) => void;
  onGameOver: (finalScore: number) => void;
}

interface Cell {
  col: number;
  row: number;
}
type Dir = 'up' | 'down' | 'left' | 'right';
interface Fruit extends Cell {
  name: FruitName;
}

const CANVAS_W = 800;
const CANVAS_H = 600;
const CELL = 25;
const COLS = 32;
const ROWS = 23;
const BOARD_Y = 25; // la fila 0 (25 px) es el HUD del canvas

const BASE_STEP_MS = 140;
const STEP_DEC_MS = 12;
const MIN_STEP_MS = 60;
const FRUITS_PER_LEVEL = 5;
const MAX_DT_MS = 250;
const MAX_QUEUE = 2;

const GREEN = '#00ff88';
const HEAD = '#b8ffe0';
const MAGENTA = '#ff2bd6';

const KEY_TO_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DELTA: Record<Dir, Cell> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

function stepMsFor(level: number): number {
  return Math.max(MIN_STEP_MS, BASE_STEP_MS - (level - 1) * STEP_DEC_MS);
}

export default function SnakeGame({
  paused,
  onScoreChange,
  onLevelChange,
  onLengthChange,
  onGameOver,
}: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Refs so the game loop always reads the latest prop values without re-running the effect
  const pausedRef = useRef(paused);
  const cbScore = useRef(onScoreChange);
  const cbLevel = useRef(onLevelChange);
  const cbLength = useRef(onLengthChange);
  const cbOver = useRef(onGameOver);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    cbScore.current = onScoreChange;
  }, [onScoreChange]);
  useEffect(() => {
    cbLevel.current = onLevelChange;
  }, [onLevelChange]);
  useEffect(() => {
    cbLength.current = onLengthChange;
  }, [onLengthChange]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    // ── Sprite sheet ─────────────────────────────────────────────────────────
    // The game doesn't wait for it: until it loads, fruit uses the magenta fallback.
    let spritesReady = false;
    const sheet = new Image();
    sheet.onload = () => {
      spritesReady = true;
    };
    sheet.onerror = () => {
      console.error(`SnakeGame: no se pudo cargar ${FRUITS_SRC}`);
    };
    sheet.src = FRUITS_SRC;

    // ── State ────────────────────────────────────────────────────────────────
    let snake: Cell[] = [];
    let dir: Dir = 'right';
    let turnQueue: Dir[] = [];
    let fruit: Fruit | null = null;
    let score = 0;
    let level = 1;
    let eaten = 0;
    let started = false;
    let state: 'playing' | 'gameover' | 'win' = 'playing';
    let acc = 0;

    let prevScore = -1;
    let prevLevel = -1;
    let prevLength = -1;
    let gameOverFired = false;

    function spawnFruit(): Fruit | null {
      const occupied = new Set(snake.map((c) => c.row * COLS + c.col));
      const free: Cell[] = [];
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          if (!occupied.has(row * COLS + col)) free.push({ col, row });
        }
      }
      if (free.length === 0) return null;
      const cell = free[Math.floor(Math.random() * free.length)];
      const name = FRUIT_NAMES[Math.floor(Math.random() * FRUIT_NAMES.length)];
      return { ...cell, name };
    }

    function initGame() {
      const midCol = Math.floor(COLS / 2);
      const midRow = Math.floor(ROWS / 2);
      snake = [
        { col: midCol, row: midRow },
        { col: midCol - 1, row: midRow },
        { col: midCol - 2, row: midRow },
      ];
      dir = 'right';
      turnQueue = [];
      score = 0;
      level = 1;
      eaten = 0;
      started = false;
      state = 'playing';
      acc = 0;
      fruit = spawnFruit();
    }

    // ── Input ────────────────────────────────────────────────────────────────
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'))
        return;
      const d = KEY_TO_DIR[e.code];
      if (!d) return;
      e.preventDefault();
      if (pausedRef.current || state !== 'playing') return;

      // Validate against the last queued turn, not the current dir,
      // so two quick turns can never reverse the snake onto itself.
      const last = turnQueue.length > 0 ? turnQueue[turnQueue.length - 1] : dir;
      if (d === OPPOSITE[last]) return;
      if (d === last) {
        started = true;
        return;
      }
      if (turnQueue.length < MAX_QUEUE) turnQueue.push(d);
      started = true;
    }
    window.addEventListener('keydown', onKeyDown);

    // ── Logic ────────────────────────────────────────────────────────────────
    function stepOnce() {
      const next = turnQueue.shift();
      if (next) dir = next;

      const head = snake[0];
      const nh: Cell = {
        col: head.col + DELTA[dir].col,
        row: head.row + DELTA[dir].row,
      };

      if (nh.col < 0 || nh.col >= COLS || nh.row < 0 || nh.row >= ROWS) {
        state = 'gameover';
        return;
      }

      const eats = fruit !== null && fruit.col === nh.col && fruit.row === nh.row;
      // The tail moves out of the way this step unless the snake grows.
      const body = eats ? snake : snake.slice(0, -1);
      if (body.some((c) => c.col === nh.col && c.row === nh.row)) {
        state = 'gameover';
        return;
      }

      snake.unshift(nh);
      if (!eats) {
        snake.pop();
        return;
      }

      score += 10 * level;
      eaten += 1;
      if (eaten % FRUITS_PER_LEVEL === 0) level += 1;

      fruit = spawnFruit();
      if (fruit === null) state = 'win';
    }

    function update(dtMs: number) {
      if (state !== 'playing' || !started) return;
      acc += dtMs;
      const stepMs = stepMsFor(level);
      if (acc >= stepMs) {
        // At most one step per frame.
        acc = Math.min(acc - stepMs, stepMs);
        stepOnce();
      }
    }

    // ── Draw ─────────────────────────────────────────────────────────────────
    function drawGrid() {
      ctx.strokeStyle = 'rgba(0,255,136,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 1; c < COLS; c++) {
        const x = c * CELL + 0.5;
        ctx.moveTo(x, BOARD_Y);
        ctx.lineTo(x, CANVAS_H);
      }
      for (let r = 1; r < ROWS; r++) {
        const y = BOARD_Y + r * CELL + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0,255,136,0.45)';
      ctx.strokeRect(0.5, BOARD_Y + 0.5, CANVAS_W - 1, CANVAS_H - BOARD_Y - 1);
    }

    function drawFruit() {
      if (!fruit) return;
      const x = fruit.col * CELL;
      const y = BOARD_Y + fruit.row * CELL;

      if (spritesReady) {
        const f = FRUITS[fruit.name];
        const scale = Math.min((CELL - 1) / f.w, (CELL - 1) / f.h);
        const dw = f.w * scale;
        const dh = f.h * scale;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          sheet,
          f.x,
          f.y,
          f.w,
          f.h,
          x + (CELL - dw) / 2,
          y + (CELL - dh) / 2,
          dw,
          dh,
        );
        return;
      }

      ctx.save();
      ctx.fillStyle = MAGENTA;
      ctx.shadowColor = MAGENTA;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x + CELL / 2, y + CELL / 2, CELL / 2 - 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawSnake() {
      ctx.save();
      ctx.shadowColor = GREEN;
      ctx.shadowBlur = 10;

      ctx.fillStyle = GREEN;
      ctx.beginPath();
      for (let i = 1; i < snake.length; i++) {
        const c = snake[i];
        ctx.rect(c.col * CELL + 2, BOARD_Y + c.row * CELL + 2, CELL - 4, CELL - 4);
      }
      ctx.fill();

      const h = snake[0];
      const hx = h.col * CELL;
      const hy = BOARD_Y + h.row * CELL;
      ctx.fillStyle = HEAD;
      ctx.fillRect(hx + 1, hy + 1, CELL - 2, CELL - 2);
      ctx.restore();

      // Eyes, offset toward the movement direction.
      const d = DELTA[dir];
      const cx = hx + CELL / 2 + d.col * 4;
      const cy = hy + CELL / 2 + d.row * 4;
      const px = d.row !== 0 ? 5 : 0;
      const py = d.col !== 0 ? 5 : 0;
      ctx.fillStyle = '#05050f';
      ctx.fillRect(cx - px - 2, cy - py - 2, 4, 4);
      ctx.fillRect(cx + px - 2, cy + py - 2, 4, 4);
    }

    function drawHud() {
      ctx.fillStyle = '#05050f';
      ctx.fillRect(0, 0, CANVAS_W, BOARD_Y);
      ctx.font = 'bold 14px monospace';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = GREEN;
      ctx.textAlign = 'left';
      ctx.fillText('SCORE ' + score, 10, BOARD_Y / 2);
      ctx.textAlign = 'center';
      ctx.fillText('NIVEL ' + level, CANVAS_W / 2, BOARD_Y / 2);
      ctx.textAlign = 'right';
      ctx.fillText('LONGITUD ' + snake.length, CANVAS_W - 10, BOARD_Y / 2);
    }

    function drawStartHint() {
      ctx.save();
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(184,255,224,0.85)';
      ctx.shadowColor = GREEN;
      ctx.shadowBlur = 8;
      ctx.fillText(
        'PULSA UNA FLECHA O WASD PARA EMPEZAR',
        CANVAS_W / 2,
        BOARD_Y + (ROWS * CELL) / 2 + 3 * CELL,
      );
      ctx.restore();
    }

    function draw() {
      ctx.fillStyle = '#05050f';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      drawGrid();
      drawFruit();
      drawSnake();
      drawHud();
      if (!started && state === 'playing') drawStartHint();
    }

    // ── Loop ─────────────────────────────────────────────────────────────────
    let rafId = 0;
    let lastTime: number | null = null;

    function loop(ts: number) {
      const dtMs = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT_MS);
      lastTime = ts;

      if (!pausedRef.current) update(dtMs);
      draw();

      // Notify React of state changes
      if (score !== prevScore) {
        cbScore.current(score);
        prevScore = score;
      }
      if (level !== prevLevel) {
        cbLevel.current(level);
        prevLevel = level;
      }
      if (snake.length !== prevLength) {
        cbLength.current(snake.length);
        prevLength = snake.length;
      }
      if (state !== 'playing' && !gameOverFired) {
        gameOverFired = true;
        cbOver.current(score);
      }

      rafId = requestAnimationFrame(loop);
    }

    initGame();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      sheet.onload = null;
      sheet.onerror = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: 'contain',
      }}
    />
  );
}
