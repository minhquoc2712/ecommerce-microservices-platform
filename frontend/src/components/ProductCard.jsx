import { Link } from 'react-router-dom';
import { idOf, minPrice, money, thumb, totalStock } from '../lib/format';

export default function ProductCard({ product }) {
  const out = totalStock(product) <= 0;
  const price = minPrice(product);
  return (
    <Link
      to={`/products/${idOf(product)}`}
      className="block rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 hover:ring-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
    >
      <div className="aspect-square overflow-hidden rounded-lg bg-slate-100">
        {thumb(product) && (
          <img src={thumb(product)} alt={product.name} className="h-full w-full object-cover" loading="lazy" />
        )}
      </div>
      <h3 className="mt-3 truncate text-sm font-medium text-slate-900">{product.name}</h3>
      <div className="mt-1 flex items-center justify-between">
        <span className="text-sm text-slate-700">{price != null ? money(price) : '—'}</span>
        {out && <span className="rounded bg-rose-50 px-2 py-0.5 text-xs text-rose-700">Out of stock</span>}
      </div>
    </Link>
  );
}
