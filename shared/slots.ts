// Правила организатора. Значения не меняйте: на них построены проверки задания.
export const SLOT_CAPACITY = { morning: 5, evening: 4 } as const;
export const SLOT_LABELS = { morning: 'Утро', evening: 'Вечер' } as const;
export const MAX_SEATS_PER_BOOKING = 4;

export type Slot = keyof typeof SLOT_CAPACITY;

export function isSlot(value: unknown): value is Slot {
  return value === 'morning' || value === 'evening';
}
