import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { CartProvider } from '@/features/cart';
import { SessionProvider } from '@/features/customer';

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      // refetchOnWindowFocus stays at its default (true): coming back to the tab
      // refreshes anything older than the query's staleTime, which is the cheapest
      // way to make background changes (stock, order status) appear.
    },
  },
});

export function AppProviders({
  children,
  queryClient = defaultQueryClient,
}: {
  children: ReactNode;
  /** Tests pass a fresh client per render so cache never leaks between tests. */
  queryClient?: QueryClient;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <CartProvider>{children}</CartProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
