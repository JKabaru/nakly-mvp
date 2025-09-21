import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { Toaster } from '@/components/ui/toaster';
import { AppProvider } from '@/components/providers/app-provider';
import { Navigation } from '@/components/navigation';
import { dark } from '@clerk/themes';

import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Nakly - LLM Backtesting Platform',
  description: 'Model-agnostic platform for evaluating Large Language Models on macroeconomic forecasting',
  keywords: ['LLM', 'backtesting', 'economics', 'forecasting', 'AI', 'machine learning'],
  authors: [{ name: 'Nakly Team' }],
  openGraph: {
    title: 'Nakly - LLM Backtesting Platform',
    description: 'Evaluate LLM performance on economic forecasting with rigorous backtesting',
    type: 'website',
    locale: 'en_US',
  },
  robots: {
    index: true,
    follow: true,
  },
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider
      appearance={{
        baseTheme: dark,
        variables: {
          colorPrimary: '#c0c0c0',
          colorText: '#e4e4e7',
          colorBackground: '#0a0a0b',
          colorInputBackground: '#18181b',
          colorInputText: '#e4e4e7',
          borderRadius: '0.5rem',
        },
        elements: {
          formButtonPrimary:
            'bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-200 shadow-lg hover:shadow-primary/20',
          card:
            'bg-gradient-card border border-gothic-800 rounded-lg shadow-lg backdrop-blur-sm',
          headerTitle:
            'text-gradient font-bold text-2xl',
          headerSubtitle:
            'text-gothic-400',
          socialButtonsBlockButton:
            'border-gothic-700 hover:border-primary/50 hover:bg-gothic-800/50 transition-all duration-200',
          formFieldInput:
            'input-gothic bg-gothic-900/50 border-gothic-700 focus:border-primary focus:ring-primary/50',
          footerActionLink:
            'text-primary hover:text-primary/80 transition-colors duration-200',
        },
        layout: {
          socialButtonsPlacement: 'bottom' as const,
          socialButtonsVariant: 'blockButton' as const,
          logoPlacement: 'inside' as const,
        },
      }}
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
    >
      <html lang="en" className="dark" suppressHydrationWarning>
        <head>
          <link rel="icon" href="/favicon.ico" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
          <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
          <meta name="theme-color" content="#0a0a0b" />
        </head>
        <body className={`${inter.className} min-h-screen bg-gradient-gothic`}>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
            <AppProvider>
              <div className="flex min-h-screen">
                <Navigation />
                <main className="flex-1 flex flex-col">
                  <div className="flex-1 container mx-auto px-4 py-6">
                    {children}
                  </div>
                </main>
              </div>
              <Toaster />
            </AppProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}