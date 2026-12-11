import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, MapPin, Minus, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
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
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [bookingBusy, setBookingBusy] = useState(false);

  const parsedTickets = Number(ticketsInput);
  const ticketsCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 1;

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedEvent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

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
    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      onNotify('Enter a whole number of tickets (at least 1).', true);
      return;
    }
    setBookingBusy(true);
    try {
      await api.bookTickets(token, selectedEvent.id, parsedTickets);
      onNotify(
        `Booking confirmed for ${selectedEvent.name} (${parsedTickets} ticket${parsedTickets > 1 ? 's' : ''})`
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
  const openSeatsTotal = events.reduce((sum, evt) => sum + evt.seatsAvailable, 0);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#D5CFC2] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#D6381D]">
            Upcoming Programme
          </p>
          <h1 className="font-display text-4xl sm:text-5xl tracking-tight text-[#121210]">
            Live Events &amp; Tickets
          </h1>
        </div>
        <div className="flex items-center gap-6 font-mono-tabular text-xs text-[#57534A]">
          <div>
            <span className="block text-[10px] uppercase tracking-wider">Listings</span>
            <span className="text-lg font-semibold text-[#121210]">{events.length}</span>
          </div>
          <div className="h-8 w-px bg-[#D5CFC2]" />
          <div>
            <span className="block text-[10px] uppercase tracking-wider">Open Seats</span>
            <span className="text-lg font-semibold text-[#121210]">{openSeatsTotal}</span>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleFilterSubmit}
        className="border border-[#D5CFC2] bg-[#FFFDF9] p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 relative">
            <Search className="h-4 w-4 text-[#57534A] absolute left-3 top-3.5" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search event title..."
              aria-label="Filter by event name"
              value={filters.name}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
              className="w-full min-h-[42px] border border-[#D5CFC2] bg-[#F5F2EB]/60 pl-9 pr-3 py-2 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <input
              type="text"
              placeholder="Venue or city..."
              aria-label="Filter by venue"
              value={filters.venue}
              onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
              className="w-full min-h-[42px] border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="w-full min-h-[42px] border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210] focus:border-[#121210] focus:outline-none"
            >
              <option value="">All Categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 min-h-[42px] bg-[#121210] hover:bg-[#2B2A26] text-[#FFFDF9] px-4 py-2 text-xs font-mono-tabular uppercase tracking-wider transition cursor-pointer"
            >
              Search Events
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#57534A] hover:text-[#121210] cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showAdvanced ? 'Hide Date & Price Range' : 'Date & Price Range'}</span>
          </button>

          <button
            type="button"
            onClick={handleClearFilters}
            className="text-xs font-mono-tabular uppercase tracking-wider text-[#57534A] hover:text-[#D6381D] underline cursor-pointer"
          >
            Reset
          </button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#E6E1D6]">
            <label className="block text-xs font-mono-tabular text-[#57534A]">
              <span className="block mb-1 uppercase tracking-wider">From</span>
              <input
                type="datetime-local"
                aria-label="Start date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-2.5 py-2 text-xs text-[#121210]"
              />
            </label>
            <label className="block text-xs font-mono-tabular text-[#57534A]">
              <span className="block mb-1 uppercase tracking-wider">To</span>
              <input
                type="datetime-local"
                aria-label="End date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-2.5 py-2 text-xs text-[#121210]"
              />
            </label>
            <label className="block text-xs font-mono-tabular text-[#57534A]">
              <span className="block mb-1 uppercase tracking-wider">Min Price (₹)</span>
              <input
                type="number"
                min={0}
                placeholder="0"
                aria-label="Minimum price"
                value={filters.minPrice}
                onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-2.5 py-2 text-xs text-[#121210]"
              />
            </label>
            <label className="block text-xs font-mono-tabular text-[#57534A]">
              <span className="block mb-1 uppercase tracking-wider">Max Price (₹)</span>
              <input
                type="number"
                min={0}
                placeholder="5000"
                aria-label="Maximum price"
                value={filters.maxPrice}
                onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-2.5 py-2 text-xs text-[#121210]"
              />
            </label>
          </div>
        )}
      </form>

      {loading ? (
        <div className="py-16 text-center font-mono-tabular text-xs uppercase tracking-widest text-[#57534A]">
          Loading box office programme...
        </div>
      ) : events.length === 0 ? (
        <div className="border border-[#D5CFC2] bg-[#FFFDF9] p-12 text-center space-y-2">
          <p className="font-display text-2xl text-[#121210]">No matching events found</p>
          <p className="text-sm text-[#57534A]">
            Try clearing your filters to view all upcoming dates.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((evt, index) => {
            const isStarted = new Date(evt.dateTime).getTime() <= now;
            const isSoldOut = evt.seatsAvailable <= 0;
            const disabled = isStarted || isSoldOut;
            const idxLabel = String(index + 1).padStart(2, '0');

            return (
              <article
                key={evt.id}
                className="border border-[#D5CFC2] bg-[#FFFDF9] grid grid-cols-1 md:grid-cols-12 hover:border-[#121210] transition-colors"
              >
                <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-xs text-[#57534A]">{idxLabel}</span>
                      <span className="font-mono-tabular text-[11px] uppercase tracking-widest px-2 py-0.5 border border-[#D5CFC2] bg-[#F5F2EB] text-[#121210]">
                        {evt.category}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#57534A]">
                      {evt.eventCode}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl leading-tight text-[#121210]">{evt.name}</h2>

                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#57534A]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#D6381D] shrink-0" aria-hidden="true" />
                      <span>{evt.venue}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs">
                      <Calendar className="h-4 w-4 text-[#D6381D] shrink-0" aria-hidden="true" />
                      <span>{new Date(evt.dateTime).toLocaleString()}</span>
                    </span>
                  </div>
                </div>

                <div className="md:col-span-4 ticket-stub-divider border-t md:border-t-0 border-dashed border-[#D5CFC2] p-5 sm:p-6 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-4 bg-[#FAF7F1]">
                  <div className="flex md:items-baseline md:justify-between gap-4">
                    <div>
                      <span className="block font-mono-tabular text-[10px] uppercase tracking-widest text-[#57534A]">
                        Admission
                      </span>
                      <span className="font-mono-tabular text-2xl font-semibold text-[#121210]">
                        ₹{evt.ticketPrice.toLocaleString()}
                      </span>
                    </div>
                    <div className="md:text-right">
                      <span className="block font-mono-tabular text-[10px] uppercase tracking-widest text-[#57534A]">
                        Inventory
                      </span>
                      <span
                        className={`font-mono-tabular text-xs font-semibold ${
                          isSoldOut ? 'text-[#9E2A2B]' : 'text-[#157A4A]'
                        }`}
                      >
                        {isSoldOut ? 'Sold out' : `${evt.seatsAvailable} seats left`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedEvent(evt);
                      setTicketsInput('1');
                    }}
                    className={`min-h-[44px] px-5 py-2.5 text-xs font-mono-tabular uppercase tracking-wider font-semibold transition focus-visible:outline-2 focus-visible:outline-[#121210] ${
                      disabled
                        ? 'border border-[#D5CFC2] bg-[#ECE7DC] text-[#7D786E] cursor-not-allowed'
                        : 'bg-[#D6381D] hover:bg-[#B82C15] text-[#FFFDF9] cursor-pointer'
                    }`}
                  >
                    {isStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-title"
          className="fixed inset-0 z-50 bg-[#121210]/55 backdrop-blur-[2px] flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEvent(null);
          }}
        >
          <div className="animate-drawer w-full max-w-md bg-[#FFFDF9] border-l border-[#121210] h-full p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#D5CFC2] pb-4">
                <div>
                  <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#D6381D]">
                    Ticket Checkout · {selectedEvent.eventCode}
                  </p>
                  <h2 id="checkout-title" className="font-display text-3xl text-[#121210] mt-1">
                    {selectedEvent.name}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close booking dialog"
                  onClick={() => setSelectedEvent(null)}
                  className="p-2 border border-[#D5CFC2] hover:border-[#121210] text-[#121210] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="border border-dashed border-[#121210] bg-[#F5F2EB] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#57534A]">Venue</span>
                  <span className="font-medium text-[#121210] text-right">{selectedEvent.venue}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534A]">Date</span>
                  <span className="font-mono-tabular text-[#121210]">
                    {new Date(selectedEvent.dateTime).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534A]">Unit Price</span>
                  <span className="font-mono-tabular text-[#121210]">
                    ₹{selectedEvent.ticketPrice.toLocaleString()}
                  </span>
                </div>
              </div>

              <form id="checkout-form" onSubmit={handleConfirmBooking} className="space-y-5">
                <div>
                  <label
                    htmlFor="ticket-qty"
                    className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-2"
                  >
                    Number of tickets (max {selectedEvent.seatsAvailable})
                  </label>
                  <div className="flex items-center border border-[#121210] bg-[#FFFDF9]">
                    <button
                      type="button"
                      aria-label="Decrease tickets"
                      onClick={() => setTicketsInput(String(Math.max(1, ticketsCount - 1)))}
                      className="h-11 w-11 flex items-center justify-center border-r border-[#D5CFC2] hover:bg-[#F5F2EB] cursor-pointer"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      id="ticket-qty"
                      type="number"
                      min={1}
                      max={selectedEvent.seatsAvailable}
                      step={1}
                      required
                      value={ticketsInput}
                      onChange={(e) => setTicketsInput(e.target.value)}
                      className="flex-1 h-11 text-center font-mono-tabular text-base font-semibold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase tickets"
                      onClick={() =>
                        setTicketsInput(
                          String(Math.min(selectedEvent.seatsAvailable, ticketsCount + 1))
                        )
                      }
                      className="h-11 w-11 flex items-center justify-center border-l border-[#D5CFC2] hover:bg-[#F5F2EB] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="border-t border-b border-[#D5CFC2] py-4 flex items-baseline justify-between">
                  <span className="font-mono-tabular text-xs uppercase tracking-wider text-[#57534A]">
                    Total Amount
                  </span>
                  <span className="font-mono-tabular text-3xl font-semibold text-[#D6381D]">
                    ₹{(selectedEvent.ticketPrice * ticketsCount).toLocaleString()}
                  </span>
                </div>
              </form>
            </div>

            <div className="pt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="w-1/3 min-h-[44px] border border-[#D5CFC2] hover:border-[#121210] text-xs font-mono-tabular uppercase tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="checkout-form"
                disabled={bookingBusy}
                className="w-2/3 min-h-[44px] bg-[#D6381D] hover:bg-[#B82C15] disabled:opacity-60 text-[#FFFDF9] text-xs font-mono-tabular uppercase tracking-wider font-semibold cursor-pointer"
              >
                {bookingBusy ? 'Reserving...' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
