---
name: add-game
description: Crea e integra un nuevo juego canvas en Arcade Vault con su leaderboard en Supabase. Úsalo cuando el usuario pida añadir, portar o crear un juego (p. ej. "añade tetris", "integra arkanoid", "crea un juego de snake"). El juego puede venir de references/started-games/ (port de HTML/JS vanilla) o crearse desde cero. Genera el spec, el componente canvas, la play-page, la fila en la tabla `games` y el guardado de scores en la tabla `scores`.
argument-hint: <game-id> [carpeta-de-referencia]
---

# /add-game — Nuevo juego + leaderboard en Arcade Vault

Patrón establecido por `specs/05-asteroids-game.md` (integración canvas) y
`specs/06-games-table-leaderboard-supabase.md` (tablas `games`/`scores`). La
implementación de referencia es Asteroids:

- `components/games/AsteroidsGame.tsx` — componente canvas.
- `app/games/asteroids/play/page.tsx` — play-page con HUD, pausa y modal de game over.

## Contexto de sesión

Rama actual:
!`git branch --show-current`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "(sin carpeta de referencias)"`

Componentes de juego existentes:
!`ls components/games/ 2>/dev/null`

Play-pages específicas existentes:
!`ls -d app/games/*/play 2>/dev/null`

Specs existentes:
!`ls specs/ 2>/dev/null`

## Qué ya existe (no recrear)

- Tablas `games` y `scores` en Supabase, tipos `GameRow`/`ScoreRow` en `lib/supabase/types.ts`.
- `/games`, `/games/[id]` y `/hall-of-fame` leen de Supabase: **un juego nuevo aparece
  en las tres vistas solo con insertar su fila en `games`**. No tocar esas páginas.
- La ruta estática `app/games/<id>/play/page.tsx` tiene prioridad sobre la genérica
  `app/games/[id]/play/page.tsx` (placeholder). No modificar la genérica.
- Clientes Supabase: `@/lib/supabase/client` (browser) y `@/lib/supabase/server`.

---

## Fase 1 — Identificar el juego

1. Leer `$ARGUMENTS`. Determinar:
   - `id` del juego: kebab-case, único, será PK de `games` y segmento de URL.
   - Origen: **referencia** (carpeta en `references/started-games/`) o **desde cero**.
     Si el usuario nombra un juego que coincide con una carpeta (p. ej. "tetris" →
     `03-tetris`), confirmar que se usa esa referencia.
2. Si es **referencia**: leer **todos** los archivos de la carpeta (`index.html`,
   `game.js`, scripts auxiliares como `levels.js`/`spritesheet.js`, `style.css`,
   `README.md`, `CLAUDE.md`, `requirements.md`) y listar `assets/`. Hacer el
   inventario descrito en `porting-guide.md` § Inventario.
3. Si es **desde cero**: pedir al usuario mecánica, controles y condición de game
   over si no están claros. Mantener alcance mínimo jugable.
4. Verificar que `id` no existe ya (`components/games/`, `app/games/<id>/`, specs).

Preguntar en **una sola** tanda solo lo que falte para la fila de `games`:
`title`, `short`, `long` (en español, tono de las demás), `cat`
(`ARCADE` | `PUZZLE` | `SHOOTER`), `color` (`cyan` | `magenta` | `yellow` | `green`)
y `cover`. Proponer valores por defecto razonables para que el usuario solo confirme.

**Cover:** reutilizar una clase existente de `app/globals.css` si encaja
(`cover-bricks`, `cover-tetro`, `cover-snake`, `cover-glot`, `cover-invaders`,
`cover-rocas`, `cover-rana`, `cover-duelo`), o crear `cover-<id>` nueva en
`app/globals.css` siguiendo el mismo patrón (fondo + `::after`/`::before` con
gradientes, sin imágenes). Para diseñar una cover nueva, usar `/frontend-design`.

## Fase 2 — Spec (siguiendo la skill `/spec`)

El proyecto usa Spec Driven Design. El spec del juego se redacta con las reglas
de la skill `/spec`, no con un formato propio.

### 2.1 Leer la skill `/spec` (obligatorio, antes de redactar nada)

Leer completos, con la herramienta Read:

1. `.agents/skills/spec/SKILL.md` — flujo, reglas duras y tono de preguntas.
2. `.agents/skills/spec/template.md` — estructura y reglas de cada sección.

`.claude/skills/spec` es solo un puntero de texto a `../../.agents/skills/spec`; no
leerlo como si fuera la skill. Si alguno de los dos archivos no existe, avisar al
usuario y parar: no inventar la estructura.

Leer también los dos specs más recientes de `specs/` (como pide la Fase 1 de
`/spec`), además de `05-asteroids-game.md` y `06-games-table-leaderboard-supabase.md`.

### 2.2 Aplicar el flujo de `/spec` adaptado a un juego

- **Preguntas (Fase 2 de `/spec`):** las preguntas de la Fase 1 de este skill ya
  cubren datos de `games` y origen. Preguntar solo lo que siga ambiguo, en bloques
  de 3–5 preguntas numeradas, con opciones y una recomendación. Temas típicos:
  qué partes del original se conservan (temas, skins, selector de nivel, sonido),
  stats del HUD React, condición de game over, dificultad. Parar cuando se puedan
  responder las tres preguntas de cierre de `/spec` (archivos, primer y último
  paso, cómo verificar).
- **Redacción sección por sección (Fase 3 de `/spec`):** mostrar cada sección,
  preguntar "¿Esta sección queda así o quieres ajustarla?" y esperar confirmación
  antes de la siguiente. Nunca generar el spec entero en una respuesta.
- **Orden y contenido de las secciones** (según `template.md`), con lo específico
  de un juego:
  1. Cabecera — Estado `Borrador`, Depende de `06-games-table-leaderboard-supabase`,
     fecha de hoy, objetivo en una frase.
  2. Scope — In / Fuera de alcance. En "fuera" va lo que se descarta del original
     (leaderboard local, temas, overlays propios… — ver `porting-guide.md`).
  3. Data model — `INSERT` de la fila de `games` y props del componente canvas.
  4. Implementation plan — los pasos de la Fase 3 de este skill, cada uno
     ejecutable y con su verificación.
  5. Acceptance criteria — booleanos (card en `/games`, detalle, jugable, pausa,
     modal, insert en `scores`, tab en `/hall-of-fame`, build OK, rutas existentes OK).
  6. Decisions — sí/no con razón.
  7. Risks — solo si aplica (p. ej. assets pesados, rendimiento del canvas).
  8. Qué **no** entra en este spec — refuerzo final.
- **Idioma y etiquetas:** mantener las del repo (los specs existentes usan
  `Estado`/`Depende de`/`Fecha`/`Objetivo` y estados en español).
- **Guardar (Fase 4 de `/spec`):** proponer `specs/NN-<id>-game.md` (NN = siguiente
  número libre) y pedir confirmación del nombre antes de escribir. Estado
  `Borrador`. **No marcarlo como `Aprobado`**: lo hace el usuario.

### 2.3 Puerta antes de implementar

No escribir código hasta que el usuario cambie el spec a `Aprobado` o confirme
explícitamente que se implemente. Si prefiere implementar con `/spec-impl`,
terminar aquí e indicarle el comando.

## Fase 3 — Implementación

Seguir el orden. Verificar cada paso antes del siguiente.

### 3.1 Fila en `games` (Supabase)

```sql
INSERT INTO games (id, title, short, long, cat, cover, color)
VALUES ('<id>', '<TITLE>', '<short>', '<long>', '<CAT>', '<cover>', '<color>');
```

- Si hay herramientas MCP de Supabase disponibles (`mcp__supabase__*`), ejecutarlo
  ahí tras confirmar con el usuario (es escritura en BD remota).
- Si no, mostrar el SQL y pedir al usuario que lo ejecute en el SQL Editor.
  Escapar comillas simples (`''`).
- No crear tablas nuevas ni columnas: el esquema es fijo (spec 06).

### 3.2 Assets (solo si la referencia tiene)

Copiar `assets/` a `public/games/<id>/` conservando la estructura. Las rutas en
código pasan a ser absolutas: `'assets/sounds/x.mp3'` → `'/games/<id>/sounds/x.mp3'`.
Scripts de datos (`levels.js`, `spritesheet.js`) **no** van a `public/`: se portan a
TypeScript junto al componente (ver `porting-guide.md`).

### 3.3 Componente `components/games/<Pascal>Game.tsx`

Partir de `component-template.tsx.template` (en este skill). Contrato de props:

```ts
interface <Pascal>GameProps {
  paused: boolean;
  onScoreChange: (score: number) => void;
  onGameOver: (finalScore: number) => void;
  onLivesChange?: (lives: number) => void; // solo si el juego tiene vidas
  onLevelChange?: (level: number) => void; // solo si el juego tiene niveles
}
```

Reglas (las mismas que Asteroids):

- `'use client'`; todo el estado del juego vive dentro de un único `useEffect([])`.
- Props a refs (`pausedRef`, `cbScore`, …) para que el loop lea valores actuales
  sin reiniciar el efecto.
- Pausa: si `pausedRef.current`, el loop llama a `draw()` pero no a `update()`.
- Callbacks disparados solo cuando el valor cambia (comparar con `prev*`);
  `onGameOver` una sola vez por partida (flag `gameOverFired`).
- Eliminar el overlay/pantalla de GAME OVER del juego y su "pulsa X para reiniciar":
  el modal React lo reemplaza. Mantener el HUD propio del canvas si lo tiene.
- Cleanup: `cancelAnimationFrame`, `removeEventListener` de todo listener, pausar
  `Audio`, limpiar `setInterval`/`setTimeout`.
- Sin `any`. Tipar clases y entidades.

Detalle para portar JS vanilla: `porting-guide.md`.

### 3.4 Play-page `app/games/<id>/play/page.tsx`

Partir de `play-page-template.tsx.template` (en este skill). Reemplazar placeholders.
Incluye: `dynamic(..., { ssr: false })`, HUD React, pausa, CRT, modal de game over
con nombre pre-rellenado desde `localStorage['av_player_name']` e insert en `scores`
con `game_id: '<id>'`, `user_id: null`, y botón deshabilitado tras guardar.

Quitar del HUD React las stats que el juego no tenga (vidas/nivel) y añadir las
propias si aportan (p. ej. líneas en Tetris) como estado local extra.

### 3.5 Verificación

1. `npm run build` sin errores de TypeScript.
2. Con `npm run dev` (o `/run`), comprobar:
   - `/games` muestra la card nueva; `/games/<id>` muestra detalle y estado vacío
     "Sé el primero en entrar al salón de la fama".
   - `/games/<id>/play` es jugable; HUD React y canvas coinciden; PAUSA congela.
   - Game over abre el modal; GUARDAR inserta y deshabilita; JUGAR DE NUEVO reinicia.
   - El score aparece en `/games/<id>` y en el tab nuevo de `/hall-of-fame`.
   - `/games/asteroids/play` y demás rutas siguen funcionando.
3. Marcar el spec como `Implementado` y los acceptance criteria verificados.

Informar al usuario qué se verificó y qué no (p. ej. si el INSERT lo debe ejecutar él).

## No hacer

- No modificar `/games`, `/games/[id]`, `/hall-of-fame`, `GamesGrid`, ni la play-page genérica.
- No extraer componente genérico `CanvasGame` ni play-page compartida salvo que el
  usuario lo pida (decisión YAGNI del spec 05; con 3+ juegos, sugerirlo en una línea).
- No añadir RLS, Auth, Realtime ni campos `best`/`plays` (fuera de alcance del spec 06).
- No conservar el leaderboard local (`localStorage`) del juego original: lo sustituye Supabase.
- No hacer commit salvo que el usuario lo pida.
