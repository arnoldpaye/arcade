# SPEC GJ — Juego FUSIÓN

> **Estado:** Borrador
> **Depende de:** 06-games-table-leaderboard-supabase
> **Fecha:** 2026-12-03
> **Objetivo:** Crear desde cero el juego `fusion` en canvas, un reactor 4×4 deslizante donde
> los núcleos gemelos se fusionan, con su fila en `games` y el guardado de scores en Supabase.
> **Game jam:** tema "fusion — FUSIÓN" — ver `game-design.md`.

---

## Scope

**In:**

- Insertar la fila `fusion` en la tabla `games` de Supabase.
- Añadir la clase `cover-fusion` en `app/globals.css`, siguiendo el patrón de las demás
  covers (fondo + `::after` con gradientes, sin imágenes).
- Crear `components/games/FusionGame.tsx` — componente `"use client"` con un único
  canvas de 800×600:
  - Reactor de 4×4 celdas de 120 px con separación de 12 px (540×540) en `(30, 30)`;
    panel de HUD del canvas a la derecha (x = 600–780).
  - Partida inicial con 2 núcleos en celdas aleatorias (nivel 1 con p = 0,9, nivel 2 con p = 0,1).
  - Controles: flechas y WASD, con `preventDefault`; se ignoran pulsaciones con `e.repeat`.
  - Deslizamiento de todos los núcleos hacia la dirección pulsada; dos gemelos que chocan
    se fusionan en uno de nivel +1; cada núcleo se fusiona como mucho una vez por movimiento.
  - Un movimiento que no cambia el tablero se ignora.
  - Tras cada movimiento válido aparece 1 núcleo nuevo (nivel 1 con p = 0,9, nivel 2 con p = 0,1).
  - Pulso del reactor: cada `pulseIn` movimientos válidos añade 1 núcleo extra de nivel 1;
    intervalo inicial 20, −2 por pulso, mínimo 8.
  - Puntuación: cada fusión a nivel `L` vale `2^L`; con `k` fusiones en un movimiento,
    todas se multiplican por `min(k, 4)`.
  - Animaciones: deslizamiento 100 ms, flash de fusión 150 ms, aparición 120 ms,
    parpadeo de pulso 300 ms, texto de cadena 600 ms. Buffer de 1 dirección durante la animación.
  - Game over cuando el tablero está lleno y no hay gemelos adyacentes, comprobado al
    terminar la animación del movimiento.
  - Estética neón Arcade Vault: fondo `#0a0a18`, reactor con borde magenta, núcleos con
    color y glow por nivel.
  - HUD del canvas: puntos, núcleo máximo, movimientos, pulso en N y cadena ×k.
  - Props: `paused`, `onScoreChange`, `onMaxCoreChange`, `onMovesChange`, `onGameOver`.
- Crear `app/games/fusion/play/page.tsx` — play-page específica basada en la de Snake:
  - HUD React con Jugador, Puntuación, Núcleo máx y Movimientos (sin vidas ni nivel).
  - Botones PAUSA/REANUDAR, FIN y SALIR.
  - Modal de game over con nombre pre-rellenado desde `av_player_name`.
  - Insert en `scores` con `game_id: 'fusion'` y `user_id: null`.
  - Botón de guardar deshabilitado tras el envío; aviso y reintento si el insert falla.

**Fuera de alcance:**

- Sonido (ni archivos ni WebAudio).
- Deshacer movimiento.
- Condición de victoria o "meta" de nivel; la partida es infinita.
- Tableros de otros tamaños (3×3, 5×5) o modos alternativos.
- Power-ups, núcleos especiales u obstáculos.
- Mantener una tecla pulsada para repetir movimientos.
- Teclas `P`/`Esc` para pausar — la pausa solo se controla desde la plataforma.
- Overlays de canvas "GAME OVER" o "pulsa para reiniciar".
- Leaderboard local en `localStorage`.
- Controles táctiles o swipe en mobile.
- Componente genérico `CanvasGame` o play-page compartida.

---

## Data model

### Fila en `games` (Supabase)

No cambia el esquema del spec 06. Solo se inserta una fila:

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, sort_order)
VALUES (
  'fusion', 'FUSIÓN', 'Desliza núcleos gemelos y fusiónalos sin parar.',
  'Inclina el reactor con las flechas o WASD: todos los núcleos se deslizan a la vez y dos gemelos que chocan se fusionan en uno de nivel superior. Encadena varias fusiones en un mismo movimiento para multiplicar los puntos y vigila el pulso del reactor, que cada pocos movimientos inyecta un núcleo extra. Si el tablero se llena sin fusiones posibles, el reactor colapsa.',
  'PUZZLE', 'cover-fusion', 'magenta', 12
);
```

`short` tiene 48 caracteres. `sort_order` es `NOT NULL`; se usa `12`, el siguiente libre tras
`snake` (11). Antes del insert, confirmar con `SELECT max(sort_order) FROM games;`.

Los scores usan la tabla `scores` existente con `game_id = 'fusion'`.

### Cover `cover-fusion`

Mini reactor 4×4 cuadrado y centrado: 11 celdas oscuras y 5 núcleos neón (cian, verde,
blanco central, magenta y amarillo), con glow magenta. Mismo patrón que `cover-tetro`.

```css
.cover-fusion { background: radial-gradient(circle at 50% 50%, #2a0030, #0a0a18); }
.cover-fusion::after {
  content: "";
  position: absolute;
  top: 18%; bottom: 18%; left: 50%;
  aspect-ratio: 1;
  transform: translateX(-50%);
  background:
    linear-gradient(#00f0ff,#00f0ff) 0 0/21% 21%,
    linear-gradient(#39ff14,#39ff14) 100% 0/21% 21%,
    linear-gradient(#ffffff,#ffffff) 33.333% 33.333%/21% 21%,
    linear-gradient(#ff006e,#ff006e) 66.667% 66.667%/21% 21%,
    linear-gradient(#f5ff00,#f5ff00) 0 100%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 33.333% 0/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 66.667% 0/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 0 33.333%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 66.667% 33.333%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 100% 33.333%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 0 66.667%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 33.333% 66.667%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 100% 66.667%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 33.333% 100%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 66.667% 100%/21% 21%,
    linear-gradient(#1a1a2e,#1a1a2e) 100% 100%/21% 21%;
  background-repeat: no-repeat;
  filter: drop-shadow(0 0 8px rgba(255,0,110,0.5));
  image-rendering: pixelated;
}
```

Los retoques visuales finales se hacen con `/frontend-design`.

### Props de `FusionGame`

```ts
interface FusionGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onMaxCoreChange: (level: number) => void;
  onMovesChange: (moves: number) => void;
  onGameOver: (finalScore: number) => void;
}
```

### Estado interno del componente

Variables locales dentro del `useEffect`, sin estado React:

```ts
type Dir = 'up' | 'down' | 'left' | 'right';

interface Core {
  id: number;        // único por partida, para animar
  level: number;     // ≥ 1
  row: number;       // celda actual (destino de la animación)
  col: number;
  fromRow: number;   // celda al inicio del último movimiento
  fromCol: number;
  spawnMs: number;   // ms restantes de la animación de aparición (0 = sin animación)
  flashMs: number;   // ms restantes del flash de fusión
}

interface Ghost {    // núcleo absorbido: viaja hasta la celda de fusión y desaparece
  level: number;
  fromRow: number; fromCol: number;
  toRow: number;   toCol: number;
}

let grid: (Core | null)[][];   // grid[row][col], 4×4
let ghosts: Ghost[];           // se vacía al terminar la animación de deslizamiento
let nextId: number;
let score: number, moves: number, maxCore: number;
let pulseInterval: number;     // intervalo vigente; inicia en PULSE_START
let pulseIn: number;           // movimientos válidos que faltan para el pulso
let slideMs: number;           // ms restantes del deslizamiento (0 = acepta input)
let pulseFlashMs: number;      // ms restantes del parpadeo del borde
let chainMs: number;           // ms restantes del texto CADENA ×k
let lastChain: number;         // k del último movimiento con 2+ fusiones
let queuedDir: Dir | null;     // buffer de 1 dirección durante la animación
let state: 'playing' | 'gameover';
```

Constantes:

- `CANVAS_W = 800`, `CANVAS_H = 600`.
- `SIZE = 4`, `CELL = 120`, `GAP = 12`, `BOARD_X = 30`, `BOARD_Y = 30`, `BOARD_PX = 540`.
- `PANEL_X = 600`.
- `START_CORES = 2`, `SPAWN_L2_CHANCE = 0.1`.
- `PULSE_START = 20`, `PULSE_DEC = 2`, `PULSE_MIN = 8`.
- `CHAIN_MAX = 4`.
- `SLIDE_MS = 100`, `FLASH_MS = 150`, `SPAWN_MS = 120`, `PULSE_FLASH_MS = 300`, `CHAIN_MS = 600`.
- `NEON = ['#00f0ff', '#39ff14', '#f5ff00', '#ff7700', '#ff006e', '#aa00ff', '#4d7cff', '#ff4df0']`;
  color del nivel `L ≤ 8`: `NEON[L − 1]`; nivel `L ≥ 9`: borde `#ffffff` y anillo `NEON[(L − 9) % 8]`.

Convenciones:

- Coordenadas de grilla `row`/`col` con origen arriba a la izquierda del reactor.
  Píxel de una celda: `x = BOARD_X + GAP + col × (CELL + GAP)`, `y = BOARD_Y + GAP + row × (CELL + GAP)`.
- `dt` en ms, limitado a 50 ms por frame. Solo mueve animaciones; la lógica es por turnos.
- Resolución de un movimiento válido, en este orden: deslizar y fusionar, sumar puntos con
  multiplicador, `moves += 1`, actualizar `maxCore`, spawn de 1 núcleo, `pulseIn −= 1` y,
  si llega a 0, núcleo extra de pulso y `pulseInterval = max(PULSE_MIN, pulseInterval − PULSE_DEC)`,
  `pulseIn = pulseInterval`. Después, `slideMs = SLIDE_MS`.
- Los núcleos nuevos (spawn y pulso) se crean con `spawnMs = SPAWN_MS` y no se dibujan
  hasta que `slideMs` llega a 0.
- Cuando `slideMs` llega a 0: se vacía `ghosts`, se comprueba game over y, si sigue
  `'playing'` y hay `queuedDir`, se aplica.

---

## Implementation plan

1. **Insertar la fila `fusion` en `games`.** Ejecutar el `INSERT` del data model
   (MCP de Supabase con confirmación, o SQL Editor), tras confirmar `max(sort_order)`.
   Verificación: `/games` muestra la card de FUSIÓN en el filtro PUZZLE.
   `/games/fusion` muestra el detalle y el estado vacío "Sé el primero en entrar
   al salón de la fama".

2. **Cover `cover-fusion`.** Añadir la clase del data model en `app/globals.css`, junto a
   las demás covers (retoques con `/frontend-design`).
   Verificación: la card de `/games` y el detalle de `/games/fusion` muestran el mini
   reactor con glow magenta en vez de un fondo vacío.

3. **Esqueleto de `components/games/FusionGame.tsx`.** Partir de la plantilla del skill
   `add-game`: canvas 800×600, props a refs, loop con `requestAnimationFrame`, `dt`
   limitado a 50 ms y cleanup del RAF y de los listeners. Dibuja fondo, carcasa del
   reactor, 16 celdas vacías y los 2 núcleos iniciales.
   Verificación: `npm run build` sin errores de TypeScript.

4. **Crear `app/games/fusion/play/page.tsx`.** Partir de la play-page de Snake con
   `GAME_ID = 'fusion'` y `dynamic(..., { ssr: false })`. HUD React con Jugador,
   Puntuación, Núcleo máx y Movimientos.
   Verificación: `/games/fusion/play` carga sin errores de SSR y muestra el reactor con
   2 núcleos dentro del CRT.

5. **Deslizamiento, fusión y controles.** Función pura `slide(grid, dir)` que devuelve
   el nuevo tablero, la lista de fusiones (nivel resultante y celdas) y si hubo cambio.
   Flechas y WASD con `preventDefault`, `e.repeat` ignorado, movimientos sin cambio
   ignorados, buffer de 1 dirección durante `slideMs`. Animación de deslizamiento,
   ghosts y flash de fusión.
   Verificación: `[1, 1, 2, 0]` hacia la izquierda da `[2, 2, 0, 0]`; `[1, 1, 1, 0]` da
   `[2, 1, 0, 0]`; `[1, 1, 1, 1]` da `[2, 2, 0, 0]`; pulsar contra un borde sin cambios no
   genera núcleo ni suma movimiento.

6. **Spawn, pulso, puntuación y game over.** Spawn de 1 núcleo por movimiento válido,
   contador de pulso con su curva, puntos `2^L × min(k, 4)`, `maxCore` y comprobación de
   colapso al terminar la animación.
   Verificación: una fusión a nivel 2 suma 4; dos fusiones a nivel 2 en un movimiento
   suman 16; el primer pulso llega en el movimiento 20 y el segundo en el 38; un tablero
   lleno sin gemelos adyacentes termina la partida.

7. **HUD del canvas y callbacks.** Panel derecho con `FUSIÓN`, PUNTOS, NÚCLEO MÁX,
   MOVIMIENTOS, PULSO EN (magenta con 3 o menos) y CADENA ×k durante 600 ms.
   Disparar `onScoreChange`, `onMaxCoreChange` y `onMovesChange` solo cuando cambian
   (también el valor inicial al montar), y `onGameOver(score)` una vez cuando `state`
   pasa a `'gameover'`. Con `paused` activo se dibuja pero no se avanzan las animaciones
   y se ignoran los inputs.
   Verificación: el HUD React coincide con el del canvas; PAUSA congela el reactor;
   el colapso abre el modal.

8. **Guardado de score.** Verificar en la play-page el flujo del modal:
   pre-relleno desde `av_player_name`, insert en `scores`, botón deshabilitado
   tras guardar, aviso si falla y JUGAR DE NUEVO remontando el componente con `gameKey`.
   Verificación: el score guardado aparece en `/games/fusion` y en el tab FUSIÓN de
   `/hall-of-fame` al recargar.

---

## Acceptance criteria

- [ ] La fila `fusion` existe en la tabla `games` con los valores del data model.
- [ ] `/games` muestra la card de FUSIÓN con la cover `cover-fusion` y la categoría `PUZZLE`.
- [ ] El filtro PUZZLE de `/games` muestra la card de FUSIÓN.
- [ ] `/games/fusion` muestra el título, la descripción larga y el leaderboard top 10.
- [ ] Sin scores, `/games/fusion` muestra "Sé el primero en entrar al salón de la fama".
- [ ] `/games/fusion/play` carga sin errores de SSR ni de consola.
- [ ] El canvas mide 800×600, con el reactor 4×4 de celdas de 120 px a la izquierda y el panel de HUD a la derecha.
- [ ] La partida empieza con exactamente 2 núcleos de nivel 1 o 2.
- [ ] Flechas y WASD deslizan los núcleos; las flechas no hacen scroll de la página.
- [ ] Mantener una tecla pulsada no repite el movimiento.
- [ ] Dos gemelos que chocan se fusionan en un núcleo de nivel +1.
- [ ] Un núcleo recién fusionado no se vuelve a fusionar en el mismo movimiento (`[1, 1, 2, 0]` a la izquierda da `[2, 2, 0, 0]`).
- [ ] Un movimiento que no cambia el tablero no suma movimientos, no genera núcleos y no avanza el pulso.
- [ ] Cada movimiento válido genera exactamente 1 núcleo nuevo en una celda vacía.
- [ ] El pulso añade 1 núcleo extra de nivel 1 en los movimientos 20, 38, 54, 68, 80, 90 y luego cada 8.
- [ ] Una fusión a nivel `L` suma exactamente `2^L` puntos; con `k` fusiones en el mismo movimiento se multiplica por `min(k, 4)`.
- [ ] CADENA ×k aparece en el HUD del canvas durante 600 ms tras un movimiento con 2 o más fusiones.
- [ ] Una pulsación durante la animación de 100 ms se aplica al terminarla.
- [ ] Con el tablero lleno y sin gemelos adyacentes, la partida termina.
- [ ] Cada nivel de núcleo se dibuja con su color de la paleta; los niveles ≥ 9 llevan borde blanco y doble anillo.
- [ ] El HUD del canvas muestra puntos, núcleo máximo, movimientos y pulso en N.
- [ ] El HUD React muestra Jugador, Puntuación, Núcleo máx y Movimientos con los mismos valores que el canvas.
- [ ] PAUSA congela el reactor e ignora las teclas de dirección; REANUDAR lo reactiva.
- [ ] `P` y `Esc` no pausan el juego.
- [ ] No se dibuja overlay "GAME OVER" en el canvas.
- [ ] Al terminar la partida se abre el modal de game over con la puntuación final, una sola vez.
- [ ] FIN abre el modal con la puntuación actual.
- [ ] El modal pre-rellena el nombre desde `av_player_name` si existe.
- [ ] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'fusion'` y `user_id = null`.
- [ ] Tras guardar, el botón desaparece y no se puede insertar dos veces.
- [ ] El score guardado aparece en `/games/fusion` y en el tab FUSIÓN de `/hall-of-fame` al recargar.
- [ ] JUGAR DE NUEVO reinicia el reactor (2 núcleos), puntuación (0), movimientos (0) y pulso (20).
- [ ] Salir de la play-page no deja listeners activos.
- [ ] `/games/asteroids/play`, `/games/tetris/play`, `/games/arkanoid/play` y `/games/snake/play` siguen funcionando sin cambios.
- [ ] `npm run build` completa sin errores de TypeScript.

---

## Decisions

- **Sí: Juego desde cero.** No hay referencia en `references/started-games/` ni assets útiles
  en `references/source-assets/`; todo se dibuja con primitivas de canvas.
- **Sí: Identidad propia de "reactor y núcleos".** Mecánica de género (tablero deslizante con
  fusión) sin copiar nombre, números ni arte de juegos comerciales: se muestran niveles
  (1, 2, 3…), no potencias de dos, y no aparece el número 2048 en el juego.
- **Sí: Pulso del reactor (20, −2, mínimo 8).** Da una curva de dificultad concreta a un puzzle
  por turnos y diferencia el juego del género; con mínimo 8 el reactor recibe 1,125 núcleos
  por movimiento desde el movimiento 98.
- **Sí: Puntos `2^L` con multiplicador de cadena `min(k, 4)`.** Crecimiento exponencial que
  premia llegar a niveles altos y separa bien en el leaderboard; la cadena premia planificar.
  El tope ×4 evita que un tablero lleno de nivel 1 dispare la puntuación.
- **No: Victoria al alcanzar un nivel.** Una meta corta la partida y aplana el leaderboard; la
  partida es infinita hasta el colapso.
- **No: Deshacer.** Rompe la comparabilidad de puntuaciones.
- **Sí: Ignorar `e.repeat`.** En un puzzle por turnos, mantener una tecla pulsada causaría
  movimientos no deseados.
- **Sí: Buffer de 1 dirección durante la animación.** Sin él se pierden pulsaciones rápidas;
  con más de 1 el jugador pierde control sobre lo que ve.
- **Sí: Game over comprobado al terminar la animación.** El jugador ve el tablero final antes
  de que se abra el modal.
- **Sí: Canvas 800×600 con reactor 540×540 a la izquierda y panel a la derecha.** Mismo tamaño
  que los demás juegos y encaja en el CRT; el panel lateral aloja el HUD del canvas sin tapar
  el tablero.
- **No: Canvas cuadrado.** Rompe la consistencia con los demás juegos.
- **Sí: Categoría PUZZLE y color magenta.** PUZZLE es la categoría jugable con menos juegos (2:
  `caida` y `tetris`) y magenta es el color menos usado del catálogo (2 juegos, frente a 3 de
  cyan, 3 de yellow y 4 de green).
- **Sí: Cover nueva `cover-fusion`.** Ninguna cover existente representa un tablero de fichas;
  `cover-tetro` es de Tetris.
- **Sí: Callbacks `onMaxCoreChange` y `onMovesChange`.** Son las stats propias del juego (no hay
  vidas ni niveles de dificultad); sustituyen a `onLivesChange`/`onLevelChange`.
- **No: Sonido.** Los únicos assets de audio (`04-arkanoid`) son de rebote y ladrillo y no
  encajan; generar tonos queda fuera del MVP.
- **Sí: Pausa solo desde el botón de la plataforma.** Coherente con Asteroids, Tetris, Arkanoid y Snake.
- **Sí: Play-page específica `app/games/fusion/play/page.tsx`.** La ruta estática tiene prioridad
  sobre `[id]/play`.
- **No: Extraer `CanvasGame` o una play-page compartida en este spec.** El refactor toca los
  demás juegos; va en su propio spec.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| El jugador lo percibe como copia de un juego comercial del género. | Nombre, temática de reactor, niveles en vez de potencias de dos, pulso del reactor y multiplicador de cadena propios; ningún texto ni arte del original. |
| Errores en el algoritmo de deslizamiento (doble fusión, orden incorrecto con 3 iguales). | `slide` es una función pura; se verifica a mano con los casos `[1,1,2,0]`, `[1,1,1,0]` y `[1,1,1,1]` en las 4 direcciones. |
| La animación desincroniza el estado lógico y el dibujado. | La lógica se resuelve completa al pulsar; la animación solo interpola de `from*` a `row/col` y no modifica el tablero. |
| Pulsar teclas en el input del modal mueve núcleos o hace `preventDefault`. | El handler ignora eventos si `state !== 'playing'` o si el foco está en un `input`/`textarea`. |
| Volver de otra pestaña con `dt` grande salta animaciones a mitad. | `dt` limitado a 50 ms; la lógica es por turnos y no depende de `dt`. |
| El colapso y FIN en el mismo frame disparan `onGameOver` dos veces. | Flag `gameOverFired` en el componente; la play-page ignora un segundo game over si el modal ya está abierto. |
| `shadowBlur` en 16 núcleos más ghosts cada frame baja los FPS en equipos lentos. | Volumen máximo de 16 núcleos y 8 ghosts; reiniciar `shadowBlur = 0` tras cada núcleo. Optimizar solo si se mide un problema. |
| El `INSERT` lleva acentos (`FUSIÓN`, `fusiónalos`); un editor con mala codificación los corrompe. | Ejecutarlo vía MCP o en el SQL Editor (UTF-8) y verificar el texto en `/games/fusion`. |
| `sort_order = 12` ya está ocupado si se añadió otro juego antes. | Consultar `max(sort_order)` justo antes del insert y usar el siguiente. |

---

## Qué **no** entra en este spec

- Sonido, ya sea con archivos o con WebAudio.
- Deshacer, condición de victoria o metas de nivel.
- Tableros de otros tamaños o modos de juego alternativos.
- Power-ups, núcleos especiales u obstáculos.
- Repetición de movimientos manteniendo una tecla.
- Teclas `P`/`Esc` para pausar y overlays propios de pausa o game over.
- Leaderboard local en `localStorage`.
- Controles táctiles, swipe o mobile.
- Componente genérico `CanvasGame` o play-page compartida.
- Cambios en el esquema de `games` o `scores`, RLS, Auth o Realtime.

Cada uno de estos, si llega, va en su propio spec.
