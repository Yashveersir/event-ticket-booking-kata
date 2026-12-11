import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { EventItem, EventPayload } from '../types';

interface AdminViewProps {
  token: string;
  events: EventItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const INITIAL_FORM: EventPayload = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: 500,
  seatsAvailable: 50
};

function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function AdminView({ token, events, onRefresh, onNotify }: AdminViewProps) {
  const [form, setForm] = useState<EventPayload>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const payload: EventPayload = {
        ...form,
        dateTime: new Date(form.dateTime).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        seatsAvailable: Number(form.seatsAvailable)
      };

      if (editingId !== null) {
        await api.updateEvent(token, editingId, payload);
        onNotify('Event updated successfully.');
      } else {
        await api.createEvent(token, payload);
        onNotify('Event created successfully.');
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save event', true);
    }
  }

  function startEdit(evt: EventItem) {
    setEditingId(evt.id);
    setForm({
      eventCode: evt.eventCode,
      name: evt.name,
      venue: evt.venue,
      category: evt.category,
      dateTime: toLocalInputValue(evt.dateTime),
      ticketPrice: evt.ticketPrice,
      seatsAvailable: evt.seatsAvailable
    });
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteEvent(token, id);
      onNotify('Event deleted.');
      if (editingId === id) {
        setEditingId(null);
        setForm(INITIAL_FORM);
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    }
  }

  async function handleAddSeats(id: number) {
    const seats = Number(seatInputs[id] || 20);
    try {
      await api.addSeats(token, id, seats);
      onNotify(`Added ${seats} seats.`);
      setSeatInputs((prev) => ({ ...prev, [id]: '' }));
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add seats', true);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 space-y-3.5 h-fit"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            {editingId !== null ? 'Edit Event' : 'Add New Event'}
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(INITIAL_FORM);
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div>
          <label htmlFor="admin-code" className="block text-xs font-medium text-slate-300 mb-1">
            Event Code
          </label>
          <input
            id="admin-code"
            type="text"
            required
            value={form.eventCode}
            onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
            placeholder="EVT-2026-01"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label htmlFor="admin-name" className="block text-xs font-medium text-slate-300 mb-1">
            Event Name
          </label>
          <input
            id="admin-name"
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Summer Jazz Festival"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label htmlFor="admin-venue" className="block text-xs font-medium text-slate-300 mb-1">
            Venue
          </label>
          <input
            id="admin-venue"
            type="text"
            required
            value={form.venue}
            onChange={(e) => setForm({ ...form, venue: e.target.value })}
            placeholder="City Auditorium"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="admin-category" className="block text-xs font-medium text-slate-300 mb-1">
              Category
            </label>
            <select
              id="admin-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-datetime" className="block text-xs font-medium text-slate-300 mb-1">
              Date & Time
            </label>
            <input
              id="admin-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="admin-price" className="block text-xs font-medium text-slate-300 mb-1">
              Ticket Price (₹)
            </label>
            <input
              id="admin-price"
              type="number"
              min={0}
              step="any"
              required
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="admin-seats" className="block text-xs font-medium text-slate-300 mb-1">
              Seats Available
            </label>
            <input
              id="admin-seats"
              type="number"
              min={0}
              step={1}
              required
              value={form.seatsAvailable}
              onChange={(e) => setForm({ ...form, seatsAvailable: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-sm font-semibold text-slate-950 transition cursor-pointer"
        >
          {editingId !== null ? 'Update Event' : 'Create Event'}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        <h2 className="text-lg font-bold text-white">Manage Upcoming Events ({events.length})</h2>
        {events.map((evt) => (
          <div
            key={evt.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-mono text-amber-400">
                {evt.eventCode} · {evt.category}
              </p>
              <h3 className="font-bold text-white">{evt.name}</h3>
              <p className="text-xs text-slate-400">
                {evt.venue} · ₹{evt.ticketPrice} · {evt.seatsAvailable} seats
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  placeholder="20"
                  aria-label={`Add seats for ${evt.name}`}
                  value={seatInputs[evt.id] ?? ''}
                  onChange={(e) => setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => handleAddSeats(evt.id)}
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Seats
                </button>
              </div>

              <button
                type="button"
                aria-label={`Edit ${evt.name}`}
                onClick={() => startEdit(evt)}
                className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                aria-label={`Delete ${evt.name}`}
                onClick={() => handleDelete(evt.id)}
                className="rounded-lg border border-rose-500/40 p-2 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
