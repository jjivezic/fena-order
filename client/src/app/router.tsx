import { Link, createBrowserRouter, type RouteObject } from 'react-router-dom';
import { HomePage } from '@/features/customer/pages/HomePage';
import { ProductsPage } from '@/features/catalog';
import { CheckoutPage, OrderDetailPage, OrdersPage } from '@/features/orders';
import { Layout } from './Layout';

function NotFoundPage() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link className="btn-primary mt-4" to="/">
        Back to start
      </Link>
    </div>
  );
}

/** Exported separately so tests can mount the same route table in a memory router. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'orders/:id', element: <OrderDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
