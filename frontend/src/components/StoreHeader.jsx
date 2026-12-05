import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCart } from '../context/useCart';
import { useTranslation, useTheme } from '../lib/preferences';
import { categories } from '../lib/categories';
import { CategoryIcon } from './CategoryIcons';
import EcomutLogo from './EcomutLogo';
import Preferences from './Preferences';
import ProfileMenu from './ProfileMenu';
import HeaderSearch from './HeaderSearch';

function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const trigger = useRef(null);
  const t = useTranslation();
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    function outside(event) { if (!ref.current?.contains(event.target)) close(); }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return <div className="nav-category" ref={ref} onBlur={e => { if (!ref.current.contains(e.relatedTarget)) close(); }}
    onKeyDown={e => { if (e.key === 'Escape') { close(); trigger.current.focus(); } }}>
    <button ref={trigger} onClick={() => setOpen(!open)} type="button" aria-expanded={open} aria-controls="gear-categories">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2" y="2" width="6" height="6" rx="1.2"/><rect x="12" y="2" width="6" height="6" rx="1.2"/><rect x="2" y="12" width="6" height="6" rx="1.2"/><rect x="12" y="12" width="6" height="6" rx="1.2"/></svg>
      {t('Categories')} <span aria-hidden="true">⌄</span>
    </button>
    {open && <div id="gear-categories" className="category-panel">
      {categories.map(cat => <Link key={cat} to={'/?category=' + encodeURIComponent(cat)} onClick={close}><CategoryIcon category={cat} className="h-7 w-7"/>{t(cat)}</Link>)}
      <Link to="/?sort=best_selling" onClick={close}>{t('Best sellers')} →</Link>
    </div>}
  </div>;
}
export default function StoreHeader() {
  const { count } = useCart();
  const t = useTranslation();
  const theme = useTheme();
  const location = useLocation();
  const q = new URLSearchParams(location.search).get('q') || '';
  return <header className="store-header">
    <nav className="store-nav" aria-label={t('Main navigation')}>
      <Link className="nav-logo" to="/" aria-label={t('ecomut home')}><EcomutLogo theme={theme}/></Link>
      <CategoryMenu key={location.key}/>
      <HeaderSearch key={location.key + '-search'} initial={q}/>
      <div className="nav-account"><ProfileMenu /></div>
      <Link to="/cart" className="nav-cart" aria-label={t('Cart') + ' (' + count + ')'}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z" strokeLinejoin="round"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
        <span className="cart-word">{t('Cart')}</span><b>{count}</b>
      </Link>
      <Preferences />
    </nav>
  </header>;
}
