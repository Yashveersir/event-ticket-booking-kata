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

interface AdminFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const INITIAL_FORM: AdminFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '500',
  seatsAvailable: '50'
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
  const [form, setForm] = useState<AdminFormState>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.dateTime || Number.isNaN(Date.parse(form.dateTime))) {
      onNotify('Please select a valid date and time.', true);
      return;
    }
    setSaving(true);
    try {
      const payload: EventPayload = {
        eventCode: form.eventCode,
        name: form.name,
        venue: form.venue,
        category: form.category,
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
    } finally {
      setSaving(false);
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
      ticketPrice: String(evt.ticketPrice),
      seatsAvailable: String(evt.seatsAvailable)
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
    <div className="space-y-6">
      <div className="border-b border-[#D5CFC2] pb-6">
        <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#D6381D]">
          Box Office Console
        </p>
        <h1 className="font-display text-4xl sm:text-5xl tracking-tight text-[#121210]">
          Event &amp; Seat Inventory
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 border border-[#D5CFC2] bg-[#FFFDF9] p-6 space-y-4 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-3">
            <h2 className="font-display text-2xl text-[#121210]">
              {editingId !== null ? 'Edit Event' : 'Add New Event'}
            </h2>
            {editingId !== null && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORM);
                }}
                className="font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] hover:text-[#121210] underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label htmlFor="admin-code" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
              Event Code
            </label>
            <input
              id="admin-code"
              type="text"
              required
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              placeholder="EVT-2026-01"
              className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210]"
            />
          </div>

          <div>
            <label htmlFor="admin-name" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
              Event Name
            </label>
            <input
              id="admin-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Summer Jazz Festival"
              className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210]"
            />
          </div>

          <div>
            <label htmlFor="admin-venue" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
              Venue
            </label>
            <input
              id="admin-venue"
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="City Auditorium"
              className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-category" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
                Category
              </label>
              <select
                id="admin-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210]"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>

            <div>
              <label htmlFor="admin-datetime" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
                Date &amp; Time
              </label>
              <input
                id="admin-datetime"
                type="datetime-local"
                required
                value={form.dateTime}
                onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-price" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
                Ticket Price (₹)
              </label>
              <input
                id="admin-price"
                type="number"
                min={0}
                step="any"
                required
                value={form.ticketPrice}
                onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210] font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="admin-seats" className="block font-mono-tabular text-xs uppercase tracking-wider text-[#57534A] mb-1">
                Seats Available
              </label>
              <input
                id="admin-seats"
                type="number"
                min={0}
                step={1}
                required
                value={form.seatsAvailable}
                onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
                className="w-full border border-[#D5CFC2] bg-[#F5F2EB]/60 px-3 py-2 text-sm text-[#121210] font-mono-tabular"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] bg-[#D6381D] hover:bg-[#B82C15] disabled:opacity-60 text-[#FFFDF9] py-2.5 text-xs font-mono-tabular uppercase tracking-wider font-semibold transition cursor-pointer"
          >
            {saving ? 'Saving...' : editingId !== null ? 'Update Event' : 'Create Event'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#121210]">
              Manage Upcoming Events ({events.length})
            </h2>
          </div>

          {events.map((evt) => (
            <div
              key={evt.id}
              className="border border-[#D5CFC2] bg-[#FFFDF9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#D6381D]">
                  {evt.eventCode} · {evt.category}
                </p>
                <h3 className="font-display text-2xl text-[#121210]">{evt.name}</h3>
                <p className="text-xs text-[#57534A] font-mono-tabular">
                  {evt.venue} · ₹{evt.ticketPrice} · {evt.seatsAvailable} seats
                </p>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <div className="flex items-center border border-[#D5CFC2] bg-[#F5F2EB]/60">
                  <input
                    type="number"
                    min={1}
                    placeholder="20"
                    aria-label={`Add seats for ${evt.name}`}
                    value={seatInputs[evt.id] ?? ''}
                    onChange={(e) =>
                      setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))
                    }
                    className="w-16 px-2 py-2 text-xs font-mono-tabular bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSeats(evt.id)}
                    className="border-l border-[#D5CFC2] bg-[#F1F9F4] hover:bg-[#157A4A] hover:text-[#FFFDF9] text-[#157A4A] px-2.5 py-2 text-xs font-mono-tabular inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Seats</span>
                  </button>
                </div>

                <button
                  type="button"
                  aria-label={`Edit ${evt.name}`}
                  onClick={() => startEdit(evt)}
                  className="p-2 border border-[#D5CFC2] hover:border-[#121210] text-[#121210] cursor-pointer"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label={`Delete ${evt.name}`}
                  onClick={() => handleDelete(evt.id)}
                  className="p-2 border border-[#9E2A2B]/40 hover:bg-[#9E2A2B] hover:text-[#FFFDF9] text-[#9E2A2B] transition cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
