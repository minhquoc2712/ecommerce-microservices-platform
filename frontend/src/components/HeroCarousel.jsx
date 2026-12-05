import { useState } from 'react';
import { useTranslation } from '../lib/preferences';

const slides = [
  { image: 'hero-esports-mice.jpg', category: 'Gaming Mice', brand: 'Lamzu', title: 'Maya X', subtitle: 'Explore lightweight wireless mice for competitive play.', action: 'Shop gaming mice' },
  { image: 'hero-desk-setup.jpg', category: 'Keyboards', brand: 'Wooting · IQUNIX', title: 'The keyboard collection', subtitle: 'Find your layout, from compact mechanical boards to Hall Effect switches.', action: 'Shop keyboards' },
  { image: 'hero-creator-laptop.jpg', category: 'Laptops', brand: 'ASUS ROG', title: 'Zephyrus', subtitle: 'Explore high-refresh laptops for work and play.', action: 'Shop laptops' },
];
export default function HeroCarousel({ onSelectCategory }) {
  const t = useTranslation();
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  return <section className="gear-hero" aria-label={t('Featured collections')}>
    <img className="hero-photo" key={slide.image} src={'/cdn/hero/' + slide.image} alt="" fetchPriority="high"/>
    <div className="hero-inner">
      <div className="hero-copy" aria-live="polite">
        <p className="hero-brand">{slide.brand}</p><h1>{t(slide.title)}</h1>
        <p>{t(slide.subtitle)}</p>
        <button className="hero-shop" type="button" onClick={() => onSelectCategory(slide.category)}>{t(slide.action)} <span aria-hidden="true">↗︎</span></button>
      </div>
      <div className="hero-controls">
        <button aria-label={t('Previous slide')} onClick={() => setIndex((index + slides.length - 1) % slides.length)}>←</button>
        <span>{String(index + 1).padStart(2, '0')} / 03</span>
        <button aria-label={t('Next slide')} onClick={() => setIndex((index + 1) % slides.length)}>→</button>
      </div>
    </div>
  </section>;
}
