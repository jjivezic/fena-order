import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCustomer } from '../hooks';
import { ApiError } from '@/shared/api/http';
import { ErrorNotice } from '@/shared/ui';
import { useSession } from '../session';

const DEMO_EMAILS = [
  { email: 'amelia@example.com', note: 'UK · GBP · 3 coupons (one expired, one furniture-only)' },
  { email: 'ciara@example.com', note: 'Ireland · EUR · 15% coupon' },
  { email: 'declan@example.com', note: 'Ireland · EUR · electronics-only coupon' },
  { email: 'ben@example.com', note: 'UK · GBP · no coupons' },
];

export function HomePage() {
  const { setEmail } = useSession();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState<string | null>(null);

  const lookup = useCustomer(submitted);

  useEffect(() => {
    if (lookup.data) {
      setEmail(lookup.data.email);
      navigate('/products');
    }
  }, [lookup.data, navigate, setEmail]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (value) setSubmitted(value);
  };

  // The server answers with an internal code and a technical message; the user only
  // needs to know what to do next.
  const lookupMessage =
    lookup.error instanceof ApiError && lookup.error.code === 'CUSTOMER_NOT_FOUND'
      ? "We couldn't find a customer with that email address. Pick one of the demo customers below."
      : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="card">
        <h1 className="text-2xl font-bold">Start an order</h1>
        <p className="mt-1 text-sm text-slate-600">
          Orders are created for an existing customer. Enter the email address on file - there is no
          login in this assessment.
        </p>

        <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={submit}>
          <input
            className="input"
            type="email"
            placeholder="you@example.com"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            required
          />
          <button className="btn-primary sm:w-40" type="submit" disabled={lookup.isFetching}>
            {lookup.isFetching ? 'Checking…' : 'Continue'}
          </button>
        </form>

        {lookup.error ? (
          <div className="mt-4">
            <ErrorNotice error={lookup.error} message={lookupMessage} />
          </div>
        ) : null}
      </div>

      <div className="card mt-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Demo customers (seed data)
        </h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {DEMO_EMAILS.map((demo) => (
            <li key={demo.email} className="flex flex-wrap items-center gap-2 py-2">
              <button
                type="button"
                className="font-mono text-sm text-brand-700 hover:underline"
                onClick={() => {
                  setInput(demo.email);
                  setSubmitted(demo.email);
                }}
              >
                {demo.email}
              </button>
              <span className="text-xs text-slate-500">{demo.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
