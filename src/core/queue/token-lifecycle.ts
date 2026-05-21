export const TOKEN_STATES = [
  'REGISTERED',
  'WAITING',
  'CALLED',
  'ACTIVE',
  'COMPLETED',
  'REFERRED',
  'PHARMACY_QUEUE',
  'MEDICINE_READY',
  'COLLECTED',
  'NO_SHOW',
  'ON_HOLD',
] as const;

export type TokenState = (typeof TOKEN_STATES)[number];

const transitions: Record<TokenState, TokenState[]> = {
  REGISTERED: ['WAITING'],
  WAITING: ['CALLED', 'NO_SHOW'],
  CALLED: ['ACTIVE', 'WAITING', 'NO_SHOW'],
  ACTIVE: ['COMPLETED', 'REFERRED', 'PHARMACY_QUEUE', 'ON_HOLD'],
  COMPLETED: [],
  REFERRED: ['WAITING', 'PHARMACY_QUEUE'],
  PHARMACY_QUEUE: ['MEDICINE_READY'],
  MEDICINE_READY: ['COLLECTED'],
  COLLECTED: [],
  NO_SHOW: ['WAITING'],
  ON_HOLD: ['ACTIVE', 'WAITING'],
};

export function isValidTransition(from: TokenState, to: TokenState): boolean {
  return transitions[from]?.includes(to) ?? false;
}
