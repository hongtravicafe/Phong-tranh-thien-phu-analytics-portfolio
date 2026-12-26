import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BRAND_PUBLIC_CONFIG } from '../data/brandPublicConfig';
import { eventBus } from '../lib/eventBus';
import { StorefrontFooter, StorefrontHeader } from '../features/storefront';
import { EventInspectorDrawer } from '../features/event-inspector';

export function Layout() {
  const location = useLocation();

  useEffect(() => {
    eventBus.track('page_view', {
      properties: {
        path: location.pathname,
        search: location.search || null,
      },
    });
  }, [location.pathname, location.search]);

  return (
    <div className="flex min-h-screen flex-col bg-ricePaper text-ink">
      <div className="bg-ink text-ricePaper">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-center text-[11px] font-medium tracking-wide sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-parchment" />
          <span>{BRAND_PUBLIC_CONFIG.bannerText}</span>
        </div>
      </div>

      <StorefrontHeader />

      <main className="flex-1">
        <div key={location.pathname} className="tp-page-enter">
          <Outlet />
        </div>
      </main>

      <StorefrontFooter />
      <EventInspectorDrawer />
    </div>
  );
}
