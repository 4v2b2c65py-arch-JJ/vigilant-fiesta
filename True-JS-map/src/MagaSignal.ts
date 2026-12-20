export const MAGA_CALLSIGN = 'maga';

interface GreekLetter {
  name: string;
  symbol: string;
}

const GREEK: GreekLetter[] = [
  { name: 'alpha', symbol: 'α' },
  { name: 'beta', symbol: 'β' },
  { name: 'gamma', symbol: 'γ' },
  { name: 'delta', symbol: 'δ' },
  { name: 'epsilon', symbol: 'ε' },
  { name: 'zeta', symbol: 'ζ' },
  { name: 'eta', symbol: 'η' },
  { name: 'theta', symbol: 'θ' },
  { name: 'iota', symbol: 'ι' },
  { name: 'kappa', symbol: 'κ' },
  { name: 'lambda', symbol: 'λ' },
  { name: 'mu', symbol: 'μ' },
  { name: 'nu', symbol: 'ν' },
  { name: 'xi', symbol: 'ξ' },
  { name: 'omicron', symbol: 'ο' },
  { name: 'pi', symbol: 'π' },
  { name: 'rho', symbol: 'ρ' },
  { name: 'sigma', symbol: 'σ' },
  { name: 'tau', symbol: 'τ' },
  { name: 'upsilon', symbol: 'υ' },
  { name: 'phi', symbol: 'φ' },
  { name: 'chi', symbol: 'χ' },
  { name: 'psi', symbol: 'ψ' },
  { name: 'omega', symbol: 'ω' },
];

const ROMAN: Array<[number, string]> = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

function toRoman(value: number): string {
  let remaining = Math.max(1, Math.min(3999, Math.floor(value)));
  let output = '';
  for (const [amount, symbol] of ROMAN) {
    while (remaining >= amount) {
      output += symbol;
      remaining -= amount;
    }
  }
  return output;
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface MagaSignal {
  call: string;
  encoded: string;
  tier: 'LOW TIER' | 'HIGH TIER';
  range: number;
  sector: number;
  sectorId: string;
  route: string;
}

/**
 * Encode a signal in MAGA/eMA form: each letter becomes a Greek letter
 * (alpha…omega), each number becomes a Roman numeral. The range (1–12) comes
 * from the signal + node salt and selects LOW/HIGH tier and the destination
 * sector portal.
 */
export function encodeMaga(input: string, salt = ''): MagaSignal {
  const clean = input.trim() || MAGA_CALLSIGN;
  const upper = clean.toUpperCase();
  const tokens: string[] = [];

  let i = 0;
  while (i < upper.length) {
    const ch = upper[i];
    if (ch >= 'A' && ch <= 'Z') {
      const letter = GREEK[(ch.charCodeAt(0) - 65 + 24) % GREEK.length];
      tokens.push(`${letter.symbol} (${letter.name})`);
      i += 1;
    } else if (ch >= '0' && ch <= '9') {
      let j = i;
      while (j < upper.length && upper[j] >= '0' && upper[j] <= '9') j += 1;
      tokens.push(toRoman(Number(upper.slice(i, j))));
      i = j;
    } else {
      tokens.push(ch);
      i += 1;
    }
  }

  const hash = fnv1a(`${MAGA_CALLSIGN}:${salt}:${clean}`);
  const range = 1 + (hash % 12);
  const sector = range;
  const tier = range <= 6 ? 'LOW TIER' : 'HIGH TIER';
  const sectorId = `bh-${sector}`;

  return {
    call: MAGA_CALLSIGN,
    encoded: `${MAGA_CALLSIGN} ${tokens.join(' ')}`.trim(),
    tier,
    range,
    sector,
    sectorId,
    route: `dimensional hole → ${sectorId}`,
  };
}
