import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listCategories, listProducts } from '../api/shop';
import ProductCard from '../components/ProductCard';
import { listOf } from '../lib/format';

const DEFAULT_CATEGORIES = ['Electronics', 'Accessories', 'Fashion', 'Home'];

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? 'name_asc';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const [text, setText] = useState(q);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  const queryKey = JSON.stringify({ q, category, sort, page });
  const [result, setResult] = useState({
    key: null,
    items: [],
    totalPages: 1,
    totalItems: 0,
    error: '',
  });

  useEffect(() => {
    let alive = true;
    listCategories()
      .then((res) => {
        if (!alive) return;
        const fetched = Array.isArray(res?.items) && res.items.length > 0 ? res.items : DEFAULT_CATEGORIES;
        setCategories(fetched);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    listProducts({ q, category, sort, page, limit: 6 })
      .then((res) => {
        if (!alive) return;
        const pg = res?.pagination ?? res ?? {};
        setResult({
          key: queryKey,
          items: listOf(res),
          totalPages: pg.totalPages ?? 1,
          totalItems: pg.totalItems ?? listOf(res).length,
          error: '',
        });
      })
      .catch((e) => {
        if (!alive) return;
        setResult({
          key: queryKey,
          items: [],
          totalPages: 1,
          totalItems: 0,
          error: e?.message || 'Unable to load products.',
        });
      });
    return () => {
      alive = false;
    };
  }, [queryKey, q, category, sort, page]);

  const loading = result.key !== queryKey;

  const update = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
      else p.delete(k);
    });
    setParams(p);
  };

  const pageNumbers = Array.from({ length: Math.max(1, result.totalPages) }, (_, i) => i + 1);

  return (
    <section className="mx-auto max-w-6xl px-4 py-7">
      {/* Search + Category Filter Controls (Mockup Page 4) */}
      <div className="space-y-3">
        <div className="flex gap-2.5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && update({ q: text.trim(), page: '' })}
            placeholder="Search products"
            aria-label="Search products"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
          />
          <button
            type="button"
            onClick={() => update({ q: text.trim(), page: '' })}
            className="cursor-pointer rounded-xl bg-[#5532f0] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#4624e0]"
          >
            Search
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <select
            value={category}
            onChange={(e) => update({ category: e.target.value, page: '' })}
            aria-label="Category"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-[#5532f0]"
          >
            <option value="">Category (All)</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => update({ sort: e.target.value, page: '' })}
            aria-label="Sort products"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-[#5532f0]"
          >
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="price_asc">Sort: Price Low → High</option>
            <option value="price_desc">Sort: Price High → Low</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>
      </div>

      {result.error && (
        <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {result.error}
        </div>
      )}

      {loading && (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="animate-pulse rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <div className="aspect-[16/10] rounded-xl bg-slate-200/70" />
              <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
              <div className="mt-2 h-4 w-1/3 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      )}

      {!loading && !result.error && result.items.length === 0 && (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">No products found</p>
          <p className="mt-1 text-sm text-slate-600">
            Try a different keyword or clear the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setText('');
              setParams({});
            }}
            className="mt-4 cursor-pointer rounded-xl bg-[#5532f0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4624e0]"
          >
            Clear filters
          </button>
        </div>
      )}

      {!loading && result.items.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((p) => (
            <ProductCard key={p.id ?? p._id} product={p} />
          ))}
        </div>
      )}

      {/* Numbered Pagination (Mockup Page 4) */}
      {!loading && result.totalPages > 1 && (
        <nav className="mt-8 flex items-center gap-2" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => update({ page: String(num) })}
              aria-current={num === page ? 'page' : undefined}
              className={`h-8 w-8 cursor-pointer rounded-full text-sm font-semibold transition ${
                num === page
                  ? 'bg-[#5532f0] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= result.totalPages}
            onClick={() => update({ page: String(page + 1) })}
            className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
