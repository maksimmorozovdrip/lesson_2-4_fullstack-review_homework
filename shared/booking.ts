// Общий контракт заявки: его используют браузер и сервер.
import { isSlot, MAX_SEATS_PER_BOOKING } from './slots.ts';
import type { Slot } from './slots.ts';

export type BookingStatus = 'new' | 'confirmed' | 'cancelled';

export interface Booking extends BookingInput {
  id: string;
  status: BookingStatus;
  source: 'web';
}

// Поля, которые пользователь отправляет в POST.
export interface BookingInput {
  name: string;
  seats: number;
  slot: Slot;
}

export function isBookingInput(value: unknown): value is BookingInput {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && 'name' in value && typeof value.name === 'string' && value.name.trim().length > 0
    && 'seats' in value && typeof value.seats === 'number' && Number.isInteger(value.seats)
    && value.seats >= 1 && value.seats <= MAX_SEATS_PER_BOOKING
    && 'slot' in value && isSlot(value.slot);
}

// Проверка данных во время работы программы. Тип Booking сам данные не проверяет.
// isBooking используют чтение файла на сервере и разбор ответа API в браузере.
export function isBooking(value: unknown): value is Booking {
  return isBookingInput(value)
    && 'id' in value && typeof value.id === 'string' && value.id.length > 0
    && 'status' in value
    && (value.status === 'new' || value.status === 'confirmed' || value.status === 'cancelled')
    && 'source' in value && value.source === 'web';
}

export function parseBookings(value: unknown): Booking[] {
  if (!Array.isArray(value)) throw new Error('Ожидался список заявок.');
  if (!value.every(isBooking)) throw new Error('В данных есть неверная заявка.');
  return value;
}
