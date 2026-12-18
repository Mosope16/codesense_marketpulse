'use client';

import { DiffViewer } from '@/components/DiffViewer';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">CodeSense</h1>
          <nav className="flex items-center gap-4 text-sm text-muted-foreground">
            <a href="/install" className="hover:text-foreground transition-colors">Install</a>
            <a href="/settings/rules" className="hover:text-foreground transition-colors">Settings</a>
            <a href="/analytics" className="hover:text-foreground transition-colors">Analytics</a>
          </nav>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <DiffViewer />
      </main>
    </div>
  );
}