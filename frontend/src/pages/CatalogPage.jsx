import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listBrands, listCategories, listProducts } from '../api/shop';
import { CategoryIcon } from '../components/CategoryIcons';
import ProductCard from '../components/ProductCard';
import { idOf, isProductInStock, listOf, minPrice, money, thumb } from '../lib/format';

const SHOWCASE_CATEGORIES = [
  {
    value: 'Gaming Mice',
    label: 'Gaming Mice',
    tagline: '35g–56g · 8K Wireless',
  },
  {
    value: 'Keyboards',
    label: 'HE & Mech Keyboards',
    tagline: 'Rapid Trigger · 8000Hz',
  },
  {
    value: 'Mousepads',
    label: 'Esports Mousepads',
    tagline: 'PORON Cloth & Glass',
  },
  {
    value: 'Mouse Accessories',
    label: 'Mouse Accessories',
    tagline: 'PTFE Skates, Grips & 8K',
  },
  {
    value: 'Headsets',
    label: 'Gaming Headsets',
    tagline: 'Tri-Mode & Pro IEMs',
  },
  {
    value: 'Ergonomic Chairs',
    label: 'Ergonomic Chairs',
    tagline: 'Dynamic Lumbar Mesh',
  },
  {
    value: 'Laptops',
    label: 'Creator & ROG Laptops',
    tagline: 'OLED 240Hz · RTX 50',
  },
];

const PRICE_PRESETS = [
  { id: 'all', label: 'All Prices', min: '', max: '' },
  { id: 'u50', label: 'Under $50', min: '', max: '50' },
  { id: '50_150', label: '$50 – $150', min: '50', max: '150' },
  { id: '150_500', label: '$150 – $500', min: '150', max: '500' },
  { id: '500p', label: '$500 & Above', min: '500', max: '' },
];

const CONNECTION_OPTIONS = [
  { label: 'All Connections', value: '' },
  { label: 'Wireless 8K', value: 'Wireless 8K' },
  { label: 'Tri-Mode Wireless', value: 'Tri-Mode' },
  { label: 'Wired USB-C', value: 'Wired' },
  { label: 'Passive Surface', value: 'Passive' },
];

function HighlightMatch({ text, keyword }) {
  const clean = keyword.trim();
  if (!clean || !text) return text;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'ig'));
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

function FilterSection({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-slate-100 py-3.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between text-left text-[13px] font-bold text-slate-900 hover:text-[#5532f0]"
      >
        <span>{title}</span>
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 text-[10px] text-[#5532f0] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        >
          ▾
        </span>
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </div>
  );
}

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const searchBoxRef = useRef(null);
  const catalogAnchorRef = useRef(null);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const brandParam = params.get('brand') ?? '';
  const connection = params.get('connection') ?? '';
  const inStockOnly = params.get('inStock') === 'true';
  const minPriceParam = params.get('minPrice') ?? '';
  const maxPriceParam = params.get('maxPrice') ?? '';
  const sort = params.get('sort') ?? 'featured';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const selectedBrands = brandParam
    ? brandParam
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean)
    : [];

  const [draftSearch, setDraftSearch] = useState({ syncedQ: q, value: q });
  const text = draftSearch.syncedQ === q ? draftSearch.value : q;
  const setText = (val) => setDraftSearch({ syncedQ: q, value: val });

  const [categories, setCategories] = useState(SHOWCASE_CATEGORIES.map((c) => c.value));
  const [brands, setBrands] = useState([]);
  const [featuredGear, setFeaturedGear] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const trimmedText = text.trim();
  const suggestKey = `${trimmedText}|${category}`;
  const [suggestState, setSuggestState] = useState({ key: '', items: [] });

  const queryKey = JSON.stringify({
    q,
    category,
    brandParam,
    connection,
    inStockOnly,
    minPriceParam,
    maxPriceParam,
    sort,
    page,
  });

  const [result, setResult] = useState({
    key: null,
    items: [],
    totalPages: 1,
    totalItems: 0,
    error: '',
  });

  // Close live search dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Load categories + featured best-selling gear for Home showcase
  useEffect(() => {
    let alive = true;
    listCategories()
      .then((res) => {
        if (!alive) return;
        if (Array.isArray(res?.items) && res.items.length > 0) {
          setCategories(res.items);
        }
      })
      .catch(() => {});

    listProducts({ featured: 'true', sort: 'featured', page: 1, limit: 8 })
      .then((res) => {
        if (!alive) return;
        setFeaturedGear(listOf(res));
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

  // Load dynamic brand facets whenever category changes
  useEffect(() => {
    let alive = true;
    listBrands(category)
      .then((res) => {
        if (!alive) return;
        setBrands(Array.isArray(res?.items) ? res.items : []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [category]);

  // Debounced AJAX live search autocomplete
  useEffect(() => {
    if (!trimmedText) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      listProducts({ q: trimmedText, category, sort: 'featured', page: 1, limit: 6 })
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

  // Main catalog grid fetch (12 products per page -> 4 columns × 3 rows)
  useEffect(() => {
    let alive = true;
    listProducts({
      q,
      category,
      brand: brandParam,
      connection,
      inStock: inStockOnly ? 'true' : undefined,
      minPrice: minPriceParam,
      maxPrice: maxPriceParam,
      sort,
      page,
      limit: 12,
    })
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
  }, [
    queryKey,
    q,
    category,
    brandParam,
    connection,
    inStockOnly,
    minPriceParam,
    maxPriceParam,
    sort,
    page,
  ]);

  const loading = result.key !== queryKey;
  const suggestLoading = Boolean(trimmedText) && suggestState.key !== suggestKey;
  const suggestions = trimmedText && suggestState.key === suggestKey ? suggestState.items : [];
  const showSuggestions = dropdownOpen && Boolean(trimmedText);

  const hasActiveFilter = Boolean(
    q || category || brandParam || connection || inStockOnly || minPriceParam || maxPriceParam
  );
  const showHomeShowcase = !hasActiveFilter && page === 1;

  const update = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
      else p.delete(k);
    });
    setParams(p);
  };

  const resetAllFilters = () => {
    setDraftSearch({ syncedQ: '', value: '' });
    setDropdownOpen(false);
    setParams({});
  };

  const toggleBrand = (brandName) => {
    const exists = selectedBrands.some((b) => b.toLowerCase() === brandName.toLowerCase());
    const next = exists
      ? selectedBrands.filter((b) => b.toLowerCase() !== brandName.toLowerCase())
      : [...selectedBrands, brandName];
    update({ brand: next.join(','), page: '' });
  };

  const selectCategoryCard = (catValue) => {
    update({ category: catValue, brand: '', page: '' });
    setTimeout(() => {
      catalogAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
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

  const activePricePreset =
    PRICE_PRESETS.find((p) => p.min === minPriceParam && p.max === maxPriceParam)?.id ?? 'all';

  const pageNumbers = Array.from({ length: Math.max(1, result.totalPages) }, (_, i) => i + 1);

  const filterSidebarContent = (
    <div className="rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-slate-200/80">
      {/* In-Stock Toggle Card (Phong Cach Xanh "Con hang" pill switch) */}
      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3">
        <span className="text-[13px] font-bold text-slate-900">In Stock Only</span>
        <button
          type="button"
          role="switch"
          aria-checked={inStockOnly}
          aria-label="In Stock Only"
          onClick={() => update({ inStock: inStockOnly ? '' : 'true', page: '' })}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            inStockOnly ? 'bg-[#5532f0]' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
              inStockOnly ? 'translate-x-5.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Category Facet */}
      <FilterSection title="Product Category" defaultOpen>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => update({ category: '', brand: '', page: '' })}
            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
              !category
                ? 'bg-indigo-50 font-bold text-[#5532f0]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => {
            const active = category.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => update({ category: active ? '' : cat, brand: '', page: '' })}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-50 font-bold text-[#5532f0]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{cat}</span>
                {active && <span className="text-[10px] font-bold text-[#5532f0]">✓</span>}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Brand Multi-Select Facet ("Thuong hieu") */}
      <FilterSection title="Brand" defaultOpen>
        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
          {brands.map((b) => {
            const checked = selectedBrands.some(
              (sel) => sel.toLowerCase() === b.name.toLowerCase()
            );
            return (
              <label
                key={b.name}
                className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBrand(b.name)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-[#5532f0]"
                  />
                  <span className={checked ? 'font-bold text-[#5532f0]' : 'font-medium'}>
                    {b.name}
                  </span>
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  {b.count}
                </span>
              </label>
            );
          })}
        </div>
      </FilterSection>

      {/* Connectivity Facet ("Ket noi") */}
      <FilterSection title="Connectivity" defaultOpen={false}>
        <div className="space-y-1">
          {CONNECTION_OPTIONS.map((opt) => {
            const active = connection === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => update({ connection: opt.value, page: '' })}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  active
                    ? 'bg-indigo-50 font-bold text-[#5532f0]'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{opt.label}</span>
                {active && <span>✓</span>}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Price Range Facet ("Gia") */}
      <FilterSection title="Price Range (USD)" defaultOpen>
        <div className="space-y-1">
          {PRICE_PRESETS.map((preset) => {
            const active = activePricePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  update({ minPrice: preset.min, maxPrice: preset.max, page: '' })
                }
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  active
                    ? 'bg-indigo-50 font-bold text-[#5532f0]'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{preset.label}</span>
                {active && <span>✓</span>}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {hasActiveFilter && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="mt-3 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
        >
          Clear All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Top AJAX Live Search Bar */}
      <div ref={searchBoxRef} className="relative flex gap-2.5">
        <div className="relative flex-1">
          <span
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400"
            aria-hidden="true"
          >
            <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
              <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.8" />
              <path
                d="M13.5 13.5L17 17"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>

          <input
            value={text}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setText(e.target.value);
              setDropdownOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search mice, Hall Effect keyboards, Artisan pads, ROG laptops, brands (e.g. 'Wooting', 'ATK', '8K')…"
            aria-label="Search products"
            aria-expanded={showSuggestions}
            aria-autocomplete="list"
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pr-9 pl-10 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-[#5532f0] focus:ring-2 focus:ring-[#5532f0]/20"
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
              className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3.5 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}

          {/* AJAX Live Autocomplete Suggestions Dropdown */}
          {showSuggestions && (
            <div
              role="listbox"
              className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-slate-200"
            >
              {suggestLoading ? (
                <div className="px-4 py-3 text-xs text-slate-500">
                  Searching catalog for “{trimmedText}”…
                </div>
              ) : suggestions.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500">
                  No matching gear for “{trimmedText}”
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
                            className={`flex w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left transition ${
                              highlighted ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200/70">
                              {img ? (
                                <img src={img} alt="" className="h-full w-full object-contain" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[9px] font-bold text-indigo-400">
                                  gear
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-slate-900">
                                <HighlightMatch text={item.name} keyword={trimmedText} />
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {item.brand && (
                                  <span className="font-semibold text-[#5532f0]">
                                    <HighlightMatch text={item.brand} keyword={trimmedText} /> ·{' '}
                                  </span>
                                )}
                                {item.subtitle || item.category}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 text-right">
                              <span className="text-sm font-extrabold text-slate-900">
                                {price != null ? money(price) : '—'}
                              </span>
                              {!inStock && (
                                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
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
                    className="flex w-full cursor-pointer items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs font-bold text-[#5532f0] hover:bg-indigo-50/60"
                  >
                    <span>View all catalog results for “{trimmedText}”</span>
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
          className="cursor-pointer rounded-2xl bg-[#5532f0] px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#4624e0]"
        >
          Search
        </button>
      </div>

      {/* =================================================================== */}
      {/* HOME SHOWCASE (Hero + "Main Categories" + "Best-Selling Gear")      */}
      {/* =================================================================== */}
      {showHomeShowcase && (
        <div className="mt-6 space-y-9">
          {/* Sleek Esports & Creator Gear Hero Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#120b38] via-[#1e1354] to-[#3b21b0] px-6 py-8 text-white shadow-md sm:px-10 sm:py-10">
            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-100 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Official Competitive Esports &amp; Creator Gear Store
              </span>
              <h1 className="mt-3.5 text-2xl font-extrabold tracking-tight sm:text-4xl">
                Aim Faster. Type Sharper. Build Without Bottlenecks.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-indigo-100/90 sm:text-base">
                Explore 70+ authentic studio-curated products from{' '}
                <strong className="font-semibold text-white">
                  Wooting, ATK, MCHOSE, Pulsar, IQUNIX, Lamzu, Artisan, Okamura &amp; ASUS ROG
                </strong>{' '}
                — true 8000Hz polling gear, Rapid Trigger Hall Effect keyboards, and OLED laptops.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => selectCategoryCard('Gaming Mice')}
                  className="cursor-pointer rounded-xl bg-white px-5 py-2.5 text-xs font-extrabold text-[#1e1354] shadow-xs transition hover:bg-indigo-50 sm:text-sm"
                >
                  Shop 8K Gaming Mice
                </button>
                <button
                  type="button"
                  onClick={() => selectCategoryCard('Keyboards')}
                  className="cursor-pointer rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20 sm:text-sm"
                >
                  Hall Effect Keyboards
                </button>
                <button
                  type="button"
                  onClick={() => selectCategoryCard('Laptops')}
                  className="cursor-pointer rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20 sm:text-sm"
                >
                  Creator &amp; ROG Laptops
                </button>
              </div>
            </div>

            {/* Subtle decorative grid glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl"
            />
          </div>

          {/* "Main Categories" Strip (Phong Cach Xanh Screenshot 4 aesthetic) */}
          <section aria-labelledby="main-categories-heading">
            <div className="flex items-center justify-between">
              <h2 id="main-categories-heading" className="text-xl font-extrabold text-slate-900">
                Main Categories
              </h2>
              <span className="text-xs font-medium text-slate-500">
                7 Categories · 10 Curated Models Each
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {SHOWCASE_CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => selectCategoryCard(c.value)}
                  className="group flex cursor-pointer flex-col items-center rounded-2xl bg-white px-3 py-5 text-center shadow-2xs ring-1 ring-slate-200/75 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-[#5532f0]/50"
                >
                  <div className="flex h-16 w-16 items-center justify-center transition duration-200 group-hover:scale-108">
                    <CategoryIcon category={c.value} className="h-15 w-15" />
                  </div>
                  <span className="mt-3 text-xs font-bold text-slate-900 group-hover:text-[#5532f0]">
                    {c.label}
                  </span>
                  <span className="mt-0.5 text-[10px] text-slate-400">{c.tagline}</span>
                </button>
              ))}
            </div>
          </section>

          {/* "Best-Selling Gear" Spotlight ("Gear ban chay" Screenshot 4) */}
          {featuredGear.length > 0 && (
            <section aria-labelledby="bestselling-heading">
              <div className="flex items-center justify-between">
                <h2 id="bestselling-heading" className="text-xl font-extrabold text-slate-900">
                  Best-Selling Gear
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    catalogAnchorRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700 transition hover:text-[#5532f0]"
                >
                  <span>View all 70 products</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200/80 text-[11px]">
                    ›
                  </span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {featuredGear.slice(0, 8).map((item) => (
                  <ProductCard key={idOf(item)} product={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* FULL SPLIT CATALOG (Left Sidebar Filter + Right 4-Col Product Grid) */}
      {/* =================================================================== */}
      <div ref={catalogAnchorRef} className="mt-9 scroll-mt-20">
        {/* Top Toolbar: Filter Heading + Product Count + Active Chips + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs lg:hidden"
            >
              <span>Filters</span>
              {hasActiveFilter && (
                <span className="h-2 w-2 rounded-full bg-[#5532f0]" />
              )}
            </button>

            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              {category || 'All Gaming Gear & Laptops'}
            </h2>
            <span className="rounded-full bg-slate-200/75 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {loading ? '…' : `${result.totalItems} products`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="catalog-sort" className="text-xs font-semibold text-slate-500">
              Sort by:
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => update({ sort: e.target.value, page: '' })}
              aria-label="Sort products"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs outline-none transition focus:border-[#5532f0]"
            >
              <option value="featured">Featured</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
        </div>

        {/* Active Filter Pill Bar */}
        {hasActiveFilter && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {q && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]">
                Search: “{q}”
                <button
                  type="button"
                  onClick={() => {
                    setText('');
                    update({ q: '', page: '' });
                  }}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            )}
            {category && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]">
                Category: {category}
                <button
                  type="button"
                  onClick={() => update({ category: '', page: '' })}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            )}
            {selectedBrands.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]"
              >
                Brand: {b}
                <button
                  type="button"
                  onClick={() => toggleBrand(b)}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            ))}
            {inStockOnly && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                In Stock Only
                <button
                  type="button"
                  onClick={() => update({ inStock: '', page: '' })}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            )}
            {connection && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]">
                Connection: {connection}
                <button
                  type="button"
                  onClick={() => update({ connection: '', page: '' })}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            )}
            {(minPriceParam || maxPriceParam) && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]">
                Price:{' '}
                {PRICE_PRESETS.find((p) => p.id === activePricePreset)?.label ??
                  `$${minPriceParam || 0}–$${maxPriceParam || '∞'}`}
                <button
                  type="button"
                  onClick={() => update({ minPrice: '', maxPrice: '', page: '' })}
                  className="cursor-pointer font-bold hover:text-rose-600"
                >
                  ✕
                </button>
              </span>
            )}
          </div>
        )}

        {/* Mobile Collapsible Filter Drawer */}
        {mobileFiltersOpen && <div className="mb-5 lg:hidden">{filterSidebarContent}</div>}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Desktop Sticky Filter Sidebar (Phong Cach Xanh left column) */}
          <aside className="hidden w-64 shrink-0 lg:sticky lg:top-20 lg:block">
            {filterSidebarContent}
          </aside>

          {/* Right Product Grid */}
          <div className="min-w-0 flex-1">
            {result.error && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {result.error}
              </div>
            )}

            {loading && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div
                    key={n}
                    className="animate-pulse rounded-2xl bg-white p-4 ring-1 ring-slate-200/80"
                  >
                    <div className="aspect-square rounded-xl bg-slate-100" />
                    <div className="mt-3 h-3 w-1/3 rounded bg-slate-200" />
                    <div className="mt-2 h-4 w-3/4 rounded bg-slate-200" />
                    <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                    <div className="mt-3 h-4 w-1/2 rounded bg-slate-200" />
                  </div>
                ))}
              </div>
            )}

            {!loading && !result.error && result.items.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <p className="text-base font-bold text-slate-900">No matching gear found</p>
                <p className="mt-1 text-sm text-slate-500">
                  Try toggling off “In Stock Only”, adjusting price range, or clearing brand filters.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-4 cursor-pointer rounded-xl bg-[#5532f0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4624e0]"
                >
                  Reset all filters
                </button>
              </div>
            )}

            {!loading && result.items.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {result.items.map((p) => (
                  <ProductCard key={idOf(p)} product={p} />
                ))}
              </div>
            )}

            {/* Numbered Pagination */}
            {!loading && result.totalPages > 1 && (
              <nav
                className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    update({ page: String(page - 1) });
                    catalogAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#5532f0] hover:text-[#5532f0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Previous
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      update({ page: String(num) });
                      catalogAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    aria-current={num === page ? 'page' : undefined}
                    className={`h-8 w-8 cursor-pointer rounded-xl text-xs font-extrabold transition ${
                      num === page
                        ? 'bg-[#5532f0] text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:text-[#5532f0]'
                    }`}
                  >
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={page >= result.totalPages}
                  onClick={() => {
                    update({ page: String(page + 1) });
                    catalogAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#5532f0] hover:text-[#5532f0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next →
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
