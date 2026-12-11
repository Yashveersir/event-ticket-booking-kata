import { useCallback, useEffect, useState } from 'react';
import { LogOut, ShieldCheck, Ticket } from 'lucide-react';
import { api } from './api';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { BookingsView } from './components/BookingsView';
import { EventsView } from './components/EventsView';
import type { BookingItem, EventFilters, EventItem, User } from './types';

type Tab = 'events' | 'bookings' | 'admin';

const TOKEN_KEY = 'stagepass_token';
const USER_KEY = 'stagepass_user';

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  });
  const [tab, setTab] = useState<Tab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
  }, []);

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.getEvents(token);
      setEvents(res.events);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load events', true);
    } finally {
      setLoadingEvents(false);
    }
  }, [token, notify]);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load bookings', true);
    } finally {
      setLoadingBookings(false);
    }
  }, [token, notify]);

  useEffect(() => {
    if (token) {
      void loadEvents();
    }
  }, [token, loadEvents]);

  useEffect(() => {
    if (token && tab === 'bookings') {
      void loadBookings();
    }
  }, [token, tab, loadBookings]);

  function handleAuthSuccess(newToken: string, newUser: User) {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setTab('events');
    setNotice(null);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
    setNotice(null);
  }

  async function handleSearch(filters: EventFilters) {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.searchEvents(token, filters);
      setEvents(res.events);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Search failed', true);
    } finally {
      setLoadingEvents(false);
    }
  }

  if (!token || !user) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Ticket className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">StagePass</span>
          </div>

          <nav className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                tab === 'events' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Upcoming Events
            </button>
            <button
              type="button"
              onClick={() => setTab('bookings')}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                tab === 'bookings' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              My Bookings
            </button>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium transition flex items-center gap-1.5 cursor-pointer ${
                  tab === 'admin' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 hidden sm:inline">
              {user.name} <span className="uppercase text-amber-400">({user.role})</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between ${
              notice.isError
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {tab === 'events' && (
          <EventsView
            token={token}
            events={events}
            loading={loadingEvents}
            onRefresh={loadEvents}
            onSearch={handleSearch}
            onNotify={notify}
          />
        )}

        {tab === 'bookings' && (
          <BookingsView
            token={token}
            bookings={bookings}
            loading={loadingBookings}
            onRefresh={async () => {
              await loadBookings();
              await loadEvents();
            }}
            onNotify={notify}
          />
        )}

        {tab === 'admin' && user.role === 'admin' && (
          <AdminView
            token={token}
            events={events}
            onRefresh={loadEvents}
            onNotify={notify}
          />
        )}
      </main>
    </div>
  );
}
