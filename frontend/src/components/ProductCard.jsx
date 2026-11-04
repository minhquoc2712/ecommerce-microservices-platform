import { useState } from 'react';
import { Link } from 'react-router-dom';
import { idOf, isProductInStock, minPrice, money, thumb } from '../lib/format';

export default function ProductCard({ product }) {
  const [imgFailed, setImgFailed] = useState(false);
  const out = !isProductInStock(product);
  const price = minPrice(product);
  const imgUrl = thumb(product);

  return (
    <Link
      to={`/products/${idOf(product)}`}
      className="group flex flex-col rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-[#5532f0]/40 focus-visible:outline-2 focus-visible:outline-[#5532f0]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-100">
        {imgUrl && !imgFailed ? (
          <img
            src={imgUrl}
            alt={product.name}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-103"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-50 to-purple-100 text-xs font-medium text-indigo-400">
            ecomut
          </div>
        )}
      </div>

      <h3 className="mt-3.5 truncate text-base font-semibold text-slate-900 group-hover:text-[#5532f0]">
        {product.name}
      </h3>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">
          {price != null ? money(price) : '—'}
        </span>
        {out && (
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-600 ring-1 ring-rose-200/70">
            Out of stock
          </span>
        )}
      </div>
    </Link>
  );
}
