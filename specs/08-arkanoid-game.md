# SPEC 08 — Integración del juego Arkanoid

> **Estado:** Implementado
> **Depende de:** 06-games-table-leaderboard-supabase
> **Fecha:** 2026-12-01
> **Objetivo:** Portar el Arkanoid de `references/started-games/04-arkanoid` como juego jugable
> `arkanoid` en la plataforma, con su fila en `games` y el guardado de scores en Supabase.

---

## Scope

**In:**

- Insertar la fila `arkanoid` en la tabla `games` de Supabase.
- Copiar los assets a `public/games/arkanoid/`:
  - `spritesheet-breakout.png`
  - `sounds/ball-bounce.mp3` y `sounds/break-sound.mp3`
- Portar `assets/spritesheet.js` a `components/games/arkanoid/spritesheet.ts`:
  constantes `SPRITES`, `EXPLOSION_FRAMES` y `EXPLOSION_DURATION` tipadas, y helpers
  `drawSprite`/`drawFrame` que reciben la imagen como parámetro.
- Portar `levels.js` a `components/games/arkanoid/levels.ts` con `LEVELS` tipado
  (5 niveles, mismos patrones y multiplicadores de velocidad).
- Crear `components/games/ArkanoidGame.tsx` — componente `"use client"` con un único
  canvas de 800×600, portado de `references/started-games/04-arkanoid/game.js`:
  - Paleta controlada con ratón y con `←`/`→`.
  - Pelota con rebotes en paredes, paleta y bloques.
  - 3 vidas, 10 puntos por bloque y 5 niveles con aceleración.
  - Animación de explosión de 4 frames al romper un bloque.
  - Sonidos de rebote y de rotura.
  - HUD del canvas intacto: score, nivel y vidas como pelotas.
  - Props: `paused`, `onScoreChange`, `onLivesChange`, `onLevelChange`, `onGameOver`.
- Game over en dos casos, ambos disparan `onGameOver(score)` una sola vez:
  - `lives` llega a 0.
  - Se completa el nivel 5.
- Crear `app/games/arkanoid/play/page.tsx` — play-page específica basada en la de
  Asteroids:
  - HUD React con Jugador, Puntuación, Vidas y Nivel.
  - Botones PAUSA/REANUDAR, FIN y SALIR.
  - Modal de game over con nombre pre-rellenado desde `av_player_name`.
  - Insert en `scores` con `game_id: 'arkanoid'` y `user_id: null`.
  - Botón de guardar deshabilitado tras el envío; aviso y reintento si el insert falla.

**Fuera de alcance:**

- Overlay de pausa propio y su selector de nivel 1–5.
- Teclas `P`/`Esc` para pausar — la pausa solo se controla desde la plataforma.
- Overlays de canvas "GAME OVER" y "¡Completaste el juego!".
- Modo infinito o vuelta al nivel 1 tras completar el nivel 5.
- Cover nueva — se reutiliza `cover-bricks`.
- Cambios en la fila placeholder `bloque-buster`.
- Corregir el `game_id` de Asteroids (`asteroids` vs fila `asteroides`) — va en otro spec.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.

---

## Data model

### Fila en `games` (Supabase)

No cambia el esquema del spec 06. Solo se inserta una fila:

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, sort_order)
VALUES (
  'arkanoid', 'ARKANOID', 'Rompe muros de ladrillos con una sola pelota.',
  'Mueve la paleta con el ratón o las flechas y rebota la pelota para destruir cada bloque del muro. Son cinco niveles con patrones distintos (parrilla, pirámide, ajedrez, huecos y marco en cruz) y en cada uno la pelota va un 10 % más rápida. Tienes tres vidas: no dejes que la pelota caiga.',
  'ARCADE', 'cover-bricks', 'yellow', 10
);
```

`sort_order` es `NOT NULL`; se usa `10`, el siguiente libre tras `tetris` (9).

Los scores usan la tabla `scores` existente con `game_id = 'arkanoid'`.

### Props de `ArkanoidGame`

```ts
interface ArkanoidGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLivesChange: (lives: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}
```

### Datos portados

```ts
// components/games/arkanoid/spritesheet.ts
type BlockColor = 'gray' | 'red' | 'yellow' | 'cyan' | 'magenta' | 'hotpink' | 'green';
interface Frame { sx: number; sy: number; sw: number; sh: number }
export const SPRITES: { paddle: Frame; ball: Frame; blocks: Record<BlockColor, Frame> };
export const EXPLOSION_FRAMES: Record<BlockColor, Frame[]>; // 4 frames por color
export const EXPLOSION_DURATION = 150; // ms
export const SPRITESHEET_SRC = '/games/arkanoid/spritesheet-breakout.png';

// components/games/arkanoid/levels.ts
interface LevelBlock { col: number; row: number; color: BlockColor }
interface Level { speed: number; blocks: LevelBlock[] }
export const LEVELS: Level[]; // 5 niveles, speed 1.00 → 1.46
```

### Estado interno del componente

Variables locales dentro del `useEffect`, sin estado React:

```ts
interface Rect { x: number; y: number; w: number; h: number }
interface Ball extends Rect { vx: number; vy: number }
interface Block extends Rect { color: BlockColor; alive: boolean }
interface Explosion extends Rect { color: BlockColor; elapsed: number }

const paddle: Rect;        // { y: 560, w: 81, h: 14 }
const ball: Ball;          // { w: 16, h: 16 }, v base (200, −300) × level.speed
let blocks: Block[];
let explosions: Explosion[];
let score: number, lives: number, level: number; // lives inicia en 3, level en 1
let state: 'playing' | 'gameover' | 'win';
```

Constantes conservadas del original: `PADDLE_SPEED = 400`, `BLOCK_W = 64`,
`BLOCK_H = 24`, `BLOCKS_ORIGIN_Y = 80`, `BASE_BALL_VX = 200`, `BASE_BALL_VY = -300`.

Convenciones:

- Coordenadas en px del canvas, origen arriba a la izquierda.
- Velocidades en px/s; `dt` en segundos, limitado a 0,05 s por frame.
- La posición del ratón se escala con `canvas.width / rect.width` para funcionar con el CRT.

---

## Implementation plan

1. **Insertar la fila `arkanoid` en `games`.** Ejecutar el `INSERT` del data model
   (MCP de Supabase con confirmación, o SQL Editor).
   Verificación: `/games` muestra la card de Arkanoid con `cover-bricks`.
   `/games/arkanoid` muestra el detalle y el estado vacío "Sé el primero en entrar
   al salón de la fama".

2. **Copiar assets y portar datos.** Copiar `spritesheet-breakout.png` y `sounds/`
   a `public/games/arkanoid/`. Crear `components/games/arkanoid/spritesheet.ts` y
   `components/games/arkanoid/levels.ts` con los tipos del data model.
   Verificación: `npm run build` sin errores de TypeScript;
   `/games/arkanoid/spritesheet-breakout.png` responde 200 en dev.

3. **Esqueleto de `components/games/ArkanoidGame.tsx`.** Partir de la plantilla del
   skill `add-game`: canvas 800×600, props a refs, loop con `requestAnimationFrame`,
   cleanup de listeners y del RAF. Cargar el spritesheet con `new Image()` y no
   dibujar sprites hasta `onload`. Dibuja fondo negro y los bloques del nivel 1.
   Verificación: `npm run build` sin errores de TypeScript.

4. **Crear `app/games/arkanoid/play/page.tsx`.** Partir de la plantilla de play-page
   con `GAME_ID = 'arkanoid'` y `dynamic(..., { ssr: false })`.
   HUD con Jugador, Puntuación, Vidas y Nivel.
   Verificación: `/games/arkanoid/play` carga sin errores de SSR y muestra los
   bloques del nivel 1 dentro del CRT.

5. **Paleta, pelota y colisiones.** Portar input de ratón (con escala) y `←`/`→`
   con `preventDefault`, movimiento de pelota, rebotes en paredes y paleta,
   `collideAABB` con un bloque por frame, `score += 10` y pérdida de vida.
   Verificación: la paleta sigue al ratón y a las flechas; romper un bloque suma 10;
   perder la pelota resta una vida y la recoloca sobre la paleta.

6. **Niveles, explosiones y sonidos.** Portar `loadLevel` con avance al vaciar el
   muro, la animación de 4 frames y los `Audio` desde `/games/arkanoid/sounds/`.
   Al completar el nivel 5, `state = 'win'`. Eliminar overlays de pausa, game over
   y victoria, y las teclas `P`/`Esc`.
   Verificación: vaciar el nivel 1 carga el 2 con pelota más rápida; se oye el
   rebote y la rotura; al romper un bloque se ve la explosión.

7. **HUD del canvas y callbacks.** Conservar el HUD del canvas (score, nivel, vidas).
   Disparar `onScoreChange`, `onLivesChange` y `onLevelChange` solo cuando cambian,
   y `onGameOver(score)` una vez cuando `state` pasa a `'gameover'` o `'win'`.
   Pausa: con `paused` activo se dibuja pero no se actualiza; la paleta tampoco
   se mueve con el ratón.
   Verificación: el HUD React coincide con el del canvas; PAUSA congela pelota y
   paleta; perder las 3 vidas abre el modal.

8. **Guardado de score.** Verificar en la play-page el flujo del modal:
   pre-relleno desde `av_player_name`, insert en `scores`, botón deshabilitado
   tras guardar, aviso si falla y JUGAR DE NUEVO remontando el componente con `gameKey`.
   Verificación: el score guardado aparece en `/games/arkanoid` y en el tab ARKANOID
   de `/hall-of-fame` al recargar.

---

## Acceptance criteria

- [x] La fila `arkanoid` existe en la tabla `games` con los valores del data model.
- [x] `/games` muestra la card de Arkanoid con la cover `cover-bricks` y la categoría `ARCADE`.
- [x] El filtro ARCADE de `/games` muestra la card de Arkanoid.
- [x] `/games/arkanoid` muestra el título, la descripción larga y el leaderboard top 10.
- [x] Sin scores, `/games/arkanoid` muestra "Sé el primero en entrar al salón de la fama".
- [x] `/games/arkanoid/play` carga sin errores de SSR ni de consola.
- [x] El canvas mide 800×600 y dibuja bloques, paleta y pelota con sprites del spritesheet.
- [x] La paleta sigue al ratón dentro del CRT y se mueve con `←`/`→`.
- [x] Las flechas no hacen scroll de la página.
- [x] La pelota rebota en las paredes laterales, el techo, la paleta y los bloques.
- [x] Romper un bloque suma exactamente 10 puntos y muestra la explosión de 4 frames.
- [x] Se oye un sonido al rebotar y otro al romper un bloque.
- [x] Perder la pelota resta una vida y la recoloca sobre la paleta.
- [x] Vaciar el muro carga el siguiente nivel con su patrón y la pelota más rápida.
- [x] Los 5 niveles tienen los patrones del original: parrilla, pirámide, ajedrez, huecos y marco en cruz.
- [x] El HUD del canvas muestra score, nivel y vidas como pelotas.
- [x] El HUD React muestra Jugador, Puntuación, Vidas y Nivel con los mismos valores que el canvas.
- [x] PAUSA congela pelota, paleta y explosiones; REANUDAR los reactiva.
- [x] `P` y `Esc` no pausan el juego.
- [x] No existe overlay de pausa propio ni selector de nivel.
- [x] No se dibuja overlay "GAME OVER" ni "¡Completaste el juego!" en el canvas.
- [x] Al perder la tercera vida se abre el modal de game over con la puntuación final.
- [x] Al completar el nivel 5 se abre el modal de game over con la puntuación final.
- [x] El modal pre-rellena el nombre desde `av_player_name` si existe.
- [x] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'arkanoid'` y `user_id = null`.
- [x] Tras guardar, el botón desaparece y no se puede insertar dos veces.
- [x] El score guardado aparece en `/games/arkanoid` y en el tab ARKANOID de `/hall-of-fame` al recargar.
- [x] JUGAR DE NUEVO reinicia bloques, puntuación, vidas (3) y nivel (1).
- [x] Salir de la play-page no deja sonidos ni listeners activos.
- [x] `/games/asteroids/play` y `/games/tetris/play` siguen funcionando sin cambios.
- [x] `npm run build` completa sin errores de TypeScript.

---

## Decisions

- **Sí: `id` nuevo `arkanoid` en vez de reutilizar `bloque-buster`.** Mismo criterio
  que Tetris frente a `caida`: el placeholder queda intacto y el juego real tiene su fila.
- **No: Reutilizar la fila `bloque-buster`.** Mezclaría textos de placeholder con el
  juego portado y obligaría a una ruta `/games/bloque-buster/play`.
- **Sí: Color `yellow`.** Diferencia la card de `bloque-buster` (cyan), que usa la misma cover.
- **Sí: Reutilizar `cover-bricks`.** Ya existe en `app/globals.css` y representa un muro de ladrillos.
- **Sí: Un único canvas 800×600 con el HUD del original.** Es el tamaño para el que
  está pensado el CRT; sigue el "doble HUD" del spec 05.
- **Sí: Spritesheet y sonidos en `public/games/arkanoid/`.** Se sirven como estáticos;
  los datos (`SPRITES`, `LEVELS`) se portan a TypeScript tipado.
- **No: Cachear el spritesheet en un canvas offscreen como el original.** `drawImage`
  sobre un `HTMLImageElement` cargado basta; el offscreen no aporta nada aquí.
- **Sí: Pausa solo desde el botón de la plataforma.** Coherente con Asteroids y Tetris.
- **No: Overlay de pausa propio ni selector de nivel.** Duplicaría el control de pausa
  y permitiría saltar niveles para inflar el score.
- **Sí: Completar el nivel 5 termina la partida con `onGameOver(score)`.** Es lo más
  simple y respeta el final del original; el modal guarda el score igual.
- **No: Modo infinito tras el nivel 5.** Cambia la mecánica original; otro spec si llega.
- **Sí: Conservar sonidos.** Pesan ~19 KB y son parte del feedback del juego.
- **Sí: HUD React con Jugador, Puntuación, Vidas y Nivel.** El juego tiene vidas y
  niveles, igual que Asteroids.
- **Sí: Play-page específica `app/games/arkanoid/play/page.tsx`.** La ruta estática
  tiene prioridad sobre `[id]/play`.
- **No: Extraer `CanvasGame` o una play-page compartida en este spec.** Con tres
  juegos canvas ya compensaría, pero es un refactor que toca Asteroids y Tetris;
  va en su propio spec.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| La pelota rápida (nivel 5, ~438 px/s en Y) atraviesa la paleta o un bloque en un frame largo (tunneling). | `dt` limitado a 0,05 s, como en Asteroids; la tolerancia de +8 px del original en la paleta se conserva. |
| `mousemove` mueve la paleta con el juego en pausa o tras el game over. | El handler comprueba `pausedRef.current` y `state !== 'playing'` antes de mover. |
| La posición del ratón no coincide con la paleta si el CRT escala el canvas. | Escalar con `canvas.width / rect.width` en cada evento, como el original. |
| `Audio.cloneNode().play()` lanza `NotAllowedError` antes de la primera interacción, o deja sonidos sueltos al desmontar. | Capturar el rechazo de `play()`; guardar los clones activos y pausarlos en el cleanup. |
| El spritesheet tarda en cargar o falla y el canvas queda negro. | No arrancar el loop hasta `onload`; en `onerror`, `console.error` y el canvas muestra solo el fondo. |
| Al completar el nivel 5 y perder la última vida en el mismo frame, `onGameOver` se dispara dos veces. | Flag `gameOverFired`; `update` no corre si `state !== 'playing'`. |
| El `INSERT` lleva acentos y `%`; un editor con mala codificación los corrompe. | Ejecutarlo vía MCP o en el SQL Editor (UTF-8) y verificar el texto en `/games/arkanoid`. |

---

## Qué **no** entra en este spec

- Overlay de pausa propio, selector de nivel y teclas `P`/`Esc`.
- Modo infinito o continuación tras el nivel 5.
- Cover nueva para Arkanoid.
- Cambios en la fila placeholder `bloque-buster`.
- Corrección del `game_id` de Asteroids.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.
- Cambios en el esquema de `games` o `scores`, RLS, Auth o Realtime.

Cada uno de estos, si llega, va en su propio spec.
