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
] as const;

export type TokenState = (typeof TOKEN_STATES)[number];

const transitions: Record<TokenState, TokenState[]> = {
  REGISTERED: ['WAITING'],
  WAITING: ['CALLED'],
  CALLED: ['ACTIVE', 'WAITING'],
  ACTIVE: ['COMPLETED', 'REFERRED', 'PHARMACY_QUEUE'],
  COMPLETED: [],
  REFERRED: ['WAITING', 'PHARMACY_QUEUE'],
  PHARMACY_QUEUE: ['MEDICINE_READY'],
  MEDICINE_READY: ['COLLECTED'],
  COLLECTED: [],
};

export function isValidTransition(from: TokenState, to: TokenState): boolean {
  return transitions[from]?.includes(to) ?? false;
}
