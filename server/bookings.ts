import { randomUUID } from 'node:crypto';
import { getFreeSeats } from '../shared/availability.ts';
import { isBookingInput } from '../shared/booking.ts';
import type { Booking } from '../shared/booking.ts';
import { isSlot } from '../shared/slots.ts';
import { store } from './store.ts';
import { HttpError } from './http.ts';

export async function listBookings(url: URL): Promise<Booking[]> {
  const slots = url.searchParams.getAll('slot');
  if (slots.length === 0) return store.list();

  const [slot] = slots;
  if (slots.length !== 1 || !isSlot(slot)) {
    throw new HttpError(400, 'INVALID_FILTER', 'Укажите один сеанс: morning или evening.');
  }
  return (await store.list()).filter((booking) => booking.slot === slot);
}

export async function createBooking(body: unknown): Promise<Booking> {
  if (!isBookingInput(body)) {
    throw new HttpError(400, 'INVALID_INPUT', 'Укажите имя, допустимое число участников и сеанс.');
  }

  const { name, seats, slot } = body;
  return store.edit((draft) => {
    const free = getFreeSeats(draft, slot);
    if (seats > free) {
      throw new HttpError(409, 'NOT_ENOUGH_SEATS', `На выбранный сеанс не хватает мест. Свободно: ${free}.`);
    }
    const booking: Booking = { id: randomUUID(), name: name.trim(), seats, status: 'new', source: 'web', slot };
    draft.push(booking);
    return booking;
  });
}

export async function cancelBooking(id: string, body: unknown): Promise<Booking> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
    || !('status' in body) || body.status !== 'cancelled') {
    throw new HttpError(400, 'INVALID_CANCEL', 'Для отмены укажите статус cancelled.');
  }

  return store.edit((draft) => {
    const booking = draft.find((row) => row.id === id);
    if (!booking) throw new HttpError(404, 'NOT_FOUND', 'Заявка не найдена.');
    booking.status = 'cancelled';
    return booking;
  });
}
