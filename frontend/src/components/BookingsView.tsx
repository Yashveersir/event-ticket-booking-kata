import { useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { api } from '../api';
import type { BookingItem } from '../types';

interface BookingsViewProps {
  token: string;
  bookings: BookingItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function BookingsView({
  token,
  bookings,
  loading,
  onRefresh,
  onNotify
}: BookingsViewProps) {
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  async function handleCancel(bookingId: number) {
    setCancellingId(bookingId);
    try {
      await api.cancelBooking(token, bookingId);
      onNotify('Booking cancelled and seats restored.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to cancel booking', true);
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D5CFC2] pb-6 flex items-end justify-between">
        <div className="space-y-1">
          <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#D6381D]">
            Ticket Wallet
          </p>
          <h1 className="font-display text-4xl sm:text-5xl tracking-tight text-[#121210]">
            My Bookings
          </h1>
        </div>
        <span className="font-mono-tabular text-xs text-[#57534A]">
          {bookings.length} record{bookings.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="py-16 text-center font-mono-tabular text-xs uppercase tracking-widest text-[#57534A]">
          Loading your tickets...
        </div>
      ) : bookings.length === 0 ? (
        <div className="border border-[#D5CFC2] bg-[#FFFDF9] p-12 text-center space-y-2">
          <p className="font-display text-2xl text-[#121210]">No reservations yet</p>
          <p className="text-sm text-[#57534A]">
            Select an upcoming event to reserve your seats.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const now = Date.now();
            const canCancel =
              b.status === 'confirmed' && new Date(b.eventDateTime).getTime() > now;
            const refCode = `BK-${String(b.id).padStart(4, '0')}`;

            return (
              <article
                key={b.id}
                className="border border-[#D5CFC2] bg-[#FFFDF9] grid grid-cols-1 md:grid-cols-12"
              >
                <div className="md:col-span-8 p-5 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular text-xs text-[#57534A]">
                        #{refCode}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#57534A]">
                        · {b.eventCode}
                      </span>
                    </div>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold uppercase tracking-widest px-2.5 py-0.5 border ${
                        b.status === 'confirmed'
                          ? 'border-[#157A4A] text-[#157A4A] bg-[#F1F9F4]'
                          : 'border-[#9E2A2B] text-[#9E2A2B] bg-[#FDF2F2]'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl text-[#121210]">{b.eventName}</h2>

                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#57534A]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#D6381D]" aria-hidden="true" />
                      {b.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                      <Calendar className="h-3.5 w-3.5 text-[#D6381D]" aria-hidden="true" />
                      {new Date(b.eventDateTime).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="md:col-span-4 ticket-stub-divider border-t md:border-t-0 border-dashed border-[#D5CFC2] p-5 sm:p-6 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-4 bg-[#FAF7F1]">
                  <div className="flex md:items-baseline md:justify-between gap-4">
                    <div>
                      <span className="block font-mono-tabular text-[10px] uppercase tracking-widest text-[#57534A]">
                        Quantity
                      </span>
                      <span className="font-mono-tabular text-sm font-medium text-[#121210]">
                        {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="md:text-right">
                      <span className="block font-mono-tabular text-[10px] uppercase tracking-widest text-[#57534A]">
                        Total Paid
                      </span>
                      <span className="font-mono-tabular text-xl font-semibold text-[#121210]">
                        ₹{b.totalPrice.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === b.id}
                      onClick={() => handleCancel(b.id)}
                      className="min-h-[40px] border border-[#9E2A2B] bg-transparent hover:bg-[#9E2A2B] hover:text-[#FFFDF9] disabled:opacity-50 text-[#9E2A2B] px-4 py-2 text-xs font-mono-tabular uppercase tracking-wider font-semibold transition cursor-pointer"
                    >
                      {cancellingId === b.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
