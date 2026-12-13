'use client';
import { ThemeProvider } from 'next-themes';
import { useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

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
        {children}
        <Toaster position="top-center" richColors closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
