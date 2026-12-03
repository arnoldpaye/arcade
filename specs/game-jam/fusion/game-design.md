# GAME DESIGN — FUSIÓN

> **Tema:** fusion — FUSIÓN
> **Game ID:** `fusion`
> **Estado:** Borrador
> **Fecha:** 2026-12-03

---

## Concepto

Un reactor de 4×4 celdas lleno de núcleos de energía neón. Con cada pulsación el jugador inclina el reactor: todos los núcleos se deslizan a la vez y dos núcleos gemelos que chocan se fusionan en uno de nivel superior. Encadenar varias fusiones en un mismo movimiento multiplica los puntos, mientras el pulso del reactor inyecta núcleos extra cada vez más a menudo hasta que el tablero colapsa.

### Encaje con el tema

"Fusión" se interpreta literalmente como fusión nuclear: cada ficha es un núcleo con un nivel de energía (1, 2, 3…), y fusionar dos núcleos del mismo nivel produce un núcleo de nivel +1. Los números visibles son niveles, no potencias de dos, y la tensión extra viene del "pulso del reactor", un elemento propio que no existe en los juegos comerciales del género.

## Ideas evaluadas

Criterios puntuados de 1 a 5. Balance actual del catálogo: PUZZLE 2 juegos (`caida`, `tetris`), ARCADE 5, SHOOTER 3, VERSUS 1; color `magenta` 2 juegos, `cyan` 3, `yellow` 3, `green` 4.

| Idea | Cat | Retro | Score | Canvas | Catálogo | Esfuerzo | Original | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **FUSIÓN** — reactor 4×4 deslizante, núcleos gemelos se fusionan, multiplicador de cadena y pulso del reactor | PUZZLE | 4 | 5 | 5 | 5 | 4 | 5 | **28** |
| **Columna de fusión** — núcleos caen en 5 columnas y se fusionan al tocar uno igual | PUZZLE | 4 | 5 | 5 | 4 | 3 | 3 | 24 |
| **Fusión orbital** — una nave dispara partículas a un núcleo central para fusionarlas por color | SHOOTER | 5 | 4 | 4 | 3 | 3 | 4 | 23 |

### Ideas descartadas

- **Columna de fusión** — su mecánica de piezas que caen se solapa con `tetris` y `caida`, y la física de caída y apilado añade esfuerzo sin aportar una categoría nueva.
- **Fusión orbital** — SHOOTER ya tiene 3 juegos; necesita apuntado, proyectiles y colisiones circulares, más esfuerzo que un tablero discreto, y su puntuación depende de la precisión más que de la estrategia.

## Loop de juego

1. La partida empieza con 2 núcleos en celdas aleatorias del reactor 4×4.
2. El jugador pulsa una dirección. Todos los núcleos se deslizan hasta el borde o hasta chocar con otro núcleo (100 ms de animación).
3. Los pares de núcleos gemelos que chocan se fusionan y suman puntos; si hay varias fusiones en el mismo movimiento, se aplica el multiplicador de cadena.
4. Aparece 1 núcleo nuevo en una celda vacía. Cada cierto número de movimientos, el pulso del reactor añade 1 núcleo extra.
5. El jugador repite hasta que el reactor se llena y no queda ninguna fusión posible.

Una partida típica dura entre 3 y 10 minutos. No hay temporizador: la presión viene del pulso, que acelera con cada disparo.

## Mecánicas

- **Reactor:** grilla de 4×4 celdas. Cada celda está vacía o contiene un núcleo.
- **Núcleo:** entidad con un `level` entero ≥ 1. El número dibujado es el nivel.
- **Deslizamiento:** al pulsar una dirección, cada fila (izquierda/derecha) o columna (arriba/abajo) se procesa empezando por el núcleo más cercano al borde de destino:
  - Los núcleos se compactan hacia ese borde, sin huecos.
  - Si dos núcleos consecutivos (tras compactar) tienen el mismo nivel, se fusionan en uno de nivel +1 en la posición más cercana al borde.
  - Un núcleo resultante de una fusión no vuelve a fusionarse en el mismo movimiento. Ejemplo: fila `[1, 1, 2, 0]` hacia la izquierda da `[2, 2, 0, 0]`, no `[3, 0, 0, 0]`.
  - Con tres iguales, se fusionan los dos más cercanos al borde: `[1, 1, 1, 0]` hacia la izquierda da `[2, 1, 0, 0]`.
  - Con cuatro iguales se forman dos pares: `[1, 1, 1, 1]` hacia la izquierda da `[2, 2, 0, 0]`.
- **Movimiento válido:** solo cuenta si al menos un núcleo cambia de celda o se fusiona. Un movimiento que no cambia el tablero se ignora: no suma movimientos, no genera núcleos y no avanza el pulso.
- **Spawn tras cada movimiento válido:** 1 núcleo en una celda vacía aleatoria, nivel 1 con probabilidad 0,9 y nivel 2 con probabilidad 0,1.
- **Pulso del reactor:** contador `pulseIn` que baja 1 por movimiento válido. Al llegar a 0, se añade 1 núcleo extra de nivel 1 en otra celda vacía aleatoria (si no queda ninguna, el núcleo extra se pierde) y el contador se reinicia con el siguiente intervalo (ver Curva de dificultad).
- **Multiplicador de cadena:** si un movimiento produce `k` fusiones, cada fusión de ese movimiento vale sus puntos base × `min(k, 4)`.
- **Buffer de input:** durante los 100 ms de animación se guarda 1 dirección pendiente (la última pulsada gana) y se aplica al terminar la animación.
- **Sin power-ups**, sin vidas, sin deshacer.

## Controles

| Tecla | Acción |
| --- | --- |
| `←` / `A` | Inclinar el reactor a la izquierda |
| `→` / `D` | Inclinar el reactor a la derecha |
| `↑` / `W` | Inclinar el reactor hacia arriba |
| `↓` / `S` | Inclinar el reactor hacia abajo |

Las flechas llevan `preventDefault` para no hacer scroll. Se ignoran las pulsaciones con `e.repeat` (mantener la tecla no encadena movimientos).

Pausa solo desde el botón de la plataforma (sin `P`/`Esc`).

## Condición de fin

- **Game over (colapso del reactor):** tras resolver un movimiento y sus spawns, las 16 celdas están ocupadas y no hay dos núcleos adyacentes (horizontal o vertical) del mismo nivel. Se comprueba cuando termina la animación de ese movimiento, para que el jugador vea el tablero final.
- **FIN manual:** el botón FIN de la play-page termina la partida con la puntuación actual.
- **Sin victoria:** la partida es infinita. El nivel máximo teórico es 17; no se trata como meta.

## Puntuación

- **Puntos base** de una fusión que produce un núcleo de nivel `L`: `2^L`.
  - Nivel 2 → 4 puntos, nivel 3 → 8, nivel 5 → 32, nivel 8 → 256, nivel 11 → 2048.
- **Multiplicador de cadena:** con `k` fusiones en el mismo movimiento, cada una vale `2^L × min(k, 4)`.
  - 1 fusión → ×1, 2 → ×2, 3 → ×3, 4 o más → ×4.
  - Ejemplo: un movimiento con dos fusiones a nivel 2 suma `(4 + 4) × 2 = 16`.
  - Ejemplo: un movimiento con fusiones a niveles 3, 3 y 4 suma `(8 + 8 + 16) × 3 = 96`.
- Los núcleos que aparecen por spawn o pulso no dan puntos.
- La puntuación es siempre un entero y solo crece.

## Curva de dificultad

No hay velocidad: la dificultad la marca el pulso del reactor, que dispara cada vez más a menudo.

| Pulso nº | Movimientos hasta el pulso | Movimiento acumulado |
| --- | --- | --- |
| 1 | 20 | 20 |
| 2 | 18 | 38 |
| 3 | 16 | 54 |
| 4 | 14 | 68 |
| 5 | 12 | 80 |
| 6 | 10 | 90 |
| 7 en adelante | 8 | 98, 106, 114… |

- `PULSE_START = 20`, `PULSE_DEC = 2`, `PULSE_MIN = 8`.
- Siguiente intervalo: `max(PULSE_MIN, intervalo_actual − PULSE_DEC)`.
- Desde el movimiento 98, el reactor recibe 1 núcleo extra cada 8 movimientos (1,125 núcleos por movimiento de media).

## Estética

- **Paleta:**
  - Fondo `#0a0a18`; carcasa del reactor `#12121f`; celdas vacías `#1a1a2e`; texto del HUD `#e0e0ff`.
  - Borde del reactor `#ff006e` (magenta, color del juego).
  - Núcleos por nivel: 1 `#00f0ff`, 2 `#39ff14`, 3 `#f5ff00`, 4 `#ff7700`, 5 `#ff006e`, 6 `#aa00ff`, 7 `#4d7cff`, 8 `#ff4df0`.
  - Nivel 9 o más: borde `#ffffff` con un segundo anillo del color `NEON[(L − 9) % 8]`.
- **Entidades:**
  - **Reactor:** rectángulo redondeado (radio 16 px) de 540×540 en `(30, 30)`, relleno `#12121f`, borde 2 px `#ff006e` con `shadowBlur` 12.
  - **Celda vacía:** rectángulo redondeado (radio 10 px) de 120×120, relleno `#1a1a2e`.
  - **Núcleo:** rectángulo redondeado (radio 10 px) de 120×120 relleno `#12121f`, borde 4 px del color de su nivel, `shadowBlur = 8 + 2 × min(L, 8)` con el mismo color, número del nivel centrado en monospace bold 52 px (44 px si `L ≥ 10`) del color de su nivel. Detrás del número, un círculo de 40 px de radio del mismo color con alpha 0,15 sugiere el "núcleo".
  - **Animación de deslizamiento:** 100 ms con ease-out cuadrático desde la celda de origen hasta la de destino. Los núcleos absorbidos viajan hasta la celda de fusión y desaparecen al llegar.
  - **Flash de fusión:** el núcleo resultante escala 1 → 1,15 → 1 durante 150 ms tras el deslizamiento.
  - **Aparición:** los núcleos nuevos escalan 0 → 1 durante 120 ms tras el deslizamiento.
  - **Pulso:** el borde del reactor parpadea a `#ffffff` con `shadowBlur` 30 durante 300 ms al disparar.
- **HUD del canvas:** panel a la derecha del reactor, x = 600–780, texto monospace alineado a la izquierda:
  - `FUSIÓN` (24 px, `#ff006e`, glow) en y = 60.
  - `PUNTOS` y el valor en y = 130/160.
  - `NÚCLEO MÁX` y el valor (del color de ese nivel) en y = 220/250.
  - `MOVIMIENTOS` y el valor en y = 310/340.
  - `PULSO EN` y los movimientos restantes en y = 400/430; en `#ff006e` cuando quedan 3 o menos.
  - `CADENA ×k` (28 px, `#f5ff00`) en y = 510 durante 600 ms tras un movimiento con 2 o más fusiones.
- **Cover:** nueva `cover-fusion` en `app/globals.css`: fondo radial `#2a0030` → `#0a0a18` y un `::after` cuadrado y centrado con una mini grilla de 4×4 celdas cuadradas pixeladas, 11 oscuras (`#1a1a2e`) y 5 neón (cian, verde, blanco central, magenta y amarillo), con `drop-shadow` magenta. El CSS completo está en `spec.md`. Ninguna cover existente representa un tablero de fichas.

## Encaje en el catálogo

- **Categoría:** PUZZLE — es la categoría jugable con menos juegos reales (2 frente a 5 de ARCADE y 3 de SHOOTER).
- **Color:** magenta — es el color menos usado del catálogo (2 juegos, frente a 3 de cyan, 3 de yellow y 4 de green) y refuerza la temática de energía del reactor; el borde y el título del canvas lo usan como acento.
- **Diferencia con juegos existentes:** es el primer puzzle por turnos del catálogo, sin gravedad ni reloj. `tetris` y `caida` son de piezas que caen en tiempo real; FUSIÓN es estratégico, de decisiones discretas, con un pulso que crea presión sin exigir reflejos.
