// Mirror of 06_Decisiones/DECISIONS.md "Propuestas" and OPEN_QUESTIONS.md items that the prototype
// exposes as configuration. Shown in the researcher panel so that defaults are never mistaken for
// approved scientific decisions.

export interface PendingItem {
  id: string;
  text: string;
  where: string;
}

// P1–P10 were decided on 2026-11-30 (D37–D46 in DECISIONS.md). No proposals pending.
export const PENDING_PROPOSALS: PendingItem[] = [];

// O6, O7, O8, O9, O12, O13, O17, O19–O22 were resolved on 2026-11-30 (D22–D35). What remains open
// of them is listed here with a new id.
export const OPEN_IN_CONFIG: PendingItem[] = [
  { id: 'O11b', text: 'Instrucción del Nivel 4 más larga (5 s frente a 4 s) sin compensar', where: 'timings.instructionL4' },
  { id: 'O12b', text: 'Visibilidad del contador de comodines (ahora visible en la señal) y de los ensayos restantes (no se muestran)', where: 'cue.B' },
  { id: 'O13b', text: 'Valor común de la imaginación M-I/M-II: se ha tomado el de M-II (8 s EEG, 15 s fNIRS, 6 s conductual)', where: 'timings.imagery' },
  { id: 'O18', text: 'Bloques fNIRS de percepción (diseño por bloques) aún no implementados', where: 'profile = fnirs' },
  { id: 'O23', text: 'En B, ver ayuda y continuar usan dedos distintos de la misma mano (índice J / corazón K)', where: 'keys' },
  { id: 'O27', text: 'Sin textura de control (D43): las ventanas con y sin ayuda difieren en estimulación visual, no solo en contenido', where: 'display.controlScreen' },
  { id: 'O24', text: 'Definición operativa de la dificultad: número de transformaciones no diagnósticas (validar en el piloto)', where: 'manifest.experimental' },
];
