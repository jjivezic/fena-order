import { request } from '@/shared/api/http';
import type { Customer } from './types';

export const customerApi = {
  byEmail: (email: string) =>
    request<Customer>(`/customers?email=${encodeURIComponent(email)}`),
};
