import { request } from '@/shared/api/http';
import type { Product } from './types';

export const catalogApi = {
  list: () => request<Product[]>('/products'),
};
