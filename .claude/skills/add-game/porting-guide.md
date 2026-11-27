# Guía de port: juego HTML/JS vanilla → componente React canvas

Referencia aplicada: `references/started-games/02-asteroids/game.js` →
`components/games/AsteroidsGame.tsx`.

## Inventario (hacer antes de escribir código)

Anotar, leyendo todos los archivos de la carpeta:

| Pregunta                                   | Dónde mirar                                    |
| ------------------------------------------ | ---------------------------------------------- |
| Tamaño del canvas y cuántos canvas hay     | `index.html` (`<canvas width height>`)         |
| Scripts y su orden de carga                | `<script src>` en `index.html`                 |
| Variables de score / vidas / nivel / extra | globales de `game.js`                          |
| Cómo se detecta game over                  | `gameState = 'gameover'`, `state`, flags       |
| Pausa interna (`isPaused`, tecla P/Esc)    | `keydown` handler                              |
| Bucle: `requestAnimationFrame` o intervalo | final de `game.js`                             |
| Elementos DOM usados (`getElementById`)    | HUD, overlays, botones, selects                |
| Persistencia local (`localStorage`)        | records, skins, temas                          |
| Assets (imágenes, sonidos, spritesheets)   | `assets/`, `new Audio(...)`, `new Image()`     |

Con el inventario, decidir qué se conserva, qué se adapta y qué se elimina, y
reflejarlo en el spec.

## Tabla de decisiones por elemento

| Elemento del original                     | Qué hacer                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| Globales (`let score`, `const canvas`…)   | Mover dentro del `useEffect([])` como variables locales del closure        |
| `document.getElementById('canvas-id')`    | `canvasRef.current`                                                        |
| Canvas secundario (p. ej. "next piece")   | Segundo `useRef<HTMLCanvasElement>` y segundo `<canvas>` en el JSX         |
| HUD dibujado en canvas                    | Conservar tal cual                                                         |
| HUD en DOM (`scoreEl.textContent = …`)    | Eliminar; exponer el valor vía callback y mostrarlo en el HUD React        |
| Overlay / pantalla de GAME OVER           | Eliminar; disparar `onGameOver(score)` una vez                             |
| Tecla de reinicio tras game over          | Eliminar; reinicia el modal (`gameKey` remonta el componente)              |
| Pausa propia (`isPaused`, tecla P)        | Sustituir por `pausedRef.current`; quitar la tecla y su overlay            |
| Leaderboard / records en `localStorage`   | Eliminar; lo sustituye la tabla `scores`                                   |
| Input de nombre propio                    | Eliminar; lo hace el modal de la play-page                                 |
| Temas / skins / selects de configuración  | Fuera de alcance por defecto; preguntar si se quiere conservar             |
| Botones DOM (start level, controles…)     | Fuera de alcance por defecto; mencionarlo en el spec                       |
| `document.addEventListener('keydown')`    | `window.addEventListener` + `removeEventListener` en el cleanup            |
| `preventDefault` en flechas/espacio       | Conservar (evita scroll de la página)                                      |
| `new Audio('assets/…')`                   | `new Audio('/games/<id>/…')`; pausar en cleanup                            |
| `new Image()` / spritesheet               | `src = '/games/<id>/…'`; esperar `onload` antes del primer `draw` si aplica |
| `levels.js`, `spritesheet.js` (datos)     | Portar a `components/games/<id>/levels.ts` etc. y exportar constantes tipadas |
| `style.css` del juego                     | No importar; el marco visual lo da la play-page (`.crt`, `.crt-screen`)    |
| `setInterval` como bucle                  | Preferir `requestAnimationFrame` con `dt`; si se mantiene, limpiar         |

## Bucle estándar

```ts
let rafId = 0;
let lastTime: number | null = null;

function loop(ts: number) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;

  if (!pausedRef.current) update(dt);
  draw();

  if (score !== prevScore) { cbScore.current(score); prevScore = score; }
  if (lives !== prevLives) { cbLives.current?.(lives); prevLives = lives; }
  if (level !== prevLevel) { cbLevel.current?.(level); prevLevel = level; }
  if (state === 'gameover' && !gameOverFired) {
    gameOverFired = true;
    cbOver.current(score);
  }

  rafId = requestAnimationFrame(loop);
}
```

- Juegos de tick fijo (Tetris: caída cada N ms) acumulan `dt` en un contador y
  avanzan el tick al superar el umbral; con pausa no se acumula.
- Juegos que dependen de frames en vez de `dt`: limitar con el mismo `Math.min`
  para que una pestaña en segundo plano no haga saltos.

## Notas por referencia actual

- **02-asteroids** — ya portado. Modelo a imitar.
- **03-tetris** — HUD en DOM (score, lines, level), canvas secundario `next-canvas`,
  records en `localStorage`, overlays de pausa/game over/leaderboard, toggle de
  tema y selector de skin, selector de nivel inicial. Sin vidas: omitir
  `onLivesChange` y la stat de vidas en la play-page. `lines` como stat extra.
- **04-arkanoid** — 3 scripts (`assets/spritesheet.js`, `levels.js`, `game.js`),
  spritesheet PNG y 2 sonidos MP3 → copiar a `public/games/<id>/`. Tiene vidas,
  niveles y `isPaused` propio.

Para una referencia nueva no listada, hacer el inventario completo.

## Juego desde cero

Escribir directamente sobre `component-template.tsx.template`: entidades como clases o
objetos tipados, `update(dt)` + `draw()` separados, HUD mínimo en canvas opcional,
estética neón coherente con la plataforma (fondo oscuro, colores `#00f0ff`,
`#ff006e`, `#f5ff00`, `#39ff14`). Canvas 800×600 salvo que la mecánica pida otro.
