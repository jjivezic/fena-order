import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { buildOrder, buildProduct, buildQuote, buildQuoteLine } from '@/test/fixtures';
import { recordRequests, renderApp } from '@/test/render';
import { apiError, server } from '@/test/server';

/** Brief 7.1: browse -> cart -> coupon -> review totals -> place order. */
describe('flow: identify, build a basket and place an order', () => {
  it('goes from email to a placed order, sending exactly what the user chose', async () => {
    const user = userEvent.setup();
    const quotes = recordRequests();
    const created = recordRequests();

    server.use(
      http.post('*/api/orders/quote', async ({ request }) => {
        await quotes.capture(request);
        const body = (await request.clone().json()) as { couponCode?: string | null; items: Array<{ quantity: number }> };
        const qty = body.items[0]?.quantity ?? 1;
        // Server-owned maths: the mock returns fixed numbers, the UI must only render them.
        return HttpResponse.json(
          body.couponCode
            ? buildQuote({
                coupon: { code: 'IRELAND15', discountPercentage: 15, category: null },
                subtotalMinor: 37_000,
                discountMinor: 5_550,
                vatMinor: 7_234,
                totalMinor: 38_684,
                lines: [
                  buildQuoteLine({
                    quantity: qty,
                    lineSubtotalMinor: 37_000,
                    lineDiscountMinor: 5_550,
                    lineVatMinor: 7_234,
                    lineTotalMinor: 38_684,
                  }),
                ],
              })
            : buildQuote({ lines: [buildQuoteLine({ quantity: qty })] }),
        );
      }),
      http.post('*/api/orders', async ({ request }) => {
        await created.capture(request);
        return HttpResponse.json(buildOrder({ id: 'ord_new', couponCode: 'IRELAND15' }), { status: 201 });
      }),
      http.get('*/api/orders/ord_new', () =>
        HttpResponse.json(buildOrder({ id: 'ord_new', couponCode: 'IRELAND15', discountPercentage: 15 })),
      ),
    );

    renderApp();

    // 1. identify by email
    await user.type(screen.getByPlaceholderText('you@example.com'), 'ciara@example.com');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // 2. catalogue shows EUR prices and the gross price from the countries reference data
    expect(await screen.findByText('Oak Chair')).toBeInTheDocument();
    expect(screen.getByText('185.00 EUR')).toBeInTheDocument();
    expect(await screen.findByText(/227\.55 EUR incl\. VAT \(IE\)/)).toBeInTheDocument();

    // 3. add to cart and bump the quantity to 2
    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    await user.click(screen.getByRole('button', { name: /increase quantity/i }));

    // 4. checkout shows the server's quote
    await user.click(screen.getByRole('link', { name: /go to checkout/i }));
    expect(await screen.findByRole('heading', { name: /checkout/i })).toBeInTheDocument();
    await screen.findByText('Total payable');
    expect(quotes.requests.at(-1)?.body).toEqual({
      email: 'ciara@example.com',
      items: [{ productId: 'prod_chair', quantity: 2 }],
      couponCode: null,
    });

    // 5. applying a coupon re-quotes with couponCode and shows the discount
    await user.click(screen.getByRole('button', { name: /IRELAND15/ }));
    expect(await screen.findByText(/Coupon IRELAND15 applied \(15% off\)/)).toBeInTheDocument();
    expect(quotes.requests.at(-1)?.body).toMatchObject({ couponCode: 'IRELAND15' });
    const totals = screen.getByText('Total payable').closest('dl') as HTMLElement;
    expect(within(totals).getByText('−55.50 EUR')).toBeInTheDocument();
    expect(within(totals).getByText('386.84 EUR')).toBeInTheDocument();

    // 6. place the order: request body, cart cleared, redirected to the order
    await user.click(screen.getByRole('button', { name: /place order/i }));
    await waitFor(() => expect(created.requests).toHaveLength(1));
    expect(created.requests[0]?.body).toEqual({
      email: 'ciara@example.com',
      items: [{ productId: 'prod_chair', quantity: 2 }],
      couponCode: 'IRELAND15',
    });
    expect(await screen.findByText('ORD-20261208-ABC123')).toBeInTheDocument();
    expect(window.localStorage.getItem('fena.cart')).toBe('[]');
  });
});

/** Brief 6.2 / 7.1: invalid situations are explained and never create an order. */
describe('flow: validation and edge cases', () => {
  it('shows an error for an unknown email, stays on the start page and creates no order', async () => {
    const user = userEvent.setup();
    const created = recordRequests();
    server.use(
      http.get('*/api/customers', () =>
        apiError(404, 'CUSTOMER_NOT_FOUND', 'No customer exists with the provided email address'),
      ),
      http.post('*/api/orders', async ({ request }) => {
        await created.capture(request);
        return HttpResponse.json(buildOrder(), { status: 201 });
      }),
    );

    const { router } = renderApp();
    await user.type(screen.getByPlaceholderText('you@example.com'), 'nobody@example.com');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    expect(await screen.findByText(/couldn't find a customer/i)).toBeInTheDocument();
    // The internal code stays available for debugging, but is not shown as copy.
    expect(
      screen.getByText(/couldn't find a customer/i).closest('[data-error-code]'),
    ).toHaveAttribute('data-error-code', 'CUSTOMER_NOT_FOUND');
    expect(screen.queryByText('CUSTOMER_NOT_FOUND')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(created.requests).toHaveLength(0);
  });

  it('blocks placing an order when a line is out of stock', async () => {
    window.localStorage.setItem('fena.cart', JSON.stringify([{ productId: 'prod_chair', quantity: 9 }]));
    server.use(
      http.get('*/api/products', () => HttpResponse.json([buildProduct()])),
      http.post('*/api/orders/quote', () =>
        HttpResponse.json(
          buildQuote({ lines: [buildQuoteLine({ quantity: 9, available: false, inStock: 5 })] }),
        ),
      ),
    );

    renderApp({ route: '/checkout', email: 'ciara@example.com' });

    expect(await screen.findByText(/not enough stock \(5 left\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled();
  });

  it('shows the server reason when a coupon is rejected', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('fena.cart', JSON.stringify([{ productId: 'prod_chair', quantity: 1 }]));
    server.use(
      http.post('*/api/orders/quote', async ({ request }) => {
        const body = (await request.json()) as { couponCode?: string | null };
        return body.couponCode
          ? apiError(409, 'COUPON_NOT_AVAILABLE', 'Coupon IRELAND15 has already been used or has expired')
          : HttpResponse.json(buildQuote());
      }),
    );

    renderApp({ route: '/checkout', email: 'ciara@example.com' });
    await screen.findByText('Total payable');
    await user.click(screen.getByRole('button', { name: /IRELAND15/ }));

    expect(await screen.findByText(/already been used or has expired/i)).toBeInTheDocument();
    expect(screen.queryByText(/Coupon IRELAND15 applied/)).not.toBeInTheDocument();
  });
});
