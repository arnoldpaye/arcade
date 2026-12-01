# SPEC 09 — Juego Snake

> **Estado:** Implementado
> **Depende de:** 06-games-table-leaderboard-supabase
> **Fecha:** 2026-12-01
> **Objetivo:** Crear desde cero el juego `snake` en canvas con frutas del atlas
> `references/source-assets`, con su fila en `games` y el guardado de scores en Supabase.

---

## Scope

**In:**

- Insertar la fila `snake` en la tabla `games` de Supabase.
- Copiar `references/source-assets/fruits.png` a `public/games/snake/fruits.png`.
- Portar `references/source-assets/sprites.js` a `components/games/snake/sprites.ts`:
  atlas `FRUITS` tipado con las 22 frutas y `FRUITS_SRC = '/games/snake/fruits.png'`.
- Crear `components/games/SnakeGame.tsx` — componente `"use client"` con un único
  canvas de 800×600:
  - Grilla de celdas de 25 px: 32×24 celdas; la fila 0 es la franja del HUD del canvas,
    el tablero jugable es 32×23.
  - Serpiente inicial de 3 celdas, quieta hasta el primer input.
  - Controles: flechas y WASD, con `preventDefault`; no se permite el giro de 180°.
  - Cola de hasta 2 giros pendientes para no perder pulsaciones rápidas.
  - Una fruta en pantalla, sprite aleatorio de las 22, en una celda libre.
  - Comer suma `10 × nivel` puntos y alarga la serpiente 1 celda.
  - Cada 5 frutas sube un nivel: paso inicial 140 ms, −12 ms por nivel, mínimo 60 ms.
  - Game over al chocar con un muro o con el propio cuerpo.
  - Victoria si la serpiente llena el tablero: termina la partida igual que el game over.
  - Estética neón Arcade Vault: fondo oscuro, grilla tenue, serpiente verde con glow.
  - Fallback: si `fruits.png` no carga, la fruta se dibuja como círculo magenta.
  - HUD del canvas: score, nivel y longitud.
  - Props: `paused`, `onScoreChange`, `onLevelChange`, `onLengthChange`, `onGameOver`.
- Crear `app/games/snake/play/page.tsx` — play-page específica basada en la de Arkanoid:
  - HUD React con Jugador, Puntuación, Nivel y Longitud (sin vidas).
  - Botones PAUSA/REANUDAR, FIN y SALIR.
  - Modal de game over con nombre pre-rellenado desde `av_player_name`.
  - Insert en `scores` con `game_id: 'snake'` y `user_id: null`.
  - Botón de guardar deshabilitado tras el envío; aviso y reintento si el insert falla.

**Fuera de alcance:**

- Sonido (ni archivos ni WebAudio).
- Bordes atravesables (wrap-around).
- Valor de puntos distinto por fruta y frutas especiales o temporales.
- Vidas.
- Teclas `P`/`Esc` para pausar — la pausa solo se controla desde la plataforma.
- Overlays de canvas "GAME OVER" o "pulsa para reiniciar".
- Leaderboard local en `localStorage`.
- Cover nueva — se reutiliza `cover-snake`.
- Cambios en la fila placeholder `serpentina`.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.

---

## Data model

### Fila en `games` (Supabase)

No cambia el esquema del spec 06. Solo se inserta una fila:

```sql
INSERT INTO games (id, title, short, long, cat, cover, color, sort_order)
VALUES (
  'snake', 'SNAKE', 'Come fruta, crece y no te muerdas la cola.',
  'Guía a la serpiente por la grilla con las flechas o WASD y devora cada fruta que aparezca. Cada bocado suma puntos y te alarga; cada 5 frutas subes de nivel y la serpiente acelera. Choca contra un muro o contra tu propio cuerpo y se acabó la partida.',
  'ARCADE', 'cover-snake', 'green', 11
);
```

`sort_order` es `NOT NULL`; se usa `11`, el siguiente libre tras `arkanoid` (10).

Los scores usan la tabla `scores` existente con `game_id = 'snake'`.

### Props de `SnakeGame`

```ts
interface SnakeGameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onLevelChange: (level: number) => void;
  onLengthChange: (length: number) => void;
  onGameOver: (finalScore: number) => void;
}
```

### Atlas portado

```ts
// components/games/snake/sprites.ts
interface Frame { x: number; y: number; w: number; h: number }
type FruitName = 'banana' | 'orange' | 'grape' | /* … 22 nombres del atlas */ 'melon';
export const FRUITS: Record<FruitName, Frame>;   // coordenadas idénticas a sprites.js
export const FRUIT_NAMES: FruitName[];           // para elegir uno aleatorio
export const FRUITS_SRC = '/games/snake/fruits.png';
```

El sprite se dibuja centrado en su celda, escalado para caber en 25×25 sin deformarse.

### Estado interno del componente

Variables locales dentro del `useEffect`, sin estado React:

```ts
interface Cell { col: number; row: number }
type Dir = 'up' | 'down' | 'left' | 'right';
interface Fruit extends Cell { name: FruitName }

let snake: Cell[];          // snake[0] = cabeza; inicia con 3 celdas en el centro, hacia la derecha
let dir: Dir;               // dirección aplicada en el último paso
let turnQueue: Dir[];       // máx. 2 giros pendientes
let fruit: Fruit | null;    // null solo si el tablero está lleno
let score: number, level: number, eaten: number; // level inicia en 1
let started: boolean;       // false hasta el primer input
let state: 'playing' | 'gameover' | 'win';
let acc: number;            // ms acumulados hacia el siguiente paso
```

Constantes:

- `CANVAS_W = 800`, `CANVAS_H = 600`, `CELL = 25`.
- `COLS = 32`, `ROWS = 23`, `BOARD_Y = 25` (la fila 0 de 25 px es el HUD).
- `BASE_STEP_MS = 140`, `STEP_DEC_MS = 12`, `MIN_STEP_MS = 60`, `FRUITS_PER_LEVEL = 5`.
- Paso del nivel: `max(MIN_STEP_MS, BASE_STEP_MS − (level − 1) × STEP_DEC_MS)`.

Convenciones:

- Coordenadas de grilla `col`/`row` con origen arriba a la izquierda del tablero.
- Movimiento por pasos discretos con acumulador de `dt` en ms, limitado a 250 ms por frame.

---

## Implementation plan

1. **Insertar la fila `snake` en `games`.** Ejecutar el `INSERT` del data model
   (MCP de Supabase con confirmación, o SQL Editor).
   Verificación: `/games` muestra la card de Snake con `cover-snake`.
   `/games/snake` muestra el detalle y el estado vacío "Sé el primero en entrar
   al salón de la fama".

2. **Copiar asset y portar el atlas.** Copiar `fruits.png` a `public/games/snake/`.
   Crear `components/games/snake/sprites.ts` con `FRUITS`, `FRUIT_NAMES` y `FRUITS_SRC`.
   Verificación: `npm run build` sin errores de TypeScript;
   `/games/snake/fruits.png` responde 200 en dev.

3. **Esqueleto de `components/games/SnakeGame.tsx`.** Partir de la plantilla del
   skill `add-game`: canvas 800×600, props a refs, loop con `requestAnimationFrame`
   y cleanup de listeners y del RAF. Cargar `fruits.png` con `new Image()`.
   Dibuja fondo, grilla tenue y la serpiente inicial.
   Verificación: `npm run build` sin errores de TypeScript.

4. **Crear `app/games/snake/play/page.tsx`.** Partir de la plantilla de play-page
   con `GAME_ID = 'snake'` y `dynamic(..., { ssr: false })`.
   HUD con Jugador, Puntuación, Nivel y Longitud.
   Verificación: `/games/snake/play` carga sin errores de SSR y muestra la serpiente
   quieta dentro del CRT.

5. **Movimiento y controles.** Flechas y WASD con `preventDefault`, cola de 2 giros,
   bloqueo del giro de 180°, arranque con el primer input y paso por acumulador.
   Choque con muro o cuerpo pasa `state` a `'gameover'`.
   Verificación: la serpiente arranca al pulsar, gira sin invertirse y la partida
   termina al chocar.

6. **Frutas, puntuación y niveles.** Fruta aleatoria en celda libre, sprite
   escalado a la celda, fallback magenta, `score += 10 × level`, crecimiento,
   subida de nivel cada 5 frutas con su paso y victoria con el tablero lleno.
   Verificación: comer suma `10 × nivel` y alarga 1 celda; la 5.ª fruta sube a
   nivel 2 y la serpiente va más rápida.

7. **HUD del canvas y callbacks.** HUD del canvas en la fila 0 (score, nivel,
   longitud). Disparar `onScoreChange`, `onLevelChange` y `onLengthChange` solo
   cuando cambian, y `onGameOver(score)` una vez cuando `state` pasa a `'gameover'`
   o `'win'`. Con `paused` activo se dibuja pero no se avanza, y se ignoran los
   inputs de dirección.
   Verificación: el HUD React coincide con el del canvas; PAUSA congela la
   serpiente; chocar abre el modal.

8. **Guardado de score.** Verificar en la play-page el flujo del modal:
   pre-relleno desde `av_player_name`, insert en `scores`, botón deshabilitado
   tras guardar, aviso si falla y JUGAR DE NUEVO remontando el componente con `gameKey`.
   Verificación: el score guardado aparece en `/games/snake` y en el tab SNAKE de
   `/hall-of-fame` al recargar.

---

## Acceptance criteria

- [x] La fila `snake` existe en la tabla `games` con los valores del data model.
- [x] `/games` muestra la card de Snake con la cover `cover-snake` y la categoría `ARCADE`.
- [x] El filtro ARCADE de `/games` muestra la card de Snake.
- [x] `/games/snake` muestra el título, la descripción larga y el leaderboard top 10.
- [x] Sin scores, `/games/snake` muestra "Sé el primero en entrar al salón de la fama".
- [x] `/games/snake/play` carga sin errores de SSR ni de consola.
- [x] El canvas mide 800×600, con HUD en la fila superior y tablero de 32×23 celdas de 25 px.
- [x] La serpiente empieza con 3 celdas y no se mueve hasta el primer input.
- [x] Flechas y WASD cambian la dirección; las flechas no hacen scroll de la página.
- [x] Pulsar la dirección opuesta a la actual no invierte la serpiente.
- [x] Dos giros rápidos dentro del mismo paso se aplican ambos, en orden.
- [x] Solo hay una fruta en pantalla y nunca aparece sobre la serpiente.
- [x] La fruta se dibuja con un sprite de `fruits.png` que cabe en su celda sin deformarse.
- [x] Comer una fruta suma exactamente `10 × nivel` puntos y alarga la serpiente 1 celda.
- [x] Cada 5 frutas sube un nivel y el paso baja 12 ms, sin bajar de 60 ms.
- [x] Chocar con un muro termina la partida.
- [x] Chocar con el propio cuerpo termina la partida.
- [x] El HUD del canvas muestra score, nivel y longitud.
- [x] El HUD React muestra Jugador, Puntuación, Nivel y Longitud con los mismos valores que el canvas.
- [x] PAUSA congela la serpiente e ignora las teclas de dirección; REANUDAR la reactiva.
- [x] `P` y `Esc` no pausan el juego.
- [x] No se dibuja overlay "GAME OVER" en el canvas.
- [x] Al terminar la partida se abre el modal de game over con la puntuación final, una sola vez.
- [x] El modal pre-rellena el nombre desde `av_player_name` si existe.
- [x] GUARDAR PUNTUACIÓN inserta una fila en `scores` con `game_id = 'snake'` y `user_id = null`.
- [x] Tras guardar, el botón desaparece y no se puede insertar dos veces.
- [x] El score guardado aparece en `/games/snake` y en el tab SNAKE de `/hall-of-fame` al recargar.
- [x] JUGAR DE NUEVO reinicia serpiente (3 celdas), puntuación (0) y nivel (1).
- [x] Salir de la play-page no deja listeners activos.
- [x] `/games/asteroids/play`, `/games/tetris/play` y `/games/arkanoid/play` siguen funcionando sin cambios.
- [x] `npm run build` completa sin errores de TypeScript.

---

## Decisions

- **Sí: `id` nuevo `snake` en vez de reutilizar `serpentina`.** Mismo criterio que
  Tetris frente a `caida` y Arkanoid frente a `bloque-buster`: el placeholder queda intacto.
- **No: Reutilizar la fila `serpentina`.** Su texto habla de "núcleos magenta" y
  obligaría a un `UPDATE` y a la ruta `/games/serpentina/play`.
- **Sí: Juego desde cero.** No hay referencia en `references/started-games/`; solo
  existe el atlas de frutas en `references/source-assets/`.
- **Sí: Reutilizar `cover-snake`.** Ya existe en `app/globals.css` y representa una serpiente.
- **Sí: Color `green`.** Encaja con la serpiente neón y con la cover existente.
- **Sí: Canvas 800×600 con celdas de 25 px.** Mismo tamaño que Asteroids y Arkanoid;
  encaja en el CRT y la fila 0 aloja el HUD del canvas (doble HUD del spec 05).
- **No: Tablero cuadrado 600×600 ni panel lateral.** Rompe la consistencia con los
  demás juegos y desperdicia espacio del CRT.
- **Sí: Muros mortales.** Comportamiento clásico y más tenso.
- **No: Bordes atravesables.** Baja la dificultad; otro spec si se pide como modo.
- **Sí: Arranque con el primer input.** Evita morir antes de que el jugador reaccione.
- **Sí: Cola de 2 giros.** Sin ella se pierden giros rápidos (p. ej. arriba+izquierda en un paso).
- **Sí: Movimiento por pasos con acumulador de `dt`.** Velocidad independiente de los
  FPS del monitor; el tope de 250 ms evita saltos tras cambiar de pestaña.
- **Sí: 10 × nivel puntos, nivel cada 5 frutas, −12 ms por nivel con mínimo 60 ms.**
  Curva simple; el mínimo se alcanza en el nivel 8.
- **No: Valores distintos por fruta.** Añade balance sin aportar al MVP.
- **Sí: Fruta aleatoria entre las 22 del atlas.** Variedad visual sin coste.
- **Sí: Fallback de círculo magenta.** El juego sigue jugable si el PNG falla.
- **Sí: Victoria con el tablero lleno.** Evita un bucle sin celda libre para la fruta.
- **No: Sonido.** No hay assets de audio y generar beeps queda fuera del MVP.
- **No: Imitar el aspecto del juego de origen de las frutas.** El atlas viene de un
  juego existente; solo se usan los sprites de fruta y el resto es estética Arcade Vault.
- **Sí: Pausa solo desde el botón de la plataforma.** Coherente con Asteroids, Tetris y Arkanoid.
- **Sí: Play-page específica `app/games/snake/play/page.tsx`.** La ruta estática
  tiene prioridad sobre `[id]/play`.
- **No: Extraer `CanvasGame` o una play-page compartida en este spec.** Con cuatro
  juegos ya compensaría, pero el refactor toca los demás juegos; va en su propio spec.

---

## Risks

| Riesgo | Mitigación |
| --- | --- |
| `fruits.png` pesa ~572 KB y es una hoja de 3790×442; la primera fruta puede tardar en verse. | El juego no espera a `onload`: hasta que carga, la fruta se dibuja con el fallback magenta. |
| Escalar un sprite de 160 px de alto a 25 px cada frame tiene coste. | Volumen mínimo (una fruta por frame); `imageSmoothingQuality = 'high'`. Optimizar solo si se mide un problema. |
| Las frutas provienen de un juego existente (spriters-resource); su licencia no está clara. | Uso educativo dentro del curso; se documenta el origen en `sprites.ts`. Si la plataforma se publica, sustituir el atlas. |
| Dos giros en el mismo paso invierten la serpiente sobre sí misma (p. ej. arriba+izquierda yendo a la derecha y luego abajo). | Cada giro se valida contra el último de la cola, no contra `dir`. |
| Pulsar teclas en el input del modal mueve la serpiente o hace `preventDefault`. | El handler ignora eventos si `state !== 'playing'` o si el foco está en un `input`/`textarea`. |
| Volver de otra pestaña acumula mucho `dt` y la serpiente avanza varios pasos de golpe. | `dt` limitado a 250 ms; como mucho 1 paso por frame. |
| Choque con muro y tablero lleno en el mismo paso disparan `onGameOver` dos veces. | Flag `gameOverFired`; `update` no corre si `state !== 'playing'`. |
| El `INSERT` lleva acentos; un editor con mala codificación los corrompe. | Ejecutarlo vía MCP o en el SQL Editor (UTF-8) y verificar el texto en `/games/snake`. |

---

## Qué **no** entra en este spec

- Sonido, ya sea con archivos o con WebAudio.
- Bordes atravesables o modos de juego alternativos.
- Valores de puntos por fruta, frutas especiales o temporales.
- Vidas.
- Teclas `P`/`Esc` para pausar y overlays propios de pausa o game over.
- Leaderboard local en `localStorage`.
- Cover nueva para Snake.
- Cambios en la fila placeholder `serpentina`.
- Controles táctiles o mobile.
- Componente genérico `CanvasGame` o play-page compartida.
- Cambios en el esquema de `games` o `scores`, RLS, Auth o Realtime.

Cada uno de estos, si llega, va en su propio spec.
