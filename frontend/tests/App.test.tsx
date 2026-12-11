import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

describe('Marquee Box Office SPA', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders login and register forms when unauthenticated and logs in successfully', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return jsonResponse({
          token: 'jwt-user-token',
          user: { id: 2, name: 'Alex', email: 'alex@events.local', role: 'user' }
        });
      }
      if (url.endsWith('/api/events')) {
        return jsonResponse({
          events: [
            {
              id: 1,
              eventCode: 'CON-1',
              name: 'Midnight Synthwave',
              venue: 'Delhi Arena',
              category: 'concert',
              dateTime: futureDate,
              ticketPrice: 1200,
              seatsAvailable: 15
            }
          ]
        });
      }
      return jsonResponse({ bookings: [] });
    });

    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email/i), 'alex@events.local');
    await user.type(screen.getByLabelText(/password/i), 'UserPass123!');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText('Midnight Synthwave')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it('disables Book button for sold-out or past events and allows booking available events', async () => {
    localStorage.setItem('stagepass_token', 'jwt-user-token');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 2, name: 'Alex', email: 'alex@events.local', role: 'user' })
    );

    let availableSeats = 10;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events')) {
        return jsonResponse({
          events: [
            {
              id: 1,
              eventCode: 'AVAIL-1',
              name: 'Open Concert',
              venue: 'City Hall',
              category: 'concert',
              dateTime: futureDate,
              ticketPrice: 500,
              seatsAvailable: availableSeats
            },
            {
              id: 2,
              eventCode: 'SOLD-1',
              name: 'Sold Out Theatre',
              venue: 'Prithvi',
              category: 'theatre',
              dateTime: futureDate,
              ticketPrice: 700,
              seatsAvailable: 0
            },
            {
              id: 3,
              eventCode: 'PAST-1',
              name: 'Started Match',
              venue: 'Stadium',
              category: 'sports',
              dateTime: pastDate,
              ticketPrice: 800,
              seatsAvailable: 20
            }
          ]
        });
      }
      if (url.endsWith('/api/events/1/book') && init?.method === 'POST') {
        availableSeats = 8;
        return jsonResponse(
          {
            booking: {
              id: 99,
              userId: 2,
              eventId: 1,
              tickets: 2,
              totalPrice: 1000,
              bookedAt: new Date().toISOString(),
              status: 'confirmed'
            }
          },
          201
        );
      }
      return jsonResponse({ bookings: [] });
    });

    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Open Concert')).toBeInTheDocument();
    });

    const bookButtons = screen.getAllByRole('button', { name: /^(book|sold out|started)$/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();

    await user.click(bookButtons[0]);
    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    });
  });

  it('displays My Bookings and lets the user cancel a confirmed upcoming booking', async () => {
    localStorage.setItem('stagepass_token', 'jwt-user-token');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 2, name: 'Alex', email: 'alex@events.local', role: 'user' })
    );

    let bookingStatus: 'confirmed' | 'cancelled' = 'confirmed';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events')) {
        return jsonResponse({ events: [] });
      }
      if (url.endsWith('/api/bookings/me')) {
        return jsonResponse({
          bookings: [
            {
              id: 55,
              userId: 2,
              eventId: 1,
              tickets: 2,
              totalPrice: 1000,
              bookedAt: new Date().toISOString(),
              status: bookingStatus,
              eventCode: 'AVAIL-1',
              eventName: 'Open Concert',
              venue: 'City Hall',
              category: 'concert',
              eventDateTime: futureDate,
              ticketPrice: 500
            }
          ]
        });
      }
      if (url.endsWith('/api/bookings/55/cancel') && init?.method === 'POST') {
        bookingStatus = 'cancelled';
        return jsonResponse({
          booking: { id: 55, status: 'cancelled' }
        });
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /my bookings/i }));

    await waitFor(() => {
      expect(screen.getByText('Open Concert')).toBeInTheDocument();
    });

    const cancelBtn = screen.getByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(screen.getByText(/^cancelled$/i)).toBeInTheDocument();
    });
  });

  it('shows Admin controls only for admin users and supports creating events', async () => {
    localStorage.setItem('stagepass_token', 'jwt-admin-token');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 1, name: 'Admin', email: 'admin@events.local', role: 'admin' })
    );

    const eventsList: Array<Record<string, unknown>> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ events: eventsList });
      }
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const created = { id: 10, ...body, eventCode: String(body.eventCode).toUpperCase() };
        eventsList.push(created);
        return jsonResponse({ event: created }, 201);
      }
      return jsonResponse({ bookings: [] });
    });

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /admin/i }));

    await user.type(screen.getByLabelText(/event code/i), 'NEW-99');
    await user.type(screen.getByLabelText(/event name/i), 'Frontend Expo');
    await user.type(screen.getByLabelText(/venue/i), 'Bengaluru Hall');
    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T18:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '900');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '80');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(screen.getByText('Frontend Expo')).toBeInTheDocument();
    });
  });

  it('recovers gracefully from corrupted localStorage user JSON without crashing', () => {
    localStorage.setItem('stagepass_token', 'stale-token');
    localStorage.setItem('stagepass_user', '{corrupted-json');

    render(<App />);

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(localStorage.getItem('stagepass_user')).toBeNull();
  });
});
