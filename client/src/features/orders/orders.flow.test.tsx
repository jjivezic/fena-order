import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { Order } from './types';
import { buildOrder } from '@/test/fixtures';
import { recordRequests, renderApp } from '@/test/render';
import { server } from '@/test/server';

const EMAIL = 'ciara@example.com';

/** In-memory "backend" for one order so the UI can be driven through its state machine. */
function mockOrderBackend(initial: Order) {
  let order = initial;
  const payments = recordRequests();
  const refunds = recordRequests();

  server.use(
    http.get('*/api/orders/:id', () => HttpResponse.json(order)),
    http.post('*/api/orders/:id/payment', async ({ request }) => {
      await payments.capture(request);
      const { outcome } = (await request.clone().json()) as { outcome: 'SUCCESS' | 'FAILURE' };
      order =
        outcome === 'SUCCESS'
          ? { ...order, status: 'COMPLETED', paymentStatus: 'PAID', paidAt: new Date().toISOString() }
          : { ...order, paymentStatus: 'FAILED' };
      return HttpResponse.json({ replay: false, outcome, order });
    }),
    http.post('*/api/orders/:id/refund', async ({ request }) => {
      await refunds.capture(request);
      order = { ...order, status: 'REFUNDED', paymentStatus: 'REFUNDED', refundedAt: new Date().toISOString() };
      return HttpResponse.json(order);
    }),
  );

  return { payments, refunds };
}

/** Brief 7.2 + 7.4: failed then successful payment, then a full refund. */
describe('flow: pay and refund an order', () => {
  it('lets a failed payment be retried, completes on success and then offers a refund', async () => {
    const user = userEvent.setup();
    const { payments, refunds } = mockOrderBackend(buildOrder());

    renderApp({ route: '/orders/ord_1', email: EMAIL });

    const payOk = await screen.findByRole('button', { name: /simulate successful payment/i });
    const payFail = screen.getByRole('button', { name: /simulate failed payment/i });
    expect(payOk).toBeEnabled();
    expect(screen.queryByRole('button', { name: /refund/i })).not.toBeInTheDocument();

    // failed attempt: status shows the failure and the user can try again
    await user.click(payFail);
    expect(await screen.findByText(/last payment attempt was declined/i)).toBeInTheDocument();
    expect(screen.getAllByText('Payment failed').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /simulate successful payment/i })).toBeEnabled();
    expect(payments.requests[0]?.body).toMatchObject({ outcome: 'FAILURE' });
    expect((payments.requests[0]?.body as { idempotencyKey?: string }).idempotencyKey).toBeTruthy();

    // successful attempt: pay buttons disappear, refund appears
    await user.click(screen.getByRole('button', { name: /simulate successful payment/i }));
    const refund = await screen.findByRole('button', { name: /refund order \(full\)/i });
    expect(screen.queryByRole('button', { name: /simulate/i })).not.toBeInTheDocument();
    expect(screen.getAllByText('Paid').length).toBeGreaterThan(0);
    const keys = payments.requests.map((r) => (r.body as { idempotencyKey: string }).idempotencyKey);
    expect(new Set(keys).size).toBe(2); // a new attempt gets a new idempotency key

    // refund: status updates and the action disappears
    await user.click(refund);
    expect(await screen.findByText(/fully refunded/i)).toBeInTheDocument();
    expect(refunds.requests).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /refund order/i })).not.toBeInTheDocument();
  });

  it('disables payment once the 10 minute window has closed', async () => {
    mockOrderBackend(buildOrder({ expiresAt: new Date(Date.now() - 1_000).toISOString() }));

    renderApp({ route: '/orders/ord_1', email: EMAIL });

    expect(await screen.findByRole('button', { name: /simulate successful payment/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /simulate failed payment/i })).toBeDisabled();
    expect(screen.getByText(/payment window has closed/i)).toBeInTheDocument();
  });
});

/** The countdown must come from a value the render actually reads, or the React
 * Compiler memoizes it and the number freezes. */
describe('flow: payment window countdown', () => {
  it('ticks down while the order is pending', async () => {
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    server.use(
      http.get('*/api/orders/:id', () =>
        HttpResponse.json(
          buildOrder({ status: 'PENDING', paymentStatus: 'UNPAID', expiresAt }),
        ),
      ),
    );

    renderApp({ route: '/orders/ord_1', email: EMAIL });

    const countdown = /closes in \d+m \d+s/i;
    const first = (await screen.findByText(countdown)).textContent;

    await waitFor(() => expect(screen.getByText(countdown).textContent).not.toBe(first), {
      timeout: 3_000,
    });
  });
});

/** Brief 7.2 / 7.5: an expired order is clearly shown and offers no money actions. */
describe('flow: expired order and order list', () => {
  it('shows an expired order with an explanation and no actions', async () => {
    mockOrderBackend(buildOrder({ status: 'EXPIRED', paymentStatus: 'EXPIRED' }));

    renderApp({ route: '/orders/ord_1', email: EMAIL });

    expect(await screen.findByText(/expired because it was not paid in time/i)).toBeInTheDocument();
    expect(screen.getAllByText('Expired').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /simulate|refund/i })).not.toBeInTheDocument();
  });

  it('scopes the order list to the identified customer and filters by status', async () => {
    const user = userEvent.setup();
    const lists = recordRequests();
    server.use(
      http.get('*/api/orders', async ({ request }) => {
        await lists.capture(request);
        const status = new URL(request.url).searchParams.get('status');
        return HttpResponse.json(
          status === 'EXPIRED' ? [] : [buildOrder({ status: 'COMPLETED', paymentStatus: 'PAID' })],
        );
      }),
    );

    renderApp({ route: '/orders', email: EMAIL });

    expect(await screen.findByText('ORD-20261208-ABC123')).toBeInTheDocument();
    expect(lists.requests[0]?.url.searchParams.get('email')).toBe(EMAIL);
    expect(lists.requests[0]?.url.searchParams.get('status')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Expired' }));

    await waitFor(() =>
      expect(lists.requests.at(-1)?.url.searchParams.get('status')).toBe('EXPIRED'),
    );
    expect(lists.requests.at(-1)?.url.searchParams.get('email')).toBe(EMAIL);
    expect(await screen.findByText(/no orders yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create one/i })).toHaveAttribute('href', '/products');
  });
});
