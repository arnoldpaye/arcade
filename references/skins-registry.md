# Skins Registry

Registro del agente `skin-designer`. Cada juego debe tener `classic` (default), `neon` y `retro`, legibles en modo oscuro.

Estados: `falta`, `revisar`, `implementado`.

## Matriz de cumplimiento

| Juego       | classic      | neon         | retro        | Contraste mín. (texto / entidades) | Última revisión | Notas                                                                 |
| ----------- | ------------ | ------------ | ------------ | ---------------------------------- | --------------- | --------------------------------------------------------------------- |
| `asteroides` | implementado | implementado | implementado | 14.92:1 / 5.29:1                   | 2026-12-03      | classic = vector blanco original sin cambios visuales.                |
| `tetris`    | falta        | falta        | falta        | —                                  | 2026-12-03      | No auditado en esta ejecución (encargo limitado a Asteroids).         |
| `arkanoid`  | falta        | falta        | falta        | —                                  | 2026-12-03      | No auditado en esta ejecución. Requiere decisión de tinte de sprites. |
| `snake`     | falta        | falta        | falta        | —                                  | 2026-12-03      | No auditado en esta ejecución. Frutas con sprites.                    |

## Paletas

### asteroides

Archivo: `components/games/asteroids/skins.ts`. Ratios WCAG contra el fondo del propio skin.

| Token          | classic                         | neon                                     | retro                    |
| -------------- | ------------------------------- | ---------------------------------------- | ------------------------ |
| `bg`           | `#000` (L=0)                    | `#05050f` (L≈0.0018)                     | `#020a04` (L≈0.0024)     |
| `grid`         | — (`gridStep: 0`)               | `#05131d`, paso 40 — 1.08:1              | `#0a2a12`, paso 40 — 1.29:1 |
| `ship`         | `#fff` — 21:1                   | `#00f5ff` — 14.98:1                      | `#33ff66` — 14.92:1      |
| `shipFill`     | null                            | `rgba(0,245,255,0.12)` (decoración)      | null                     |
| `thrust`       | `rgba(255,130,0,0.85)` — 6.18:1 | `#ff006e` — 5.29:1                       | `#1fcc4d` — 9.35:1       |
| `asteroid`     | `#fff` — 21:1                   | `#ff006e` — 5.29:1                       | `#1fcc4d` — 9.35:1, trazo discontinuo `[6,3]` |
| `asteroidFill` | null                            | `rgba(255,0,110,0.12)` → `#23041a` — 1.07:1 | null                  |
| `bullet`       | `#fff` círculo — 21:1           | `#f5ff00` círculo — 18.5:1               | `#33ff66` cuadrado — 14.92:1 |
| `particle`     | `#fff` + fade alpha — 21:1      | `#00ff88` — 15.1:1                       | `#19993a` — 5.40:1       |
| `hudText`      | `#fff` — 21:1                   | `#00f5ff` — 14.98:1                      | `#33ff66` — 14.92:1      |
| `lifeIcon`     | `#fff` — 21:1                   | `#00f5ff` — 14.98:1                      | `#33ff66` — 14.92:1      |
| `lineWidth`    | 1.5 (vida 1.2)                  | 1.5 (vida 1.2)                           | 2 (vida 1.6)             |
| `lineJoin`     | round                           | round                                    | miter                    |
| `pixelated`    | false                           | false                                    | true                     |
| `glow`         | 0                               | 12                                       | 0                        |

## Decisiones

- 2026-12-03 — infraestructura: creados `lib/skins.ts` (sin `"use client"`, para poder importar constantes desde server components) y `components/SkinSelector.tsx` (`btn` activo / `btn ghost` inactivo, `aria-pressed`, contenedor flex inline). No se tocó `app/globals.css`.
- 2026-12-03 — infraestructura: `useGameSkin` lee `localStorage` en `useEffect` según contrato; se suprime `react-hooks/set-state-in-effect` en esa línea con comentario justificativo.
- 2026-12-03 — asteroids: el catálogo (`references/implemented-games.md`) no tiene fila con id `asteroids`; se toma la fila `asteroides` (color `cyan`) como equivalente. Acento neón = cyan (nave + HUD).
- 2026-12-03 — asteroids: `classic` reproduce el look original píxel a píxel; las partículas pasan de `rgba(255,255,255,a)` a `globalAlpha = a` + `#fff`, resultado visual idéntico sin hex sueltos en el componente.
- 2026-12-03 — asteroids: `retro` distingue entidades por tono y forma: nave en tono más brillante con línea continua, asteroides tono medio con trazo discontinuo, balas cuadradas, partículas tono bajo.
- 2026-12-03 — asteroids: el glow `neon` se aplica solo al trazo (no al relleno ni al texto del HUD) y se restablece `shadowBlur = 0` tras cada entidad.
- 2026-12-03 — asteroids: error de lint preexistente en `app/games/asteroides/play/page.tsx` (`setName` dentro de `useEffect` al game over) no corregido: es lógica de guardado de puntuación, fuera de mi alcance.
- 2026-12-03 — asteroides: la play-page estaba en `app/games/asteroids/` pero el id en `games` es `asteroides`, así que la biblioteca abría el reproductor genérico (sin selector). Movida a `app/games/asteroides/play/page.tsx` con `GAME_ID = 'asteroides'` (clave `av_skin_asteroides`; scores ahora con `game_id` válido). La carpeta de paleta `components/games/asteroids/` mantiene el nombre del componente.
