import { useEffect, useState } from 'react';

const HERO_SLIDES = [
  {
    id: 1,
    image: '/images/hero/hero-desk-setup.jpg',
    badge: 'Official Competitive Esports & Creator Gear Store',
    title: 'Aim Faster. Type Sharper.\nBuild Without Bottlenecks.',
    subtitle:
      'Explore 70+ authentic studio-curated products from Wooting, ATK, MCHOSE, Pulsar, IQUNIX, Lamzu, Artisan & ASUS ROG — true 8000Hz polling gear and Rapid Trigger keyboards.',
    primaryCta: { label: 'Shop 8K Gaming Mice', category: 'Gaming Mice' },
    secondaryCta: { label: 'Hall Effect Keyboards', category: 'Keyboards' },
    align: 'left',
  },
  {
    id: 2,
    image: '/images/hero/hero-esports-mice.jpg',
    badge: 'Flagship Drop · 35g–49g Ultralight 8000Hz Wireless',
    title: 'Lamzu Maya X & Pro\nEsports Wireless Mice',
    subtitle:
      'Engineered with PAW3950 sensors, optical micro-switches, and zero-lag 8K dongles for pixel-accurate competitive flick shots.',
    primaryCta: { label: 'Explore Gaming Mice', category: 'Gaming Mice' },
    secondaryCta: { label: 'Esports Mousepads', category: 'Mousepads' },
    align: 'left',
  },
  {
    id: 3,
    image: '/images/hero/hero-creator-laptop.jpg',
    badge: 'Creator & Pro Battlestation · OLED 240Hz · RTX 50',
    title: 'ASUS ROG Zephyrus &\nStudio Audio Gear',
    subtitle:
      'Pair high-refresh OLED creator laptops with tri-mode esports headsets and dynamic lumbar ergonomic chairs built for all-day focus.',
    primaryCta: { label: 'Creator & ROG Laptops', category: 'Laptops' },
    secondaryCta: { label: 'Ergonomic Chairs', category: 'Ergonomic Chairs' },
    align: 'left',
  },
];

export default function HeroCarousel({ onSelectCategory }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const slide = HERO_SLIDES[index];

  const goPrev = () => setIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const goNext = () => setIndex((prev) => (prev + 1) % HERO_SLIDES.length);

  return (
    <section
      aria-label="Featured Gaming Gear Showcase"
      className="group relative w-full overflow-hidden bg-[#0e0926]"
    >
      {/* Background images with smooth crossfade */}
      <div className="relative min-h-[380px] w-full sm:min-h-[440px] lg:min-h-[490px]">
        {HERO_SLIDES.map((s, i) => (
          <img
            key={s.id}
            src={s.image}
            alt={s.title.replace('\n', ' ')}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
              i === index ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          />
        ))}

        {/* Editorial dark-indigo directional vignette for crisp readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0d0824]/92 via-[#150e3c]/68 to-[#120b38]/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0d0824]/75 to-transparent"
        />

        {/* Slide Copy & CTAs */}
        <div className="relative z-10 mx-auto flex min-h-[380px] max-w-7xl items-center px-5 py-12 sm:min-h-[440px] sm:px-8 lg:min-h-[490px]">
          <div className="max-w-2xl text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-3.5 py-1 text-xs font-semibold tracking-wide text-indigo-100 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {slide.badge}
            </span>

            <h1 className="mt-4 whitespace-pre-line text-3xl font-black tracking-tight text-white drop-shadow-xs sm:text-5xl sm:leading-[1.1]">
              {slide.title}
            </h1>

            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-slate-200/95 sm:text-base">
              {slide.subtitle}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onSelectCategory(slide.primaryCta.category)}
                className="cursor-pointer rounded-xl bg-[#5532f0] px-6 py-3 text-xs font-extrabold text-white shadow-lg shadow-[#5532f0]/30 transition hover:bg-[#4624e0] sm:text-sm"
              >
                {slide.primaryCta.label}
              </button>
              <button
                type="button"
                onClick={() => onSelectCategory(slide.secondaryCta.category)}
                className="cursor-pointer rounded-xl border border-white/30 bg-white/12 px-5 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/22 sm:text-sm"
              >
                {slide.secondaryCta.label}
              </button>
            </div>
          </div>
        </div>

        {/* Left / Right Arrows (visible on hover) */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={goPrev}
          className="absolute top-1/2 left-4 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-slate-950/45 text-white backdrop-blur-md transition hover:bg-white hover:text-slate-950 sm:flex sm:opacity-0 sm:group-hover:opacity-100"
        >
          ‹
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={goNext}
          className="absolute top-1/2 right-4 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-slate-950/45 text-white backdrop-blur-md transition hover:bg-white hover:text-slate-950 sm:flex sm:opacity-0 sm:group-hover:opacity-100"
        >
          ›
        </button>

        {/* Bottom-Right Phong Cach Xanh Numbered Pill Controls + Pause/Play */}
        <div className="absolute right-5 bottom-5 z-20 flex items-center gap-2 sm:right-8 sm:bottom-6">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/55 px-2.5 py-1.5 backdrop-blur-md">
            {HERO_SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${s.id}`}
                onClick={() => setIndex(i)}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition ${
                  i === index
                    ? 'bg-white text-[#1e1354] ring-2 ring-[#7c5cff]'
                    : 'text-white/80 hover:bg-white/15 hover:text-white'
                }`}
              >
                {s.id}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
            title={paused ? 'Play slideshow' : 'Pause slideshow'}
            onClick={() => setPaused((p) => !p)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-slate-950/55 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white hover:text-[#1e1354]"
          >
            {paused ? '▶' : '❚❚'}
          </button>
        </div>
      </div>
    </section>
  );
}
