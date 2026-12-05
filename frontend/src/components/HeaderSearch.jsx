import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listProducts } from '../api/shop';
import { idOf, minPrice, money, thumb } from '../lib/format';
import { useTranslation } from '../lib/preferences';
import { categoryForSearch } from '../lib/categories';

export default function HeaderSearch({ initial = '' }) {
  const t = useTranslation();
  const navigate = useNavigate();
  const box = useRef(null);
  const input = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState({ term: '', items: [] });
  const term = value.trim();
  const category = categoryForSearch(term);
  useEffect(() => {
    if (!term || !open) return;
    let live = true;
    const timer = setTimeout(() => {
      listProducts({ ...(category ? { category } : { q: term }), limit: 5 }).then(data => {
        if (live) setResult({ term, items: data.items });
      }).catch(() => { if (live) setResult({ term, items: [] }); });
    }, 180);
    return () => { live = false; clearTimeout(timer); };
  }, [term, category, open]);
  const show = open && Boolean(term);
  const items = term === result.term ? result.items : [];
  function go(path) {
    setOpen(false);
    navigate(path);
    window.scrollTo(0, 0);
  }
  function searchAll() {
    const params = new URLSearchParams(category ? { category } : term ? { q: term } : {});
    go(params.size ? '/?' + params : '/');
  }
  function submit(event) {
    event.preventDefault();
    if (show && items[active]) go('/products/' + idOf(items[active]));
    else searchAll();
  }
  return <form ref={box} role="search" className={expanded ? "header-search expanded" : "header-search"} onSubmit={submit} onBlur={e => { if (!box.current?.contains(e.relatedTarget)) { setOpen(false); setExpanded(false); } }}>
    <button type="button" className="search-trigger" aria-label={t('Search products')} onClick={() => {
      if (term && (expanded || window.getComputedStyle(input.current).display !== 'none')) {
        box.current.requestSubmit();
        return;
      }
      setExpanded(true);
      requestAnimationFrame(() => input.current?.focus());
    }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.8 4.8"/></svg></button>
    <input ref={input} type="search" maxLength={100} role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={show ? 'gear-suggestions' : undefined}
      aria-activedescendant={show && items[active] ? 'gear-option-' + active : undefined}
      aria-label={t('Search products')} placeholder={t('Search mice, keyboards…')} value={value}
      onFocus={() => setOpen(true)} onChange={e => { setValue(e.target.value); setActive(-1); setOpen(true); }}
      onKeyDown={e => {
        if (e.key === 'Escape') { setOpen(false); setExpanded(false); box.current?.querySelector('button')?.focus(); }
        if (items.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault(); setOpen(true);
          setActive(i => e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1));
        }
      }} />
    {show && <div className="search-panel">
      <ul id="gear-suggestions" role="listbox" aria-label={t('Search suggestions')}>
        {items.map((item, i) => <li key={idOf(item)} id={'gear-option-' + i} role="option" aria-selected={active === i}
          onMouseDown={e => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => go('/products/' + idOf(item))}>
          {thumb(item) && <img src={thumb(item)} alt="" />}<strong>{item.name}</strong><span>{money(minPrice(item))}</span>
        </li>)}
      </ul>
      <button type="button" className="all-results" onClick={searchAll}>{t('See all results')} →</button>
    </div>}
  </form>;
}
