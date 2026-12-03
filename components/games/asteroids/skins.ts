import type { SkinId } from '@/lib/skins';

export interface AsteroidsPalette {
  /** Fondo del canvas. */
  bg: string;
  /** Líneas de la cuadrícula de fondo (decoración). */
  grid: string;
  /** Separación de la cuadrícula en px; 0 = sin cuadrícula. */
  gridStep: number;
  /** Contorno de la nave. */
  ship: string;
  /** Relleno interior de la nave; null = sin relleno. */
  shipFill: string | null;
  /** Llama del propulsor. */
  thrust: string;
  /** Contorno de los asteroides. */
  asteroid: string;
  /** Relleno interior de los asteroides; null = sin relleno. */
  asteroidFill: string | null;
  /** Patrón de trazo de los asteroides; [] = línea continua. */
  asteroidDash: number[];
  /** Balas. */
  bullet: string;
  /** Forma de las balas: círculo o cuadrado de bordes duros. */
  bulletShape: 'circle' | 'square';
  /** Partículas de explosión (se desvanecen con globalAlpha). */
  particle: string;
  /** Texto del HUD del canvas. */
  hudText: string;
  /** Iconos de vidas del HUD. */
  lifeIcon: string;
  /** Grosor de línea de nave y asteroides (el icono de vida usa 0.8x). */
  lineWidth: number;
  /** Unión de líneas: 'round' suave, 'miter' bordes duros. */
  lineJoin: CanvasLineJoin;
  /** Desactiva el suavizado de imagen (estilo retro). */
  pixelated: boolean;
  /** shadowBlur; 0 = sin glow. */
  glow: number;
}

export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsPalette> = {
  // Vector blanco original sobre negro: aspecto idéntico al juego previo.
  classic: {
    bg: '#000',
    grid: '#000',
    gridStep: 0,
    ship: '#fff',
    shipFill: null,
    thrust: 'rgba(255, 130, 0, 0.85)',
    asteroid: '#fff',
    asteroidFill: null,
    asteroidDash: [],
    bullet: '#fff',
    bulletShape: 'circle',
    particle: '#fff',
    hudText: '#fff',
    lifeIcon: '#fff',
    lineWidth: 1.5,
    lineJoin: 'round',
    pixelated: false,
    glow: 0,
  },
  // Paleta de la plataforma; acento cyan (color del juego en el catálogo).
  neon: {
    bg: '#05050f',
    grid: '#05131d',
    gridStep: 40,
    ship: '#00f5ff',
    shipFill: 'rgba(0, 245, 255, 0.12)',
    thrust: '#ff006e',
    asteroid: '#ff006e',
    asteroidFill: 'rgba(255, 0, 110, 0.12)',
    asteroidDash: [],
    bullet: '#f5ff00',
    bulletShape: 'circle',
    particle: '#00ff88',
    hudText: '#00f5ff',
    lifeIcon: '#00f5ff',
    lineWidth: 1.5,
    lineJoin: 'round',
    pixelated: false,
    glow: 12,
  },
  // Fósforo verde CRT: 4 tonos de un solo matiz + fondo, sin glow.
  retro: {
    bg: '#020a04',
    grid: '#0a2a12',
    gridStep: 40,
    ship: '#33ff66',
    shipFill: null,
    thrust: '#1fcc4d',
    asteroid: '#1fcc4d',
    asteroidFill: null,
    asteroidDash: [6, 3],
    bullet: '#33ff66',
    bulletShape: 'square',
    particle: '#19993a',
    hudText: '#33ff66',
    lifeIcon: '#33ff66',
    lineWidth: 2,
    lineJoin: 'miter',
    pixelated: true,
    glow: 0,
  },
};
