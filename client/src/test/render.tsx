import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/router';

const SESSION_KEY = 'fena.customer.email';

interface RenderAppOptions {
  route?: string;
  /** Pre-identified customer (skips the email screen). */
  email?: string;
}

/** Mounts the real route table with real providers; only HTTP is faked (MSW). */
export function renderApp({ route = '/', email }: RenderAppOptions = {}) {
  if (email) window.localStorage.setItem(SESSION_KEY, email);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });

  const utils = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return { ...utils, router };
}

/** Records the JSON bodies / URLs of requests so tests can assert what the UI sent. */
export function recordRequests() {
  const requests: Array<{ method: string; url: URL; body: unknown }> = [];
  return {
    requests,
    async capture(request: Request) {
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        url: new URL(request.url),
        body: text ? JSON.parse(text) : null,
      });
    },
  };
}
