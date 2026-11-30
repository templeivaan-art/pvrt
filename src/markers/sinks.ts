// Marker output layer (D8). The runner never talks to hardware directly: it emits every event to the
// local log and to the configured sinks. No acquisition system is assumed or simulated.
//
// Planned (not implemented in the MVP): WebSocketBridgeSink → local Python bridge → LSL outlet
// (pylsl) or parallel/serial/USB TTL. Its latency must be measured with a photodiode before use.

import type { EventRecord } from '../data/records';

export interface MarkerSink {
  readonly name: string;
  send(e: EventRecord): void;
  close?(): void;
}

export class NullSink implements MarkerSink {
  readonly name = 'null';
  send(): void {}
}

export class ConsoleSink implements MarkerSink {
  readonly name = 'console';
  send(e: EventRecord): void {
    console.debug(`[PVRT] ${e.event_timestamp.toFixed(2)} ${e.event_code} ${e.event_label} ${e.trial_id}`);
  }
}

/** Forwards events to the researcher's monitor window (same machine, same origin). */
export class MonitorSink implements MarkerSink {
  readonly name = 'monitor';
  private ch: BroadcastChannel | null = null;
  constructor() {
    try {
      this.ch = new BroadcastChannel('pvrt-events');
    } catch {
      this.ch = null;
    }
  }
  send(e: EventRecord): void {
    this.ch?.postMessage(e);
  }
  close(): void {
    this.ch?.close();
  }
}
