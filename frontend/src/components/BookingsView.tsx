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
  async function handleCancel(bookingId: number) {
    try {
      await api.cancelBooking(token, bookingId);
      onNotify('Booking cancelled and seats restored.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to cancel booking', true);
    }
  }

  if (loading) {
    return <div className="text-center py-12 text-slate-400">Loading your bookings...</div>;
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
        You have not booked any tickets yet.
      </div>
    );
  }

  const now = Date.now();

  return (
    <div className="space-y-4">
      {bookings.map((b) => {
        const canCancel =
          b.status === 'confirmed' && new Date(b.eventDateTime).getTime() > now;

        return (
          <div
            key={b.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-mono text-slate-400">{b.eventCode}</span>
                <span
                  className={`text-xs font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                    b.status === 'confirmed'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/20'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-400/20'
                  }`}
                >
                  {b.status}
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">{b.eventName}</h3>
              <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-amber-400" />
                  {b.venue}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-amber-400" />
                  {new Date(b.eventDateTime).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 sm:text-right">
              <div>
                <p className="text-sm text-slate-300">
                  {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                </p>
                <p className="text-lg font-bold text-amber-400">₹{b.totalPrice.toLocaleString()}</p>
              </div>

              {canCancel && (
                <button
                  type="button"
                  onClick={() => handleCancel(b.id)}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 transition cursor-pointer"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
