'use client';
import { ThemeProvider } from 'next-themes';
import { useEffect } from 'react';
import { setSignedInHint } from '@/lib/api/reauth-fetch';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PiiRevealProvider } from '@/features/pii/reveal-provider';
import { RevealBanner } from '@/features/pii/reveal-banner';

export function Providers({ children, signedIn }: { children: React.ReactNode; signedIn: boolean }) {
  useEffect(() => setSignedInHint(signedIn), [signedIn]);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={200}>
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
