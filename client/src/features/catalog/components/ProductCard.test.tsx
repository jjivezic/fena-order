import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildProduct } from '@/test/fixtures';
import { ProductCard } from './ProductCard';

function setup(overrides: Parameters<typeof buildProduct>[0] = {}, vatRateBp: number | null = 2300, currency: 'EUR' | 'GBP' = 'EUR') {
  const onAdd = vi.fn();
  render(
    <ProductCard
      product={buildProduct(overrides)}
      currency={currency}
      country="IE"
      vatRateBp={vatRateBp}
      inCart={0}
      onAdd={onAdd}
    />,
  );
  return { onAdd, button: screen.getByRole('button', { name: /add to cart/i }) };
}

describe('ProductCard', () => {
  it('disables adding when the product has no price in the customer currency', () => {
    const { button } = setup({ prices: { gbpMinor: 15_900, eurMinor: null } });
    expect(screen.getByText(/not available in EUR/i)).toBeInTheDocument();
    expect(button).toBeDisabled();
  });

  it('disables adding when out of stock and back-order is not allowed', () => {
    const { button } = setup({ inStock: 0, allowSellingWhenOutOfStock: false });
    expect(button).toBeDisabled();
  });

  it('allows adding an out-of-stock product that can be back-ordered', () => {
    const { button } = setup({ inStock: 0, allowSellingWhenOutOfStock: true });
    expect(screen.getByText(/back-order available/i)).toBeInTheDocument();
    expect(button).toBeEnabled();
  });

  it('shows net and gross price using the rate from the country reference data', () => {
    setup({}, 2300);
    expect(screen.getByText('185.00 EUR')).toBeInTheDocument();
    expect(screen.getByText(/227\.55 EUR incl\. VAT \(IE\)/)).toBeInTheDocument();
  });

  it('hides the gross price while the VAT rate is still loading', () => {
    setup({}, null);
    expect(screen.getByText('185.00 EUR')).toBeInTheDocument();
    expect(screen.queryByText(/incl\. VAT/)).not.toBeInTheDocument();
  });
});
