import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, Menu, X } from 'lucide-react';
import { BRAND_PUBLIC_CONFIG } from '../../data/brandPublicConfig';
import { eventBus, useEventBus } from '../../lib/eventBus';
import { DualToneToggle } from './DualToneToggle';
import { NAV_ITEMS } from './labels';

export function StorefrontHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { events } = useEventBus();

  return (
    <header className="sticky top-0 z-40 border-b border-cloudBorder bg-ricePaper/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand Identity: Full Black Logo + Vermilion Seal */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
          aria-label={BRAND_PUBLIC_CONFIG.brandName}
        >
          <img
            src={BRAND_PUBLIC_CONFIG.assets.logoFullBlack}
            alt={BRAND_PUBLIC_CONFIG.brandName}
            width={2582}
            height={1592}
            decoding="async"
            className="h-9 w-auto object-contain transition-opacity group-hover:opacity-85 sm:h-10"
          />
          <span className="hidden h-7 w-px bg-cloudBorder sm:block" aria-hidden="true" />
          <div
            className="hidden items-center gap-1.5 sm:flex"
            title="Ấn triện nghệ nhân Thiên Đức"
          >
            <img
              src={BRAND_PUBLIC_CONFIG.assets.sealPrinted}
              alt="Ấn triện nghệ nhân Thiên Đức"
              width={740}
              height={705}
              decoding="async"
              className="h-7 w-7 rounded-sm object-contain opacity-95"
            />
            <span className="font-serif text-[13px] font-semibold leading-none tracking-wide text-crimsonAccent">
              Triện: {BRAND_PUBLIC_CONFIG.sealText}
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-1 xl:flex"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `relative rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                  isActive
                    ? 'text-crimsonAccent'
                    : 'text-ink/80 hover:bg-parchment/25 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 -bottom-[11px] h-[2px] rounded-full bg-sealVermilion"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right Controls: Dual-Tone + Event Inspector + Mobile Toggle */}
        <div className="flex items-center gap-2">
          <DualToneToggle variant="compact" />

          <button
            type="button"
            onClick={() => eventBus.openInspector()}
            title="Mở Live Event Inspector (Zero-PII)"
            aria-label={`Mở Live Event Inspector (${events.length} sự kiện)`}
            className="inline-flex items-center gap-1.5 rounded-full border border-cloudBorder bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-sealVermilion hover:text-sealVermilion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion"
          >
            <Activity className="h-3.5 w-3.5 text-sealVermilion" aria-hidden="true" />
            <span className="hidden md:inline">Inspector</span>
            <span className="inline-flex min-w-[1.2rem] items-center justify-center rounded-full bg-ink px-1 py-0.5 text-[10px] leading-none text-ricePaper">
              {events.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-cloudBorder bg-white/80 text-ink transition hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion xl:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="border-t border-cloudBorder bg-ricePaper px-4 py-3 xl:hidden"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-1.5 sm:grid-cols-3">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl border px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sealVermilion ${
                    isActive
                      ? 'border-sealVermilion/40 bg-sealVermilion/10 text-crimsonAccent'
                      : 'border-cloudBorder bg-white/70 text-ink/85 hover:border-ink/30'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
