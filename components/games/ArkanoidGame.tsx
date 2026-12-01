'use client';

import { useEffect, useRef } from 'react';
import { LEVELS } from './arkanoid/levels';
import {
  EXPLOSION_DURATION,
  EXPLOSION_FRAMES,
  SPRITESHEET_SRC,
  drawFrame,
  drawSprite,
  type BlockColor,
} from './arkanoid/spritesheet';

interface ArkanoidGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Ball extends Rect {
  vx: number;
  vy: number;
}
interface Block extends Rect {
  color: BlockColor;
  alive: boolean;
}
interface Explosion extends Rect {
  color: BlockColor;
  elapsed: number;
}

const W = 800;
const H = 600;

const PADDLE_SPEED = 400;
const BLOCK_COLS = 10;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_ORIGIN_X = (W - BLOCK_COLS * BLOCK_W) / 2;
const BLOCKS_ORIGIN_Y = 80;
const BASE_BALL_VX = 200;
const BASE_BALL_VY = -300;

export default function ArkanoidGame({
  paused,
  onScoreChange,
  onLivesChange,
  onLevelChange,
  onGameOver,
}: ArkanoidGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Refs so the game loop always reads the latest prop values without re-running the effect
  const pausedRef = useRef(paused);
  const cbScore = useRef(onScoreChange);
  const cbOver = useRef(onGameOver);
  const cbLives = useRef(onLivesChange);
  const cbLevel = useRef(onLevelChange);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    cbScore.current = onScoreChange;
  }, [onScoreChange]);
  useEffect(() => {
    cbOver.current = onGameOver;
  }, [onGameOver]);
  useEffect(() => {
    cbLives.current = onLivesChange;
  }, [onLivesChange]);
  useEffect(() => {
    cbLevel.current = onLevelChange;
  }, [onLevelChange]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    // ── Assets ───────────────────────────────────────────────────────────────
    const sheet = new Image();
    let sheetLoaded = false;

    const bounceSound = new Audio('/games/arkanoid/sounds/ball-bounce.mp3');
    const breakSound = new Audio('/games/arkanoid/sounds/break-sound.mp3');
    const activeSounds = new Set<HTMLAudioElement>();

    function playSound(base: HTMLAudioElement) {
      const s = base.cloneNode() as HTMLAudioElement;
      activeSounds.add(s);
      s.addEventListener('ended', () => activeSounds.delete(s));
      // Autoplay may be blocked before the first user interaction
      s.play().catch(() => activeSounds.delete(s));
    }

    // ── State ────────────────────────────────────────────────────────────────
    const paddle: Rect = { x: 0, y: 560, w: 81, h: 14 };
    const ball: Ball = { x: 0, y: 0, w: 16, h: 16, vx: 0, vy: 0 };
    let blocks: Block[] = [];
    let explosions: Explosion[] = [];
    let state: 'playing' | 'gameover' | 'win' = 'playing';
    let score = 0;
    let lives = 3;
    let level = 1;

    let prevScore = -1;
    let prevLives = -1;
    let prevLevel = -1;
    let gameOverFired = false;

    function resetBall() {
      const speed = LEVELS[level - 1].speed;
      ball.x = paddle.x + (paddle.w - ball.w) / 2;
      ball.y = paddle.y - ball.h;
      ball.vx = BASE_BALL_VX * speed;
      ball.vy = BASE_BALL_VY * speed;
    }

    function loadLevel(n: number) {
      level = n;
      blocks = LEVELS[n - 1].blocks.map((b) => ({
        x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
        y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
        w: BLOCK_W,
        h: BLOCK_H,
        color: b.color,
        alive: true,
      }));
      explosions = [];
      resetBall();
    }

    function collideAABB(r: Rect) {
      return (
        ball.x < r.x + r.w &&
        ball.x + ball.w > r.x &&
        ball.y < r.y + r.h &&
        ball.y + ball.h > r.y
      );
    }

    // ── Input ────────────────────────────────────────────────────────────────
    const keys = { ArrowLeft: false, ArrowRight: false };

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        keys[e.key] = true;
        e.preventDefault();
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') keys[e.key] = false;
    }
    function onMouseMove(e: MouseEvent) {
      if (pausedRef.current || state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
      paddle.x = Math.max(0, Math.min(W - paddle.w, mouseX - paddle.w / 2));
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);

    // ── Update ───────────────────────────────────────────────────────────────
    function update(dt: number) {
      if (state !== 'playing') return;

      // Paddle
      if (keys.ArrowLeft) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
      if (keys.ArrowRight)
        paddle.x = Math.min(W - paddle.w, paddle.x + PADDLE_SPEED * dt);

      // Ball movement
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Wall bounces (left, right, top)
      if (ball.x <= 0) {
        ball.x = 0;
        ball.vx = Math.abs(ball.vx);
        playSound(bounceSound);
      }
      if (ball.x + ball.w >= W) {
        ball.x = W - ball.w;
        ball.vx = -Math.abs(ball.vx);
        playSound(bounceSound);
      }
      if (ball.y <= 0) {
        ball.y = 0;
        ball.vy = Math.abs(ball.vy);
        playSound(bounceSound);
      }

      // Paddle bounce (+8 px tolerance from the original)
      if (
        ball.vy > 0 &&
        ball.x + ball.w > paddle.x &&
        ball.x < paddle.x + paddle.w &&
        ball.y + ball.h >= paddle.y &&
        ball.y + ball.h <= paddle.y + paddle.h + 8
      ) {
        ball.y = paddle.y - ball.h;
        ball.vy = -Math.abs(ball.vy);
        playSound(bounceSound);
      }

      // Block collisions — one block per frame
      for (const block of blocks) {
        if (!block.alive || !collideAABB(block)) continue;
        block.alive = false;
        explosions.push({
          x: block.x,
          y: block.y,
          w: block.w,
          h: block.h,
          color: block.color,
          elapsed: 0,
        });
        score += 10;
        ball.vy = -ball.vy;
        playSound(breakSound);
        if (blocks.every((b) => !b.alive)) {
          if (level < LEVELS.length) loadLevel(level + 1);
          else state = 'win';
        }
        break;
      }

      // Explosions
      for (const exp of explosions) exp.elapsed += dt * 1000;
      explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

      // Ball lost
      if (state === 'playing' && ball.y > H) {
        lives--;
        if (lives <= 0) {
          lives = 0;
          state = 'gameover';
        } else {
          resetBall();
        }
      }
    }

    // ── Draw ─────────────────────────────────────────────────────────────────
    function draw() {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      if (!sheetLoaded) return;

      for (const block of blocks) {
        if (block.alive)
          drawSprite(ctx, sheet, `block_${block.color}`, block.x, block.y, block.w, block.h);
      }

      for (const exp of explosions) {
        const frameIndex = Math.min(
          Math.floor((exp.elapsed / EXPLOSION_DURATION) * 4),
          3,
        );
        drawFrame(ctx, sheet, EXPLOSION_FRAMES[exp.color][frameIndex], exp.x, exp.y, exp.w, exp.h);
      }

      drawSprite(ctx, sheet, 'paddle', paddle.x, paddle.y, paddle.w, paddle.h);
      drawSprite(ctx, sheet, 'ball', ball.x, ball.y, ball.w, ball.h);

      // HUD (canvas). No GAME OVER / win overlay: the React modal replaces it.
      if (state === 'playing') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('Score: ' + score, 10, 10);
        ctx.textAlign = 'center';
        ctx.fillText('Nivel: ' + level, W / 2, 10);
        const ballSize = 16;
        const ballSpacing = 4;
        for (let i = 0; i < lives; i++) {
          const bx = W - 10 - (lives - i) * (ballSize + ballSpacing);
          drawSprite(ctx, sheet, 'ball', bx, 10, ballSize, ballSize);
        }
      }
    }

    // ── Loop ─────────────────────────────────────────────────────────────────
    let rafId = 0;
    let lastTime: number | null = null;

    function loop(ts: number) {
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;

      if (!pausedRef.current) update(dt);
      draw();

      // Notify React of state changes
      if (score !== prevScore) {
        cbScore.current(score);
        prevScore = score;
      }
      if (lives !== prevLives) {
        cbLives.current(lives);
        prevLives = lives;
      }
      if (level !== prevLevel) {
        cbLevel.current(level);
        prevLevel = level;
      }
      if (state !== 'playing' && !gameOverFired) {
        gameOverFired = true;
        cbOver.current(score);
      }

      rafId = requestAnimationFrame(loop);
    }

    paddle.x = (W - paddle.w) / 2;
    loadLevel(1);
    draw();

    sheet.onload = () => {
      sheetLoaded = true;
      rafId = requestAnimationFrame(loop);
    };
    sheet.onerror = () => console.error('Failed to load Arkanoid spritesheet');
    sheet.src = SPRITESHEET_SRC;

    return () => {
      cancelAnimationFrame(rafId);
      sheet.onload = null;
      sheet.onerror = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      for (const s of activeSounds) s.pause();
      activeSounds.clear();
      bounceSound.pause();
      breakSound.pause();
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
