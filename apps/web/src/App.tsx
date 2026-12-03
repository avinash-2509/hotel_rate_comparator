import { type FormEvent, useMemo, useState } from 'react';
import type { HotelSearchResult } from '../../../packages/shared/src/types.ts';

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

function toInputDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toInputDate(date);
}

export function App() {
  const [city, setCity] = useState('Goa');
  const [checkIn, setCheckIn] = useState(addDays(1));
  const [checkOut, setCheckOut] = useState(addDays(3));
  const [result, setResult] = useState<HotelSearchResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const nights = useMemo(() => {
    const milliseconds = Date.parse(checkOut) - Date.parse(checkIn);
    return Number.isFinite(milliseconds) && milliseconds > 0
      ? Math.round(milliseconds / 86_400_000)
      : 0;
  }, [checkIn, checkOut]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);

    if (!city.trim()) return setError('Enter a city to start your search.');
    if (nights < 1) return setError('Check-out must be later than check-in.');

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/search-hotels`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ city: city.trim(), checkIn, checkOut }),
      });
      const payload = (await response.json()) as HotelSearchResult & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'The search could not be completed.');
      setResult(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Staywise home">
          <span className="brand-mark">S</span>
          Staywise
        </a>
        <span className="status"><i /> Powered by durable workflows</span>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">SMARTER STAYS · BETTER RATES</p>
          <h1>One search.<br /><em>The best rate.</em></h1>
          <p className="intro">
            We compare trusted hotel suppliers in real time and keep working even when one of them does not.
          </p>
          <div className="proof">
            <span><strong>2</strong> suppliers compared</span>
            <span><strong>5s</strong> reliability timeout</span>
            <span><strong>3×</strong> automatic retries</span>
          </div>
        </div>

        <form className="search-card" onSubmit={submit} aria-busy={loading}>
          <div className="card-heading">
            <div><span>01</span><p>FIND YOUR STAY</p></div>
            <p>{nights || '—'} {nights === 1 ? 'night' : 'nights'}</p>
          </div>

          <label>
            <span>DESTINATION</span>
            <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Where are you going?" autoComplete="address-level2" required />
          </label>

          <div className="date-grid">
            <label>
              <span>CHECK IN</span>
              <input type="date" value={checkIn} min={toInputDate(new Date())} onChange={(event) => setCheckIn(event.target.value)} required />
            </label>
            <label>
              <span>CHECK OUT</span>
              <input type="date" value={checkOut} min={checkIn} onChange={(event) => setCheckOut(event.target.value)} required />
            </label>
          </div>

          <button disabled={loading} type="submit">
            <span>{loading ? 'Comparing suppliers…' : 'Compare hotel rates'}</span>
            <b aria-hidden="true">→</b>
          </button>

          <div className="feedback" aria-live="polite">
            {error && <p className="error">{error}</p>}
            {result?.hotel && (
              <article className="result">
                <div>
                  <small>BEST AVAILABLE RATE</small>
                  <h2>{result.hotel.name}</h2>
                  <p>Supplier {result.hotel.supplier} · {city}</p>
                </div>
                <strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: result.hotel.currency }).format(result.hotel.price)}</strong>
              </article>
            )}
            {result && !result.hotel && <p className="empty">{result.message ?? 'No hotels found'}</p>}
          </div>
        </form>
      </section>

      <footer><span>Temporal orchestration</span><span>Graceful partial failure</span><span>Deterministic selection</span></footer>
    </main>
  );
}
