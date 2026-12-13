import './style.css';
import logoUrl from './workshop.svg';
import type { Booking } from '../shared/booking.ts';
import { isBookingInput } from '../shared/booking.ts';
import { getFreeSeats } from '../shared/availability.ts';
import { MAX_SEATS_PER_BOOKING, SLOT_CAPACITY } from '../shared/slots.ts';
import { ApiError, cancelBooking, createBooking, getBookings } from './api.ts';
import { BookingCard } from './components/booking-card.ts';

function find<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Проверьте index.html: не найден ${selector}`);
  return element;
}

const logo = find<HTMLImageElement>('#logo');
const form = find<HTMLFormElement>('#form');
const submit = find<HTMLButtonElement>('#submit');
const refresh = find<HTMLButtonElement>('#refresh');
const message = find<HTMLParagraphElement>('#message');
const list = find<HTMLDivElement>('#list');
const freeMorning = find<HTMLSpanElement>('#free-morning');
const freeEvening = find<HTMLSpanElement>('#free-evening');
logo.src = logoUrl;
find<HTMLSpanElement>('#capacity-morning').textContent = String(SLOT_CAPACITY.morning);
find<HTMLSpanElement>('#capacity-evening').textContent = String(SLOT_CAPACITY.evening);

// Последние полученные данные сервера. При отказе они остаются на странице.
let bookings: Booking[] = [];
let busy = false;

function reason(error: unknown): string {
  return error instanceof Error ? error.message : 'Неизвестная ошибка.';
}

function show(text: string, isError = false): void {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function render(): void {
  list.replaceChildren();
  for (const booking of bookings) {
    const card = new BookingCard();
    card.booking = booking;
    list.append(card);
  }
  freeMorning.textContent = String(getFreeSeats(bookings, 'morning'));
  freeEvening.textContent = String(getFreeSeats(bookings, 'evening'));
}

function setBusy(value: boolean): void {
  busy = value;
  refresh.disabled = value;
  submit.disabled = value;
}

async function loadBookings(): Promise<void> {
  if (busy) return;
  setBusy(true);
  show('Загружаем заявки…');
  try {
    bookings = await getBookings();
    render();
    show(`Заявок: ${bookings.length}.`);
  } catch (error) {
    show(`Не удалось обновить список. ${reason(error)} Показаны последние полученные данные.`, true);
  } finally {
    setBusy(false);
  }
}

async function submitBooking(): Promise<void> {
  const data = new FormData(form);
  const input = {
    name: data.get('name'),
    seats: Number(data.get('seats')),
    slot: data.get('slot'),
  };
  if (!isBookingInput(input)) {
    show(`Укажите имя, целое число участников от 1 до ${MAX_SEATS_PER_BOOKING} и сеанс.`, true);
    return;
  }
  const free = getFreeSeats(bookings, input.slot);
  if (input.seats > free) {
    show(`На выбранный сеанс не хватает мест. Свободно: ${free}.`, true);
    return;
  }

  setBusy(true);
  show('Сохраняем заявку…');
  try {
    const created = await createBooking(input);
    bookings.push(created);
    render();
    form.reset();
    show('Заявка создана.');
  } catch (error) {
    let message = reason(error);
    if (error instanceof ApiError && error.status === 409 && error.code === 'NOT_ENOUGH_SEATS') {
      try {
        bookings = await getBookings();
        render();
      } catch (refreshError) {
        message += ` Не удалось обновить список. ${reason(refreshError)}`;
      }
    }
    show(message, true);
  } finally {
    setBusy(false);
  }
}

async function cancel(id: string): Promise<void> {
  if (busy) return;
  setBusy(true);
  show('Отменяем заявку…');
  try {
    const cancelled = await cancelBooking(id);
    bookings = bookings.map((booking) => booking.id === id ? cancelled : booking);
    render();
    show('Заявка отменена.');
  } catch (error) {
    show(`Не удалось отменить заявку. ${reason(error)}`, true);
  } finally {
    setBusy(false);
  }
}

list.addEventListener('booking-cancel', (event) => {
  if (event instanceof CustomEvent && typeof event.detail?.id === 'string') {
    void cancel(event.detail.id);
  }
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!busy) void submitBooking();
});
list.addEventListener('booking-refresh', () => { void loadBookings(); });
refresh.addEventListener('click', () => { void loadBookings(); });
void loadBookings();
