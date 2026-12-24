const STORAGE_KEY = 'kural_daily_rotation_v1';
const TOTAL_KURALS = 1330;

export interface DailyRotationState {
  dateKey: string;
  kuralId: number;
  bag: number[];
  cycle: number;
}

export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidKuralId(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= TOTAL_KURALS;
}

function createShuffledDeck(avoidLast?: number): number[] {
  const deck = Array.from({ length: TOTAL_KURALS }, (_, i) => i + 1);
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  if (avoidLast !== undefined && deck[deck.length - 1] === avoidLast && deck.length > 1) {
    const tmp = deck[deck.length - 1];
    deck[deck.length - 1] = deck[0];
    deck[0] = tmp;
  }
  return deck;
}

function readStoredState(): DailyRotationState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyRotationState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const bag = Array.isArray(parsed.bag) ? parsed.bag.filter(isValidKuralId) : [];
    const cycle =
      typeof parsed.cycle === 'number' && Number.isInteger(parsed.cycle) && parsed.cycle >= 1
        ? parsed.cycle
        : 1;
    if (typeof parsed.dateKey === 'string' && isValidKuralId(parsed.kuralId)) {
      return {
        dateKey: parsed.dateKey,
        kuralId: parsed.kuralId,
        bag,
        cycle,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function getDailyKuralId(now: Date = new Date()): number {
  const todayKey = getLocalDateKey(now);
  const stored = readStoredState();

  if (stored && stored.dateKey === todayKey) {
    return stored.kuralId;
  }

  let bag = stored ? [...stored.bag] : [];
  let cycle = stored ? stored.cycle : 1;

  if (bag.length === 0) {
    bag = createShuffledDeck(stored?.kuralId);
    if (stored) {
      cycle += 1;
    }
  }

  const kuralId = bag.pop() ?? 1;
  const nextState: DailyRotationState = {
    dateKey: todayKey,
    kuralId,
    bag,
    cycle,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // ignore storage errors
  }

  return kuralId;
}
