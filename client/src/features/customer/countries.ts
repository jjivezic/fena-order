import { useQuery } from '@tanstack/react-query';
import { request } from '@/shared/api/http';

export interface CountryInfo {
  code: string;
  name: string;
  /** Standard VAT rate in basis points (2000 = 20%). */
  vatRateBp: number;
}

export const countryKeys = { all: ['countries'] as const };

/** Active delivery countries with their VAT rate (reference data, rarely changes). */
export function useCountries() {
  return useQuery({
    queryKey: countryKeys.all,
    queryFn: () => request<CountryInfo[]>('/countries'),
    staleTime: 5 * 60_000,
  });
}
