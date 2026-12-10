import { Link } from 'react-router-dom';
import { useCart } from '../cart';

/** Mobile-only bottom bar so the cart stays reachable on long product lists. */
export function StickyCartBar() {
  const { totalQuantity } = useCart();
  if (totalQuantity === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white p-3 shadow-lg lg:hidden">
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        <a href="#cart" className="text-sm font-medium text-slate-700">
          {totalQuantity} item{totalQuantity === 1 ? '' : 's'} in cart
        </a>
        <Link to="/checkout" className="btn-primary ml-auto">
          Checkout
        </Link>
      </div>
    </div>
  );
}
