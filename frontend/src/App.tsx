import { useCallback, useEffect, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { ApiError, api } from './api';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { BookingsView } from './components/BookingsView';
import { EventsView } from './components/EventsView';
import type { BookingItem, EventFilters, EventItem, User } from './types';

type Tab = 'events' | 'bookings' | 'admin';

const TOKEN_KEY = 'stagepass_token';
const USER_KEY = 'stagepass_user';

function readStoredSession(): { token: string | null; user: User | null } {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    if (!token || !rawUser) {
      return { token: null, user: null };
    }
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return { token: null, user: null };
  }
}

export default function App() {
  const [initialSession] = useState(readStoredSession);
  const [token, setToken] = useState<string | null>(initialSession.token);
  const [user, setUser] = useState<User | null>(initialSession.user);
  const [tab, setTab] = useState<Tab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
    setNotice(null);
  }, []);

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
        return;
      }
      notify(err instanceof Error ? err.message : fallback, true);
    },
    [handleLogout, notify]
  );

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.getEvents(token);
      setEvents(res.events);
    } catch (err) {
      handleApiError(err, 'Failed to load events');
    } finally {
      setLoadingEvents(false);
    }
  }, [token, handleApiError]);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      handleApiError(err, 'Failed to load bookings');
    } finally {
      setLoadingBookings(false);
    }
  }, [token, handleApiError]);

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

  async function handleSearch(filters: EventFilters) {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.searchEvents(token, filters);
      setEvents(res.events);
    } catch (err) {
      handleApiError(err, 'Search failed');
    } finally {
      setLoadingEvents(false);
    }
  }

  if (!token || !user) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#121210] focus:text-[#FFFDF9] focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#D5CFC2] bg-[#F5F2EB]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-16 py-2.5 sm:py-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl sm:text-3xl tracking-tight text-[#121210]">
              Marquee
            </span>
            <span className="hidden sm:inline font-mono-tabular text-[11px] uppercase tracking-widest text-[#57534A]">
              Box Office
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="order-3 sm:order-none w-full sm:w-auto border-t sm:border-t-0 border-[#E6E1D6] pt-1.5 sm:pt-0 flex items-center justify-around sm:justify-start gap-1 sm:gap-2"
          >
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#121210] ${
                tab === 'events'
                  ? 'border-[#D6381D] text-[#121210]'
                  : 'border-transparent text-[#57534A] hover:text-[#121210]'
              }`}
            >
              Upcoming Events
            </button>
            <button
              type="button"
              onClick={() => setTab('bookings')}
              className={`px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#121210] ${
                tab === 'bookings'
                  ? 'border-[#D6381D] text-[#121210]'
                  : 'border-transparent text-[#57534A] hover:text-[#121210]'
              }`}
            >
              My Bookings
            </button>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                className={`px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#121210] ${
                  tab === 'admin'
                    ? 'border-[#D6381D] text-[#121210]'
                    : 'border-transparent text-[#57534A] hover:text-[#121210]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 font-mono-tabular text-xs text-[#57534A]">
              <span className="text-[#121210] font-medium">{user.name}</span>
              <span className="border border-[#D5CFC2] bg-[#FFFDF9] px-1.5 py-0.5 text-[10px] uppercase tracking-wider">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 border border-[#121210] bg-transparent hover:bg-[#121210] hover:text-[#FFFDF9] px-3 py-1.5 text-xs font-medium transition cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D6381D]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {notice && (
          <div
            role="status"
            className={`border px-4 py-3 text-sm flex items-center justify-between gap-4 ${
              notice.isError
                ? 'border-[#9E2A2B] bg-[#FDF2F2] text-[#7F1D1D]'
                : 'border-[#157A4A] bg-[#F1F9F4] text-[#125B37]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setNotice(null)}
              className="inline-flex items-center gap-1 text-xs font-mono-tabular uppercase tracking-wider underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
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
