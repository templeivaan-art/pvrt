# PVRT — prototipo MVP

Plataforma web local (TypeScript + Vite, sin dependencias en tiempo de ejecución) para el paradigma *Progressive Visual Reconstruction Task*.
**Demo en línea:** https://templeivaan-art.github.io/pvrt/

Los documentos de diseño (`EXPERIMENT.md`, `EEG_PROTOCOL.md`) y el registro de decisiones (`DECISIONS.md`, `OPEN_QUESTIONS.md`) están en el proyecto de investigación y no se incluyen en este repositorio. Los identificadores D*n*, O*n* y P*n* del código se refieren a ellos.

> **Estado:** prototipo de demostración. No hay adquisición neurofisiológica conectada ni señales simuladas. La precisión temporal **no está validada con hardware**. Los estímulos son provisionales. No usar para recoger datos científicos.

## Uso

```bash
npm install          # una vez (requiere internet solo para instalar)
npm run dev          # http://localhost:5173  — funciona sin conexión
npm test             # pruebas automatizadas (diseño, línea temporal, manifiesto, datos)
npm run build && npm run preview   # versión compilada local
npm run deploy       # compila y publica en GitHub Pages (rama gh-pages)
```

No abras `index.html` directamente desde el disco: el manifiesto se carga por HTTP local.

**Flujo de la demostración:**

1. Panel del investigador (`#/`): configura los módulos, las condiciones y los tiempos, y revisa la línea temporal.
2. Opcional: abre el monitor de eventos, que se muestra en una ventana aparte.
3. Pulsa "Iniciar sesión". El navegador precarga los estímulos y genera las máscaras; el participante pulsa "Comenzar" (pantalla completa).
4. Al terminar se abre la pantalla de resultados (`#/results`): integridad, resumen, marcadores y exportación.

**Teclas del participante:**

| Tecla | Acción |
|---|---|
| ESPACIO | Avanzar en las pantallas de instrucciones |
| K | Ver la imagen de ayuda (condición B) |
| J | Continuar (K y J con la misma mano, D29) |
| F / J | Sí / no en los ensayos de atención |
| 1–9 o clic | Escalas y elección 4-AFC |
| Shift+Esc | (investigador) Abortar la sesión |

**Recuperación:** el estado completo se guarda en `localStorage` tras cada ensayo. Si la página se cierra, el panel ofrece reanudar. El ensayo interrumpido se registra como `interrupted` y no se repite.

## Exportación

La pantalla de resultados genera:

| Archivo | Contenido |
|---|---|
| `*_events.csv` | Un evento por fila (código, timestamp, frame y contexto) |
| `*_trials.csv` | Una fila por ensayo |
| `*_blocks.csv` | Valoraciones de bloque y comodines |
| `*_session.json` | Configuración, diseño, entorno, integridad, avisos explícitos (`timing_validated_with_hardware: false`, etc.) y todos los datos |
| `*_SHA256SUMS.txt` | Sumas de verificación |

## Estímulos

- `public/stimuli/manifest.json` es la fuente de verdad. Se genera con `npm run manifest` (`scripts/generate-manifest.mjs`).
- Hay tres niveles visuales: `controlled` (M-I), `object` (M-II Niveles 2–3) y `scene` (M-II Nivel 4).
- `identity_sets` define los 4 conjuntos (un vehículo y un animal cada uno). Cada conjunto va a una sola condición por participante (D33). El bloque puente usa `bridge_identities`.
- Las escenas procedurales se normalizan al precargar: su luminancia media se iguala con la del fondo sin tocar el objeto (D24). Las escenas en archivo se muestran tal cual y deben normalizarse antes. La luminancia medida de cada imagen se exporta en `stimulus_luminance` del JSON.
- Todos los assets actuales son **procedurales y provisionales**: no están generados por IA y así se indica al participante.
- Para usar imágenes realistas, copia los archivos a `public/stimuli/img/` y cambia la entrada `asset` de la imagen:

  ```json
  "asset": { "kind": "file", "src": "stimuli/img/truck_blue_left.webp" },
  "provenance": "ai-pregenerated",
  "placeholder": false
  ```

  `mirror: true` produce la variante de orientación exacta a partir del mismo archivo. Las etiquetas de `features` deben describir la imagen real; `validateManifest` comprueba la coherencia original/objetivo.

## Arquitectura

```
src/config     tipos, perfiles temporales EEG/fNIRS/conductual, decisiones pendientes visibles
src/core       lógica pura: diseño y contrabalanceo, línea temporal de fases, instrucciones, RNG con semilla
src/stimuli    manifiesto y validación, colores isoluminantes (CIELAB), renderizadores, phase scrambling (FFT)
src/markers    códigos de evento, sinks (Null / Console / Monitor); puente LSL/TTL previsto, no implementado
src/data       registros, autoguardado, integridad, exportación CSV/JSON + SHA-256
src/run        reloj de frames (rAF), precarga, runner del participante, pantallas
src/ui         panel del investigador, vista de la línea temporal, resultados, monitor
tests          vitest
```

`core/timeline.ts` define las fases de cada tipo de ensayo. La usan tanto el runner como la vista previa, así que lo que se previsualiza es exactamente lo que se ejecuta.

**Temporización:**
- Los cambios de pantalla se hacen dentro de callbacks de `requestAnimationFrame` y las duraciones se cuentan en frames del monitor medido al inicio.
- El timestamp registrado es el del frame en que se solicitó el cambio, no el del encendido físico. Validar con fotodiodo (`EEG_PROTOCOL.md` §5).
