# SPEC 07 — Integración del juego Tetris

> **Estado:** Implementado
> **Depende de:** 06-games-table-leaderboard-supabase
> **Fecha:** 2026-11-27
> **Objetivo:** Portar el Tetris de `references/started-games/03-tetris` como juego jugable
> `tetris` en la plataforma, con su fila en `games` y el guardado de scores en Supabase.

---

## Scope

**In:**

- Insertar la fila `tetris` en la tabla `games` de Supabase.
- Crear `components/games/TetrisGame.tsx` — componente `"use client"` con un único
  canvas de 480×600, portado de `references/started-games/03-tetris/game.js`:
  - Tablero de 10×20 celdas de 30 px a la izquierda (300×600).
  - Panel lateral de 180×600 dibujado en el canvas: NEXT, SCORE, LINES y LEVEL.
  - Las 8 piezas del original, incluida la pieza `N` (tuerca).
  - Mecánicas intactas: rotación con wall kicks, soft drop, hard drop, pieza
    fantasma, limpieza de líneas, puntuación, subida de nivel y aceleración.
  - Skin neon fija (glow con `shadowBlur`).
  - Props: `paused`, `onScoreChange`, `onLinesChange`, `onLevelChange`, `onGameOver`.
- Crear `app/games/tetris/play/page.tsx` — play-page específica basada en la de
  Asteroids:
  - HUD React con Jugador, Puntuación, Líneas y Nivel (sin vidas).
  - Botones PAUSA/REANUDAR, FIN y SALIR.
  - Modal de game over con nombre pre-rellenado desde `av_player_name`.
  - Insert en `scores` con `game_id: 'tetris'` y `user_id: null`.
  - Botón de guardar deshabilitado tras el envío; aviso y reintento si el insert falla.

**Fuera de alcance:**

- Selector de skins (retro, pastel, pixel) y su preferencia en `localStorage`.
- Toggle de tema claro/oscuro.
- Menú de pausa propio: reanudar, reiniciar, ver controles y nivel inicial.
- Teclas `P`/`Esc` para pausar — la pausa solo se controla desde la plataforma.
- Tabla de récords local en `localStorage` y su input de nombre.
- Combo máximo — ni se muestra ni se guarda.
- Overlays DOM de pausa y game over del original.
- Cover nueva — se reutiliza `cover-tetro`.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.

---

## Data model

### Fila en `games` (Supabase)

No cambia el esquema del spec 06. Solo se inserta una fila:

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, sort_order)
VALUES (
  'tetris', 'TETRIS', 'Encaja piezas y limpia líneas sin parar.',
  'Las piezas caen cada vez más rápido sobre un pozo de 10×20. Rótalas, deslízalas y suéltalas para completar líneas horizontales. Cuantas más líneas limpies de golpe, más puntos; cada 10 líneas subes de nivel y la caída se acelera. Cuidado con la tuerca: no todas las piezas son clásicas.',
  'PUZZLE', 'cover-tetro', 'magenta', 9
);
```

`sort_order` es `NOT NULL` en la tabla; se usa `9`, el siguiente libre tras `asteroides` (8).

Los scores usan la tabla `scores` existente con `game_id = 'tetris'`.

### Props de `TetrisGame`

```ts
interface TetrisGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLinesChange: (lines: number) => void;
  onLevelChange: (level: number) => void;
  onGameOver: (finalScore: number) => void;
}
```

### Estado interno del componente

Variables locales dentro del `useEffect`, sin estado React:

```ts
type Shape = number[][]; // 0 = vacía, 1–8 = índice de color
interface Piece {
  type: number;
  shape: Shape;
  x: number;
  y: number;
}

let board: number[][]; // ROWS × COLS
let current: Piece;
let next: Piece;
let score: number, lines: number, level: number;
let dropAccum: number; // ms acumulados
let dropInterval: number; // max(100, 1000 − (level − 1) × 90)
let gameOver: boolean;
```

Constantes conservadas del original: `COLS = 10`, `ROWS = 20`, `BLOCK = 30`,
`PIECES` (8 formas), `LINE_SCORES = [0, 100, 300, 500, 800]`, colores de la skin neon.

Convenciones:

- Coordenadas en celdas, origen arriba a la izquierda.
- El tablero ocupa `x ∈ [0, 300)` del canvas y el panel lateral `x ∈ [300, 480)`.
- `dt` en ms para la caída; se limita a 50 ms por frame.

---

## Implementation plan

1. **Insertar la fila `tetris` en `games`.** Ejecutar el `INSERT` del data model
   (MCP de Supabase con confirmación, o SQL Editor).
   Verificación: `/games` muestra la card de Tetris con `cover-tetro`.
   `/games/tetris` muestra el detalle y el estado vacío "Sé el primero en entrar
   al salón de la fama".

2. **Esqueleto de `components/games/TetrisGame.tsx`.** Partir de la plantilla del
   skill `add-game`: canvas 480×600, props a refs, loop con
   `requestAnimationFrame`, cleanup de listeners y del RAF.
   Dibuja el fondo, la rejilla del tablero y el borde del panel lateral.
   Verificación: `npm run build` sin errores de TypeScript.

3. **Crear `app/games/tetris/play/page.tsx`.** Partir de la plantilla de play-page
   con `GAME_ID = 'tetris'` y `dynamic(..., { ssr: false })`.
   HUD con Jugador, Puntuación, Líneas y Nivel; sin vidas.
   Verificación: `/games/tetris/play` carga sin errores de SSR y muestra el canvas
   con la rejilla dentro del CRT.

4. **Piezas, movimiento y caída.** Portar `PIECES`, `randomPiece`, `collide`,
   `rotateCW`, `tryRotate`, `merge`, `spawn` y la caída por `dropAccum`.
   Input por teclado: `←`/`→`, `↑`/`X`, `↓`, `Espacio`, con `preventDefault` en
   flechas y espacio. Skin neon en `drawBlock`. Pieza fantasma con `globalAlpha = 0.2`.
   Verificación: las 8 piezas caen, se mueven, rotan y se apilan.

5. **Líneas, puntuación y nivel.** Portar `clearLines`, `softDrop`, `hardDrop`,
   `LINE_SCORES` y el recálculo de `level` y `dropInterval`.
   Verificación: completar una línea la elimina y suma 100 × nivel.

6. **Panel lateral y callbacks.** Dibujar NEXT, SCORE, LINES y LEVEL en
   `x ∈ [300, 480)`. Disparar `onScoreChange`, `onLinesChange` y `onLevelChange`
   solo cuando cambian, y `onGameOver(score)` una vez cuando `spawn` colisiona.
   Pausa: con `paused` activo se dibuja pero no se actualiza ni se procesa input.
   Verificación: el HUD React coincide con el panel; PAUSA congela la pieza;
   el game over abre el modal.

7. **Guardado de score.** Verificar en la play-page el flujo del modal:
   pre-relleno desde `av_player_name`, insert en `scores`, botón deshabilitado
   tras guardar, aviso si falla y JUGAR DE NUEVO remontando el componente con `gameKey`.
   Verificación: el score guardado aparece en `/games/tetris` y en el tab TETRIS
   de `/hall-of-fame` al recargar.

---

## Acceptance criteria

- [x] La fila `tetris` existe en la tabla `games` con los valores del data model.
- [x] `/games` muestra la card de Tetris con la cover `cover-tetro` y la categoría `PUZZLE`.
- [x] El filtro PUZZLE de `/games` muestra la card de Tetris.
- [x] `/games/tetris` muestra el título, la descripción larga y el leaderboard top 10.
- [x] Sin scores, `/games/tetris` muestra "Sé el primero en entrar al salón de la fama".
- [x] `/games/tetris/play` carga sin errores de SSR ni de consola.
- [x] El canvas mide 480×600: tablero de 10×20 a la izquierda y panel NEXT/SCORE/LINES/LEVEL a la derecha.
- [x] Aparecen las 8 piezas, incluida la tuerca `N`.
- [x] `←`/`→` mueven, `↑`/`X` rotan, `↓` baja una fila y `Espacio` hace caer la pieza.
- [x] Las flechas y el espacio no hacen scroll de la página.
- [x] La pieza fantasma se dibuja en la posición de aterrizaje.
- [x] Limpiar 1, 2, 3 o 4 líneas suma 100, 300, 500 u 800 puntos multiplicados por el nivel.
- [x] El nivel sube a 2 al llegar a 10 líneas y la caída se acelera.
- [x] El HUD React muestra Jugador, Puntuación, Líneas y Nivel con los mismos valores que el panel del canvas.
- [x] El HUD React no muestra vidas ni combo.
- [x] PAUSA congela la caída y el input; REANUDAR los reactiva.
- [x] `P` y `Esc` no pausan el juego.
- [x] No existe selector de skin, toggle de tema ni menú de pausa propio.
- [x] Cuando una pieza nueva colisiona al aparecer, se abre el modal de game over con la puntuación final.
- [x] El modal pre-rellena el nombre desde `av_player_name` si existe.
- [x] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'tetris'` y `user_id = null`.
- [x] Tras guardar, el botón desaparece y no se puede insertar dos veces.
- [x] El score guardado aparece en `/games/tetris` y en el tab TETRIS de `/hall-of-fame` al recargar.
- [x] JUGAR DE NUEVO reinicia el tablero, la puntuación, las líneas y el nivel.
- [x] El juego no escribe ninguna clave `tetris-*` ni `tetris_records` en `localStorage`.
- [x] `/games/asteroids/play` sigue funcionando sin cambios.
- [x] `npm run build` completa sin errores de TypeScript.

---

## Decisions

- **Sí: Un único canvas 480×600 con panel lateral dibujado.** Sigue el "doble HUD"
  del spec 05 y llena mejor el CRT pensado para 800×600.
- **No: Dos canvas (tablero + NEXT).** Duplica refs y layout sin aportar nada visible.
- **No: Solo tablero con NEXT en el HUD React.** El tablero de 300×600 quedaría
  estrecho dentro del CRT y la vista previa saldría del canvas.
- **Sí: Skin neon fija.** Encaja con la estética neón de la plataforma.
- **No: Selector de skins ni toggle de tema.** Requieren UI y persistencia propias;
  van en otro spec si llegan.
- **Sí: Pausa solo desde el botón de la plataforma.** Coherente con Asteroids.
- **No: Teclas `P`/`Esc` ni menú de pausa propio.** Duplicarían el control de pausa
  y obligarían a un callback extra.
- **No: Nivel inicial configurable.** Sin menú de pausa no hay dónde elegirlo;
  la partida empieza siempre en el nivel 1.
- **Sí: Conservar las 8 piezas, incluida la tuerca `N`.** Es lo que distingue esta
  versión; la descripción del juego la menciona.
- **Sí: HUD React con Jugador, Puntuación, Líneas y Nivel.** Las líneas son la
  métrica propia de Tetris; las vidas no existen en este juego.
- **No: Combo máximo.** La tabla `scores` no tiene columna para guardarlo y no se
  amplía el esquema del spec 06.
- **No: Tabla de récords local.** La sustituye el leaderboard de Supabase.
- **Sí: Reutilizar `cover-tetro`.** Ya existe en `app/globals.css` y representa tetrominós.
- **Sí: Play-page específica `app/games/tetris/play/page.tsx`.** Mismo criterio que
  el spec 05; la ruta estática tiene prioridad sobre `[id]/play`.
- **No: Extraer `CanvasGame` o una play-page compartida.** Con dos juegos canvas
  aún no compensa; se valora al llegar el tercero.

---

## Risks

| Riesgo                                                                                                         | Mitigación                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shadowBlur` en cada bloque (hasta 200 celdas + fantasma por frame) baja los FPS en equipos modestos.          | Aplicar el glow solo a bloques con `alpha = 1` y resetear `shadowBlur = 0` tras cada bloque. Si hay caída de FPS, el glow se limita a la pieza actual.     |
| El input se procesa en `keydown`, fuera del loop: con `paused` activo las teclas seguirían moviendo piezas.    | El handler de `keydown` comprueba `pausedRef.current` y `gameOver` antes de actuar.                                                                        |
| El auto-repeat de teclado en `↓` y `Espacio` provoca hard drops encadenados.                                   | `Espacio` ignora eventos con `e.repeat`; `↓` sí admite repetición (soft drop continuo).                                                                    |
| Al volver a una pestaña inactiva, el `dt` acumulado hace caer varias filas de golpe.                           | `dt` limitado a 50 ms por frame, como en Asteroids.                                                                                                        |
| El `INSERT` lleva acentos y `×`; un editor con mala codificación los corrompe.                                 | Ejecutarlo vía MCP o en el SQL Editor de Supabase (UTF-8) y verificar el texto en `/games/tetris`.                                                         |

---

## Qué **no** entra en este spec

- Selector de skins y toggle de tema claro/oscuro.
- Menú de pausa propio, teclas `P`/`Esc` y nivel inicial configurable.
- Tabla de récords local y combo máximo.
- Cover nueva para Tetris.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.
- Cambios en el esquema de `games` o `scores`, RLS, Auth o Realtime.

Cada uno de estos, si llega, va en su propio spec.
