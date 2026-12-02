/**
 * Pluggable narrator.
 *
 * A narrator only turns an already-decided event into words.
 * It must never change HP, inventory, location, or dice.
 *
 * Default is a no-op: it returns the hand-written template text.
 * A later milestone can add AiNarrator behind a server-side proxy.
 */

export class NoOpNarrator {
  id = 'noop';

  /** @param {{ templateText: string, kind?: string }} event */
  async narrate(event) {
    return event.templateText;
  }
}

/** Factory so the rest of the game never hard-codes a class. */
export function createNarrator(kind = 'noop') {
  // Later: if (kind === 'ai') return new AiNarrator(options)
  return new NoOpNarrator();
}
