import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listCategories, listProducts } from '../api/shop';
import ProductCard from '../components/ProductCard';
import { idOf, isProductInStock, listOf, minPrice, money, thumb } from '../lib/format';

const DEFAULT_CATEGORIES = ['Electronics', 'Accessories', 'Fashion', 'Home'];

function HighlightMatch({ text, keyword }) {
  const clean = keyword.trim();
  if (!clean) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'ig'));
  return parts.map((part, idx) =>
    part.toLowerCase() === clean.toLowerCase() ? (
      <mark key={idx} className="rounded-xs bg-indigo-100 px-0.5 font-bold text-[#5532f0]">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const searchBoxRef = useRef(null);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? 'name_asc';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const [text, setText] = useState(q);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // AJAX live suggestion state (keyed by typed keyword + category)
  const trimmedText = text.trim();
  const suggestKey = `${trimmedText}|${category}`;
  const [suggestState, setSuggestState] = useState({ key: '', items: [] });

  const queryKey = JSON.stringify({ q, category, sort, page });
  const [result, setResult] = useState({
    key: null,
    items: [],
    totalPages: 1,
    totalItems: 0,
    error: '',
  });

  // Close suggestion dropdown when clicking outside the search container
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Load distinct product categories
  useEffect(() => {
    let alive = true;
    listCategories()
      .then((res) => {
        if (!alive) return;
        const fetched =
          Array.isArray(res?.items) && res.items.length > 0 ? res.items : DEFAULT_CATEGORIES;
        setCategories(fetched);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Debounced AJAX live autocomplete query as the user types (e.g. "a", "lap", "phone")
  useEffect(() => {
    if (!trimmedText) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      listProducts({ q: trimmedText, category, sort: 'name_asc', page: 1, limit: 6 })
        .then((res) => {
          if (!alive) return;
          setSuggestState({
            key: suggestKey,
            items: listOf(res),
          });
        })
        .catch(() => {
          if (!alive) return;
          setSuggestState({ key: suggestKey, items: [] });
        });
    }, 180);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [trimmedText, category, suggestKey]);

  // Main catalog grid fetch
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
  const suggestLoading = Boolean(trimmedText) && suggestState.key !== suggestKey;
  const suggestions = trimmedText && suggestState.key === suggestKey ? suggestState.items : [];
  const showSuggestions = dropdownOpen && Boolean(trimmedText);

  const update = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
      else p.delete(k);
    });
    setParams(p);
  };

  const submitSearch = (keyword = text) => {
    setDropdownOpen(false);
    setActiveIndex(-1);
    update({ q: keyword.trim(), page: '' });
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown' && showSuggestions && suggestions.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp' && showSuggestions && suggestions.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showSuggestions && activeIndex >= 0 && suggestions[activeIndex]) {
        const chosen = suggestions[activeIndex];
        setDropdownOpen(false);
        navigate(`/products/${idOf(chosen)}`);
      } else {
        submitSearch(text);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const pageNumbers = Array.from({ length: Math.max(1, result.totalPages) }, (_, i) => i + 1);

  return (
    <section className="mx-auto max-w-6xl px-4 py-7">
      {/* Search with AJAX Live Suggestions + Category & Sort Controls */}
      <div className="space-y-3">
        <div ref={searchBoxRef} className="relative flex gap-2.5">
          <div className="relative flex-1">
            <input
              value={text}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setText(e.target.value);
                setDropdownOpen(true);
                setActiveIndex(-1);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder="Search products (type e.g. 'a', 'laptop', 'phone'…)"
              aria-label="Search products"
              aria-expanded={showSuggestions}
              aria-autocomplete="list"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
            />
            {text && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setText('');
                  setDropdownOpen(false);
                  setActiveIndex(-1);
                  if (q) update({ q: '', page: '' });
                }}
                className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}

            {/* AJAX Live Search Suggestions Dropdown */}
            {showSuggestions && (
              <div
                role="listbox"
                className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200"
              >
                {suggestLoading ? (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    Searching for “{trimmedText}”…
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    No matching products for “{trimmedText}”
                    {category ? ` in ${category}` : ''}.
                  </div>
                ) : (
                  <>
                    <ul className="divide-y divide-slate-100">
                      {suggestions.map((item, idx) => {
                        const pid = idOf(item);
                        const inStock = isProductInStock(item);
                        const price = minPrice(item);
                        const img = thumb(item);
                        const highlighted = idx === activeIndex;

                        return (
                          <li key={pid}>
                            <button
                              type="button"
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={() => {
                                setDropdownOpen(false);
                                navigate(`/products/${pid}`);
                              }}
                              className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition ${
                                highlighted ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/70">
                                {img ? (
                                  <img src={img} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-indigo-400">
                                    ecomut
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  <HighlightMatch text={item.name} keyword={trimmedText} />
                                </p>
                                <p className="text-xs text-slate-500">{item.category}</p>
                              </div>

                              <div className="flex items-center gap-2 text-right">
                                <span className="text-sm font-semibold text-[#5532f0]">
                                  {price != null ? money(price) : '—'}
                                </span>
                                {!inStock && (
                                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-600">
                                    Out of stock
                                  </span>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>

                    <button
                      type="button"
                      onClick={() => submitSearch(text)}
                      className="flex w-full cursor-pointer items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-xs font-semibold text-[#5532f0] hover:bg-indigo-50/60"
                    >
                      <span>View all results for “{trimmedText}”</span>
                      <span>Enter ↵</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => submitSearch(text)}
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
        <div
          role="alert"
          className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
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
