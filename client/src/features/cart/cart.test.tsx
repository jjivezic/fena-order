import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider, useCart } from './cart';

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;
const KEY = 'fena.cart';

describe('cart', () => {
  it('merges repeated adds of the same product into one row', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => result.current.addItem('p1'));
    act(() => result.current.addItem('p1'));

    expect(result.current.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    expect(result.current.totalQuantity).toBe(2);
  });

  it('removes the row when quantity is set to zero', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => result.current.addItem('p1'));
    act(() => result.current.setQuantity('p1', 0));

    expect(result.current.items).toEqual([]);
  });

  it('sums quantities across products', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => result.current.addItem('p1'));
    act(() => result.current.addItem('p2'));
    act(() => result.current.setQuantity('p2', 3));

    expect(result.current.totalQuantity).toBe(4);
  });

  it('persists to localStorage and restores on remount', () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => first.result.current.addItem('p1'));
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '[]')).toEqual([
      { productId: 'p1', quantity: 1 },
    ]);
    first.unmount();

    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.items).toEqual([{ productId: 'p1', quantity: 1 }]);
  });

  it('falls back to an empty cart when stored JSON is corrupt', () => {
    window.localStorage.setItem(KEY, '{not json');
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([]);
  });

  it('ignores stored entries with the wrong shape', () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: 1 }, { productId: 'p1', quantity: 2 }]));
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([{ productId: 'p1', quantity: 2 }]);
  });

  it('throws when used outside the provider', () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useCart())).toThrow(/CartProvider/);
    silence.mockRestore();
  });
});
