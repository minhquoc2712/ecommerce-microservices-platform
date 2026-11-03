import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listProducts } from '../api/shop';
import { listOf } from '../lib/format';
import ProductCard from '../components/ProductCard';

// UC2 – S1 (catalog + stock badge) và S6 (không có kết quả)
export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const page = Number(params.get('page') ?? 1);

  const [text, setText] = useState(q);
  const [state, setState] = useState({ items: [], totalPages: 1, loading: true, error: '' });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    listProducts({ q, category, page })
      .then((res) => {
        if (!alive) return;
        const pg = res.pagination ?? res;
        setState({ items: listOf(res), totalPages: pg.totalPages ?? 1, loading: false, error: '' });
      })
      .catch((e) => alive && setState({ items: [], totalPages: 1, loading: false, error: e.message }));
    return () => { alive = false; };
  }, [q, category, page]);

  const update = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && update({ q: text, page: '' })}
          placeholder="Search products"
          aria-label="Search products"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={category}
          onChange={(e) => update({ category: e.target.value, page: '' })}
          aria-label="Category"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All categories</option>
          <option>Electronics</option>
          <option>Fashion</option>
          <option>Home</option>
          <option>Accessories</option>
        </select>
        <button
          onClick={() => update({ q: text, page: '' })}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Search
        </button>
      </div>

      {state.error && <p role="alert" className="mt-6 text-sm text-rose-700">{state.error}</p>}
      {state.loading && <p className="mt-6 text-sm text-slate-500">Loading products…</p>}

      {!state.loading && !state.error && state.items.length === 0 && (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <p className="font-medium text-slate-900">No products found</p>
          <p className="mt-1 text-sm text-slate-600">Try a different keyword or clear the category filter.</p>
          <button onClick={() => { setText(''); setParams({}); }} className="mt-4 text-sm font-medium text-indigo-600 underline">
            Clear filters
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {state.items.map((p) => <ProductCard key={p.id ?? p._id} product={p} />)}
      </div>

      {state.totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
          <button disabled={page <= 1} onClick={() => update({ page: String(page - 1) })} className="rounded border px-3 py-1 text-sm disabled:opacity-40">Previous</button>
          <span className="text-sm text-slate-600">Page {page} of {state.totalPages}</span>
          <button disabled={page >= state.totalPages} onClick={() => update({ page: String(page + 1) })} className="rounded border px-3 py-1 text-sm disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}
