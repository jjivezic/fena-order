import { useQuery } from '@tanstack/react-query';
import { customerApi } from './api';

export const customerKeys = {
  all: ['customer'] as const,
  byEmail: (email: string | null) => ['customer', email] as const,
};

export function useCustomer(email: string | null) {
  return useQuery({
    queryKey: customerKeys.byEmail(email),
    queryFn: () => customerApi.byEmail(email ?? ''),
    enabled: Boolean(email),
    retry: false,
    staleTime: 30_000,
  });
}
