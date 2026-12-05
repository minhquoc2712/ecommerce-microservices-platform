import { useTranslation } from '../lib/preferences';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listBrands, listCategories, listProducts } from '../api/shop';
import { CategoryIcon } from '../components/CategoryIcons';
import HeroCarousel from '../components/HeroCarousel';
import ProductCard from '../components/ProductCard';
import { idOf, listOf, money } from '../lib/format';

const SHOWCASE_CATEGORIES = [
  {
    value: 'Gaming Mice',
    label: 'Gaming Mice',
  },
  {
    value: 'Keyboards',
    label: 'HE & Mech Keyboards',
  },
  {
    value: 'Mousepads',
    label: 'Esports Mousepads',
  },
  {
    value: 'Mouse Accessories',
    label: 'Mouse Accessories',
  },
  {
    value: 'Headsets',
    label: 'Gaming Headsets',
  },
  {
    value: 'Ergonomic Chairs',
    label: 'Ergonomic Chairs',
  },
  {
    value: 'Laptops',
    label: 'Creator & ROG Laptops',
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

function priceRange(min, max, t) {
  if (!min && !max) return t('All Prices');
  if (!min) return t('Up to {price}', { price: money(max) });
  if (!max) return t('From {price}', { price: money(min) });
  return money(min) + ' – ' + money(max);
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
  const t = useTranslation();
  const [params, setParams] = useSearchParams();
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

  const [categories, setCategories] = useState(SHOWCASE_CATEGORIES.map((c) => c.value));
  const [brands, setBrands] = useState([]);
  const [bestSellers, setBestSellers] = useState(null);
  const [rankingFailed, setRankingFailed] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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

    listProducts({ sort: 'best_selling', page: 1, limit: 8 })
      .then((res) => {
        if (!alive) return;
        setBestSellers(listOf(res));
      })
      .catch(() => { if (alive) setRankingFailed(true); });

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
  const hasActiveFilter = Boolean(
    q || category || brandParam || connection || inStockOnly || minPriceParam || maxPriceParam
  );
  const showHomeShowcase = !hasActiveFilter && page === 1 && sort === 'featured';

  const update = (next) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
      else p.delete(k);
    });
    setParams(p);
  };

  const resetAllFilters = () => {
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

  const activePricePreset =
    PRICE_PRESETS.find((p) => p.min === minPriceParam && p.max === maxPriceParam)?.id ?? 'all';

  const pageNumbers = Array.from({ length: Math.max(1, result.totalPages) }, (_, i) => i + 1);

  const filterSidebarContent = (
    <div className="rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-slate-200/80">
      {/* In-Stock Toggle Card (Phong Cach Xanh "Con hang" pill switch) */}
      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3">
        <span className="text-[13px] font-bold text-slate-900">{t("In Stock Only")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={inStockOnly}
          aria-label={t("In Stock Only")}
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
      <FilterSection title={t("Product Category")} defaultOpen>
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
            <span>{t("All Categories")}</span>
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
                <span>{t(cat)}</span>
                {active && <span className="text-[10px] font-bold text-[#5532f0]">✓</span>}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Brand Multi-Select Facet ("Thuong hieu") */}
      <FilterSection title={t("Brand")} defaultOpen>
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
      <FilterSection title={t("Connectivity")} defaultOpen={false}>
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
                <span>{t(opt.label)}</span>
                {active && <span>✓</span>}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Price Range Facet ("Gia") */}
      <FilterSection title={t('Price range')} defaultOpen>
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
                <span>{priceRange(preset.min, preset.max, t)}</span>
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
          {t("Clear All Filters")}
        </button>
      )}
    </div>
  );

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Studio Gaming Gear Hero Carousel on Home */}
      {showHomeShowcase && <HeroCarousel onSelectCategory={selectCategoryCard} />}

      <div className="catalog-wrap mx-auto max-w-7xl px-4 py-6">
      {/* =================================================================== */}
      {/* HOME SHOWCASE ("Shop by category" + "Best sellers")             */}
      {/* =================================================================== */}
      {showHomeShowcase && (
        <div className="home-shelves">
          {/* "Shop by category" Strip (Phong Cach Xanh aesthetic) */}
          <section aria-labelledby="main-categories-heading">
            <div className="flex items-center justify-between">
              <h2 id="main-categories-heading" className="text-xl font-extrabold text-slate-900">
                {t("Shop by category")}
              </h2>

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
                    {t(c.label)}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* "Best sellers" Spotlight ("Gear ban chay" Screenshot 4) */}
          <section aria-labelledby="bestselling-heading">
              <div className="flex items-center justify-between">
                <h2 id="bestselling-heading" className="text-xl font-extrabold text-slate-900">
                  {t("Best sellers")}
                </h2>
                <button
                  type="button"
                  onClick={() => { update({ sort: 'best_selling', page: '' }); window.scrollTo(0, 0); }}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700 transition hover:text-[#5532f0]"
                >
                  <span>{t("View best sellers")}</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200/80 text-[11px]">
                    ›
                  </span>
                </button>
              </div>

              <div className={'mt-4 grid grid-cols-2 gap-3 ' + (bestSellers?.length === 3 ? 'md:grid-cols-3' : bestSellers?.length > 3 ? 'lg:grid-cols-4' : '')}>
                {rankingFailed && <p role="alert" className="text-sm text-slate-500">{t("Unable to load best sellers.")}</p>}
                {bestSellers?.length === 0 && <p className="text-sm text-slate-500">{t("Best sellers appear after the first delivered order.")}</p>}
                {bestSellers?.map((item) => (
                  <ProductCard key={idOf(item)} product={item} />
                ))}
              </div>
            </section>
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
              <span>{t("Filters")}</span>
              {hasActiveFilter && (
                <span className="h-2 w-2 rounded-full bg-[#5532f0]" />
              )}
            </button>

            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              {t(category || (sort === 'best_selling' ? 'Best sellers' : 'All Gaming Gear & Laptops'))}
            </h2>
            <span className="rounded-full bg-slate-200/75 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {loading ? '…' : t('{count} products', { count: result.totalItems })}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="catalog-sort" className="text-xs font-semibold text-slate-500">
              {t("Sort by:")}
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => update({ sort: e.target.value, page: '' })}
              aria-label={t("Sort products")}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs outline-none transition focus:border-[#5532f0]"
            >
              <option value="featured">{t("Featured")}</option>
              <option value="best_selling">{t("Best sellers")}</option>
              <option value="name_asc">{t("Name (A–Z)")}</option>
              <option value="price_asc">{t("Price: Low → High")}</option>
              <option value="price_desc">{t("Price: High → Low")}</option>
              <option value="rating_desc">{t("Highest Rated")}</option>
              <option value="newest">{t("Newest Arrivals")}</option>
            </select>
          </div>
        </div>

        {/* Active Filter Pill Bar */}
        {hasActiveFilter && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {q && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#5532f0]">
                {t("Search: “")}{q}”
                <button
                  type="button"
                  onClick={() => {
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
                {t("Category:")} {t(category)}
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
                {t("Brand:")} {b}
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
                {t("In Stock Only")}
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
                {t("Connection:")} {t(connection)}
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
                {t("Price:")}{' '}
                {priceRange(minPriceParam, maxPriceParam, t)}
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
                {t(result.error)}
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
                <p className="text-base font-bold text-slate-900">{t("No matching gear found")}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {t("Try toggling off “In Stock Only”, adjusting price range, or clearing brand filters.")}
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-4 cursor-pointer rounded-xl bg-[#5532f0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4624e0]"
                >
                  {t("Reset all filters")}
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
                aria-label={t("Pagination")}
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
                  {t("← Previous")}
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
                  {t("Next →")}
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
