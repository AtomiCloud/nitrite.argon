'use client';
import { ThemeProvider } from 'next-themes';
import { useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PiiRevealProvider } from '@/features/pii/reveal-provider';
import { RevealBanner } from '@/features/pii/reveal-banner';

/** Persist refreshed Logto tokens once per full page load (see /api/auth/keepalive). */
function KeepAlive() {
  useEffect(() => {
    fetch('/api/auth/keepalive', { method: 'POST' }).catch(() => undefined);
  }, []);
  return null;
}

export function Providers({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={200}>
        {signedIn ? <KeepAlive /> : null}
        {/* staff-only reveals of masked personal data: in-memory, dropped on navigation or expiry */}
        <PiiRevealProvider>
          {children}
          {signedIn ? <RevealBanner /> : null}
        </PiiRevealProvider>
        <Toaster closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
