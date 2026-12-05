import { Link } from 'react-router-dom';
import { useTranslation } from '../lib/preferences';
import EcomutLogo from './EcomutLogo';

const campus = 'Trường Đại học Bách khoa, 268 Lý Thường Kiệt, Thành phố Hồ Chí Minh, Việt Nam';
const query = encodeURIComponent(campus);
export default function StoreFooter() {
  const t = useTranslation();
  return <footer className="store-footer"><div className="footer-inner">
    <div className="footer-info">
      <Link to="/" aria-label={t('ecomut home')}><EcomutLogo theme="dark"/></Link>
      <p>{t('Group 4 · HCMUT Software Engineering Project')}</p>
      <p>
        {t('Warranty & Consultation Hotline')}:{' '}
        <a href="tel:19006868" style={{ fontWeight: 700, color: '#fff' }}>1900 6868</a>
        {' · '}
        <a href="tel:02838647256" style={{ color: '#e2e8f0' }}>028 3864 7256</a>
      </p>
      <nav aria-label={t('Store links')}>
        <Link to="/orders">{t('Track an order')}</Link><Link to="/cart">{t('Cart')}</Link><a href="/#/admin">{t('Admin portal')}</a>
      </nav>
    </div>
    <div className="campus-info"><h2>{t('Project campus')}</h2>
      <strong>{t('Ho Chi Minh City University of Technology')}</strong>
      <address>{t('268 Lý Thường Kiệt, Diên Hồng Ward, Ho Chi Minh City')}</address>
      <a href={'https://www.google.com/maps/search/?api=1&query=' + query} target="_blank" rel="noreferrer">{t('Open in Google Maps')} ↗</a>
    </div>
    <iframe title={t('Map of the Lý Thường Kiệt campus')} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
      src={'https://maps.google.com/maps?q=' + query + '&z=16&output=embed'} />
    <p className="copyright">Copyright © 2026 ecomut</p>
  </div></footer>;
}
