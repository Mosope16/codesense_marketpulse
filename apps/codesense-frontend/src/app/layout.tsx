import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import AppSidebar from '@/components/AppSidebar';
import AppHeader from '@/components/AppHeader';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CodeSense - AI Code Review Platform',
  description: 'Real-time AI-powered code reviews for GitHub pull requests',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <AppSidebar />
        <div className="min-w-0 flex-1 pl-16 md:pl-60">
          <AppHeader />
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}