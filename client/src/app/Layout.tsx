import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useCart } from '@/features/cart';
import { useSession } from '@/features/customer';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium sm:py-1.5 ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

export function Layout() {
  const { email, clear } = useSession();
  const cart = useCart();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <Link to={email ? '/products' : '/'} className="mr-2 text-lg font-bold tracking-tight">
            Fena<span className="text-brand-600">Orders</span>
          </Link>

          <Link
            to="/checkout"
            className="order-2 ml-auto rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:order-3 sm:ml-0 sm:py-1.5"
          >
            Cart
            {cart.totalQuantity > 0 && (
              <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">
                {cart.totalQuantity}
              </span>
            )}
          </Link>

          <nav className="order-3 flex w-full items-center gap-1 sm:order-2 sm:w-auto">
            <NavLink to="/products" className={navLinkClass}>
              Products
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              My orders
            </NavLink>
          </nav>

          <div className="order-4 flex w-full min-w-0 items-center gap-2 text-sm sm:ml-auto sm:w-auto">
            {!!email && (
              <>
                <span className="min-w-0 truncate rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 sm:max-w-[220px]">
                  {email}
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  onClick={() => {
                    clear();
                    // The cart is stored per browser, not per customer: carrying it
                    // over would hand the next customer someone else's basket (and
                    // prices are resolved in that customer's currency).
                    cart.clear();
                    navigate('/');
                  }}
                >
                  Switch
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:pb-6">
        <Outlet />
      </main>
    </div>
  );
}
