/** Seeded RNG and dice. All game rolls go through here — never through a narrator. */

export function createRng(seed, stateValue) {
  let a = (stateValue === undefined || stateValue === null ? seed : stateValue) >>> 0;

  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    seed,
    next,
    getState() {
      return a >>> 0;
    },
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    die(sides) {
      return 1 + Math.floor(next() * sides);
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    weighted(items) {
      const total = items.reduce((s, i) => s + (i.weight || 1), 0);
      let r = next() * total;
      for (const item of items) {
        r -= item.weight || 1;
        if (r <= 0) return item;
      }
      return items[items.length - 1];
    },
  };
}

/** Parse a simple dice expression like "1d8", "2d6+1", "1d20-2". */
export function parseDice(expr) {
  const m = String(expr).trim().match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if (!m) throw new Error(`Bad dice expression: ${expr}`);
  return { count: Number(m[1]), sides: Number(m[2]), bonus: m[3] ? Number(m[3]) : 0 };
}

export function rollDice(rng, expr) {
  const { count, sides, bonus } = parseDice(expr);
  const parts = [];
  let total = bonus;
  for (let i = 0; i < count; i++) {
    const v = rng.die(sides);
    parts.push(v);
    total += v;
  }
  return { expr, parts, bonus, total };
}

export function d20(rng, modifier = 0) {
  const value = rng.die(20);
  return { die: 20, value, modifier, total: value + modifier };
}
