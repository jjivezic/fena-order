import { useQuery } from '@tanstack/react-query';
import { catalogApi } from './api';

export const productKeys = {
  all: ['products'] as const,
};

export function useProducts() {
  return useQuery({
    queryKey: productKeys.all,
    queryFn: catalogApi.list,
    staleTime: 30_000,
  });
}
