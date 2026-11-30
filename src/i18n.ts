import type { Lang } from './config/types';

type Dict = Record<string, string>;

const es: Dict = {
  // participant — general
  'p.pressSpace': 'Pulsa ESPACIO para continuar',
  'p.pressSpaceStart': 'Pulsa ESPACIO para comenzar',
  'p.welcome.title': 'Bienvenida/o',
  'p.welcome.body':
    'En esta tarea verás imágenes y tendrás que imaginarlas, transformarlas o crear imágenes nuevas en tu mente.\n\nCuando aparezca una cruz (+) en el centro, mantén la mirada en ella y evita moverte o parpadear en exceso.\n\nJusto después de cada imagen verás durante medio segundo una textura borrosa y sin forma. Es normal: sirve para "borrar" la imagen anterior. Mantén la mirada en el centro.\n\nNo hay respuestas correctas en las escalas: responde con sinceridad.',
  'p.placeholderNotice': 'Prototipo de demostración: los estímulos son provisionales.',
  'p.end.title': 'Fin de la sesión',
  'p.end.body': 'Muchas gracias por tu participación.',
  'p.pause.title': 'Pausa',
  'p.pause.body': 'Descansa unos segundos. Cuando estés listo/a, continúa.',
  'p.resume': 'Sesión reanudada',

  // block instructions
  'b.M1_perception.title': 'Observación',
  'b.M1_perception.body':
    'Verás imágenes de una en una. Obsérvalas con atención manteniendo la mirada en el centro.\n\nEn algunos ensayos se te preguntará si una imagen es la misma que acabas de ver.',
  'b.M1_reconstruction.title': 'Reconstrucción mental',
  'b.M1_reconstruction.body':
    'Verás una imagen. Cuando desaparezca, imagínala con el mayor detalle posible mientras miras la cruz.\n\nDespués indicarás cómo de vívida fue tu imagen mental.',
  'b.M2_bridge.title': 'Reconstrucción mental',
  'b.M2_bridge.body':
    'Verás un objeto nuevo. Cuando desaparezca, imagínalo con el mayor detalle posible mientras miras la cruz.',
  'b.M2_A.title': 'Imaginación autónoma',
  'b.M2_A.body':
    'Verás un objeto y una instrucción para transformarlo o crear una escena nueva.\n\nConstruye la imagen en tu mente sin ayuda. Durante la cruz final, mantén la imagen con el mayor detalle posible.',
  'b.M2_B.title': 'Ayuda de IA opcional',
  'b.M2_B.body':
    'Igual que antes, pero puedes usar un comodín para ver una imagen de lo que debes imaginar antes de hacerlo.\n\nTienes {tokens} comodín/es en este bloque. Úsalos solo si lo consideras útil.\n\nLa imagen de ayuda está generada previamente: no procede de tu actividad cerebral.',
  'b.M2_C.title': 'Imagen de referencia',
  'b.M2_C.body':
    'En este bloque verás siempre una imagen de referencia de lo que debes imaginar. Después desaparecerá y deberás mantenerla en tu mente.',
  'b.M2_D.title': 'Ayuda de IA asignada',
  'b.M2_D.body':
    'En este bloque, el sistema decidirá al azar en qué ensayos ves una imagen de ayuda. Tú no eliges. Al comienzo de cada ensayo se te indicará si habrá imagen de ayuda.\n\nLa imagen de ayuda está generada previamente: no procede de tu actividad cerebral.',
  'b.M2_D_assist.title': 'Ayuda de IA asignada',
  'b.M2_D_assist.body':
    'En este bloque, el sistema decidirá al azar en qué ensayos ves una imagen de ayuda. Tú no eliges.\n\nLa imagen de ayuda está generada previamente: no procede de tu actividad cerebral.',
  'b.localizer.title': 'Observación final',
  'b.localizer.body': 'Verás varias imágenes. Obsérvalas con atención manteniendo la mirada en el centro.',

  // condition cues
  'cue.A': 'Imaginación autónoma',
  'cue.B': 'Ayuda de IA disponible · comodines: {tokens}',
  'cue.C': 'Con imagen de referencia',
  'cue.D': 'Ayuda de IA asignada por el sistema',
  'cue.D.assisted': 'Este ensayo: CON imagen de ayuda',
  'cue.D.unassisted': 'Este ensayo: SIN imagen de ayuda',
  'cue.bridge': 'Reconstrucción',

  // decision
  'dec.continue': '{key}: continuar',
  'dec.assist': '{key}: ver imagen de ayuda (quedan {tokens})',
  'dec.noAssist': '{key}: continuar sin ayuda',
  'dec.noTokens': 'Sin comodines disponibles',

  // assistance labels
  'assist.label.ai': 'Imagen generada previamente · no procede de tu actividad cerebral',
  'assist.label.ref': 'Imagen de referencia generada previamente · no procede de tu actividad cerebral',
  'assist.label.placeholder': 'Estímulo provisional (no generado por IA)',
  'assist.assigned': 'Ayuda asignada',
  'assist.none': 'Sin imagen de ayuda',

  // instructions template
  'ins.lead': 'Imagina {thing}:',
  'ins.color': 'de color {value}',
  'ins.orientation': 'mirando hacia la {value}',
  'val.red': 'ROJO',
  'val.blue': 'AZUL',
  'val.left': 'IZQUIERDA',
  'val.right': 'DERECHA',
  'ins.size.large': 'MÁS GRANDE',
  'ins.texture.spots': 'con manchas claras',
  'ins.element.wings': 'con alas transparentes',
  'ins.element.balloons': 'sujeto a tres globos',
  'ins.context.night-city': 'sobrevolando una ciudad futurista de noche',
  'ins.context.leaf-night-rain': 'sobre una hoja, de noche, bajo la lluvia',
  'ins.context.day-meadow': 'en un prado soleado',
  'thing.truck': 'este camión',
  'thing.bus': 'este autobús',
  'thing.frog': 'esta rana',
  'thing.turtle': 'esta tortuga',
  'thing.tractor': 'este tractor',
  'thing.van': 'esta furgoneta',
  'thing.rabbit': 'este conejo',
  'thing.elephant': 'este elefante',
  'thing.locomotive': 'esta locomotora',
  'thing.snail': 'este caracol',

  // scales
  'scale.imagery_check.q': '¿Pudiste formar la imagen mental?',
  'scale.imagery_check.1': 'Sí',
  'scale.imagery_check.2': 'Parcialmente',
  'scale.imagery_check.3': 'No',
  'scale.vividness.q': '¿Cómo de vívida fue tu imagen mental?',
  'scale.vividness.lo': 'Sin imagen',
  'scale.vividness.hi': 'Tan vívida como verla',
  'scale.effort.q': '¿Cuánto esfuerzo mental te ha supuesto?',
  'scale.effort.lo': 'Muy poco',
  'scale.effort.hi': 'Muchísimo',
  'scale.confidence.q': '¿Qué seguridad tienes en tu elección?',
  'scale.confidence.lo': 'Ninguna',
  'scale.confidence.hi': 'Total',
  'scale.fidelity.q': '¿Cuánto se parecía tu imagen mental a la opción elegida?',
  'scale.fidelity.lo': 'Nada',
  'scale.fidelity.hi': 'Idéntica',
  'scale.perceived_difficulty.q': '¿Qué dificultad ha tenido este bloque?',
  'scale.perceived_difficulty.lo': 'Muy fácil',
  'scale.perceived_difficulty.hi': 'Muy difícil',
  'scale.ai_usefulness.q': '¿Qué utilidad ha tenido la imagen de ayuda en este bloque?',
  'scale.ai_usefulness.lo': 'Ninguna',
  'scale.ai_usefulness.hi': 'Muchísima',
  'scale.hint': 'Haz clic o pulsa una tecla numérica',

  'afc.q': '¿Qué imagen se ajusta mejor a lo que debías imaginar?',
  'afc.hint': 'Haz clic o pulsa 1–4',
  'catch.q': '¿Es la misma imagen que acabas de ver?',
  'catch.yes': '{key}: sí',
  'catch.no': '{key}: no',
};

const en: Dict = {
  'p.pressSpace': 'Press SPACE to continue',
  'p.pressSpaceStart': 'Press SPACE to start',
  'p.welcome.title': 'Welcome',
  'p.welcome.body':
    'In this task you will see images and will have to imagine them, transform them or create new images in your mind.\n\nWhenever a cross (+) appears in the centre, keep your eyes on it and avoid moving or blinking excessively.\n\nRight after each image you will briefly see (half a second) a blurry, shapeless texture. This is normal: it "erases" the previous image. Keep your eyes on the centre.\n\nThere are no right answers on the rating scales: answer honestly.',
  'p.placeholderNotice': 'Demonstration prototype: stimuli are provisional.',
  'p.end.title': 'End of session',
  'p.end.body': 'Thank you very much for taking part.',
  'p.pause.title': 'Break',
  'p.pause.body': 'Rest for a few seconds. Continue when you are ready.',
  'p.resume': 'Session resumed',

  'b.M1_perception.title': 'Observation',
  'b.M1_perception.body':
    'You will see images one at a time. Look at them carefully while keeping your eyes on the centre.\n\nOn some trials you will be asked whether an image is the one you have just seen.',
  'b.M1_reconstruction.title': 'Mental reconstruction',
  'b.M1_reconstruction.body':
    'You will see an image. When it disappears, imagine it in as much detail as possible while looking at the cross.\n\nYou will then rate how vivid your mental image was.',
  'b.M2_bridge.title': 'Mental reconstruction',
  'b.M2_bridge.body': 'You will see a new object. When it disappears, imagine it in as much detail as possible while looking at the cross.',
  'b.M2_A.title': 'Autonomous imagery',
  'b.M2_A.body':
    'You will see an object and an instruction to transform it or to create a new scene.\n\nBuild the image in your mind without help. During the final cross, hold the image in as much detail as possible.',
  'b.M2_B.title': 'Optional AI assistance',
  'b.M2_B.body':
    'As before, but you may use a token to see an image of what you have to imagine before doing so.\n\nYou have {tokens} token(s) in this block. Use them only if you find it useful.\n\nThe assistance image was generated in advance: it does not come from your brain activity.',
  'b.M2_C.title': 'Reference image',
  'b.M2_C.body': 'In this block you will always see a reference image of what you have to imagine. It will then disappear and you must hold it in your mind.',
  'b.M2_D.title': 'Assigned AI assistance',
  'b.M2_D.body':
    'In this block the system randomly decides on which trials you see an assistance image. You do not choose. At the start of each trial you will be told whether there will be an assistance image.\n\nThe assistance image was generated in advance: it does not come from your brain activity.',
  'b.M2_D_assist.title': 'Assigned AI assistance',
  'b.M2_D_assist.body':
    'In this block the system randomly decides on which trials you see an assistance image. You do not choose.\n\nThe assistance image was generated in advance: it does not come from your brain activity.',
  'b.localizer.title': 'Final observation',
  'b.localizer.body': 'You will see several images. Look at them carefully while keeping your eyes on the centre.',

  'cue.A': 'Autonomous imagery',
  'cue.B': 'AI assistance available · tokens: {tokens}',
  'cue.C': 'With reference image',
  'cue.D': 'AI assistance assigned by the system',
  'cue.D.assisted': 'This trial: WITH assistance image',
  'cue.D.unassisted': 'This trial: WITHOUT assistance image',
  'cue.bridge': 'Reconstruction',

  'dec.continue': '{key}: continue',
  'dec.assist': '{key}: see assistance image ({tokens} left)',
  'dec.noAssist': '{key}: continue without help',
  'dec.noTokens': 'No tokens left',

  'assist.label.ai': 'Image generated in advance · not derived from your brain activity',
  'assist.label.ref': 'Reference image generated in advance · not derived from your brain activity',
  'assist.label.placeholder': 'Provisional stimulus (not AI-generated)',
  'assist.assigned': 'Assistance assigned',
  'assist.none': 'No assistance image',

  'ins.lead': 'Imagine {thing}:',
  'ins.color': '{value} in colour',
  'ins.orientation': 'facing {value}',
  'val.red': 'RED',
  'val.blue': 'BLUE',
  'val.left': 'LEFT',
  'val.right': 'RIGHT',
  'ins.size.large': 'LARGER',
  'ins.texture.spots': 'with light spots',
  'ins.element.wings': 'with transparent wings',
  'ins.element.balloons': 'held up by three balloons',
  'ins.context.night-city': 'flying over a futuristic city at night',
  'ins.context.leaf-night-rain': 'on a leaf, at night, in the rain',
  'ins.context.day-meadow': 'in a sunny meadow',
  'thing.truck': 'this truck',
  'thing.bus': 'this bus',
  'thing.frog': 'this frog',
  'thing.turtle': 'this turtle',
  'thing.tractor': 'this tractor',
  'thing.van': 'this van',
  'thing.rabbit': 'this rabbit',
  'thing.elephant': 'this elephant',
  'thing.locomotive': 'this locomotive',
  'thing.snail': 'this snail',

  'scale.imagery_check.q': 'Were you able to form the mental image?',
  'scale.imagery_check.1': 'Yes',
  'scale.imagery_check.2': 'Partially',
  'scale.imagery_check.3': 'No',
  'scale.vividness.q': 'How vivid was your mental image?',
  'scale.vividness.lo': 'No image',
  'scale.vividness.hi': 'As vivid as seeing it',
  'scale.effort.q': 'How much mental effort did it take?',
  'scale.effort.lo': 'Very little',
  'scale.effort.hi': 'A great deal',
  'scale.confidence.q': 'How confident are you in your choice?',
  'scale.confidence.lo': 'Not at all',
  'scale.confidence.hi': 'Completely',
  'scale.fidelity.q': 'How similar was your mental image to the option you chose?',
  'scale.fidelity.lo': 'Not at all',
  'scale.fidelity.hi': 'Identical',
  'scale.perceived_difficulty.q': 'How difficult was this block?',
  'scale.perceived_difficulty.lo': 'Very easy',
  'scale.perceived_difficulty.hi': 'Very difficult',
  'scale.ai_usefulness.q': 'How useful was the assistance image in this block?',
  'scale.ai_usefulness.lo': 'Not at all',
  'scale.ai_usefulness.hi': 'Extremely',
  'scale.hint': 'Click or press a number key',

  'afc.q': 'Which image best matches what you had to imagine?',
  'afc.hint': 'Click or press 1–4',
  'catch.q': 'Is this the same image you have just seen?',
  'catch.yes': '{key}: yes',
  'catch.no': '{key}: no',
};

const DICTS: Record<Lang, Dict> = { es, en };

export function t(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const raw = DICTS[lang][key] ?? DICTS.es[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export function hasKey(lang: Lang, key: string): boolean {
  return key in DICTS[lang];
}

export const I18N_KEYS = { es: Object.keys(es), en: Object.keys(en) };
