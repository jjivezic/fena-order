import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productKeys } from '@/features/catalog';
import { customerKeys } from '@/features/customer';
import { ordersApi } from './api';
import type { OrderInput, OrderStatus, PaymentOutcome } from './types';

export const orderKeys = {
  all: ['orders'] as const,
  list: (email: string | null, status?: OrderStatus) =>
    ['orders', email, status ?? 'ALL'] as const,
  detail: (id: string) => ['order', id] as const,
  quote: (input: OrderInput | null) => ['quote', input] as const,
};

export function useQuote(input: OrderInput | null) {
  return useQuery({
    queryKey: orderKeys.quote(input),
    queryFn: () => ordersApi.quote(input as OrderInput),
    enabled: input !== null && input.items.length > 0,
    retry: false,
    staleTime: 0,
    // A quote is a POST that re-prices the basket: refetching it because the window
    // regained focus would re-send the request mid-review and flicker the totals.
    refetchOnWindowFocus: false,
    // Changing the coupon or the cart produces a new key, and a new key starts with
    // no data: the page would collapse to "Calculating..." and jump, then grow back.
    // Keeping the previous quote makes the update happen in place.
    placeholderData: keepPreviousData,
  });
}

export function useOrders(email: string | null, status?: OrderStatus) {
  return useQuery({
    queryKey: orderKeys.list(email, status),
    queryFn: () => ordersApi.list(email as string, status),
    enabled: Boolean(email),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: () => ordersApi.get(id),
    refetchInterval: (query) =>
      query.state.data?.status === 'PENDING' ? 10_000 : false,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: OrderInput) => ordersApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: productKeys.all });
      void queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function usePayOrder(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: { outcome: PaymentOutcome; idempotencyKey: string }) =>
      ordersApi.pay(id, variables.outcome, variables.idempotencyKey),
    // Also refetch on failure: a declined attempt is still recorded server-side.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useRefundOrder(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => ordersApi.refund(id),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: productKeys.all });
    },
  });
}
