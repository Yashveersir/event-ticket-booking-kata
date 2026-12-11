import { useState, type FormEvent } from 'react';
import { Calendar, MapPin, Search, Ticket, X } from 'lucide-react';
import { api } from '../api';
import type { EventFilters, EventItem } from '../types';

interface EventsViewProps {
  token: string;
  events: EventItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSearch: (filters: EventFilters) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const EMPTY_FILTERS: EventFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: ''
};

export function EventsView({
  token,
  events,
  loading,
  onRefresh,
  onSearch,
  onNotify
}: EventsViewProps) {
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [bookingBusy, setBookingBusy] = useState(false);

  const ticketsCount = Math.max(1, Number.parseInt(ticketsInput, 10) || 1);

  async function handleFilterSubmit(e: FormEvent) {
    e.preventDefault();
    await onSearch(filters);
  }

  async function handleClearFilters() {
    setFilters(EMPTY_FILTERS);
    await onRefresh();
  }

  async function handleConfirmBooking(e: FormEvent) {
    e.preventDefault();
    if (!selectedEvent) return;
    setBookingBusy(true);
    try {
      await api.bookTickets(token, selectedEvent.id, ticketsCount);
      onNotify(
        `Booking confirmed for ${selectedEvent.name} (${ticketsCount} ticket${ticketsCount > 1 ? 's' : ''})`
      );
      setSelectedEvent(null);
      setTicketsInput('1');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Booking failed', true);
    } finally {
      setBookingBusy(false);
    }
  }

  const now = Date.now();

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search event name..."
              aria-label="Filter by event name"
              value={filters.name}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-9 pr-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <input
            type="text"
            placeholder="Venue..."
            aria-label="Filter by venue"
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          />

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              placeholder="Min ₹"
              aria-label="Minimum price"
              value={filters.minPrice}
              onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              placeholder="Max ₹"
              aria-label="Maximum price"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              className="w-1/2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <label className="flex items-center gap-1.5">
              <span>From</span>
              <input
                type="datetime-local"
                aria-label="Start date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>To</span>
              <input
                type="datetime-local"
                aria-label="End date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition cursor-pointer"
            >
              Search Events
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading upcoming events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
          No upcoming events match your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((evt) => {
            const isStarted = new Date(evt.dateTime).getTime() <= now;
            const isSoldOut = evt.seatsAvailable <= 0;
            const disabled = isStarted || isSoldOut;

            return (
              <article
                key={evt.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 flex flex-col justify-between hover:border-slate-700 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono uppercase px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/20">
                      {evt.category}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{evt.eventCode}</span>
                  </div>

                  <h3 className="text-lg font-bold text-white leading-snug">{evt.name}</h3>

                  <div className="space-y-1.5 text-sm text-slate-300">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>{evt.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>{new Date(evt.dateTime).toLocaleString()}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold text-white">₹{evt.ticketPrice.toLocaleString()}</p>
                    <p
                      className={`text-xs font-medium ${
                        isSoldOut ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {isSoldOut ? 'Sold out' : `${evt.seatsAvailable} seats left`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedEvent(evt);
                      setTicketsInput('1');
                    }}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold transition flex items-center gap-1.5 ${
                      disabled
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    }`}
                  >
                    <Ticket className="h-4 w-4" />
                    {isStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-xs font-mono text-amber-400">{selectedEvent.eventCode}</p>
                <h3 className="text-xl font-bold text-white">{selectedEvent.name}</h3>
              </div>
              <button
                type="button"
                aria-label="Close booking dialog"
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="space-y-4">
              <div>
                <label htmlFor="ticket-qty" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Number of tickets (max {selectedEvent.seatsAvailable})
                </label>
                <input
                  id="ticket-qty"
                  type="number"
                  min={1}
                  max={selectedEvent.seatsAvailable}
                  step={1}
                  required
                  value={ticketsInput}
                  onChange={(e) => setTicketsInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 flex items-center justify-between">
                <span className="text-sm text-slate-400">Total Amount</span>
                <span className="text-lg font-bold text-amber-400">
                  ₹{(selectedEvent.ticketPrice * ticketsCount).toLocaleString()}
                </span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="w-1/2 rounded-xl border border-slate-700 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingBusy}
                  className="w-1/2 rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-sm font-semibold text-slate-950 cursor-pointer"
                >
                  {bookingBusy ? 'Booking...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
