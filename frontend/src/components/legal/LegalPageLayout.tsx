import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import LandingNavbar from '@/components/LandingNavbar';
import Footer from '@/sections/Footer';

export function LegalPageLayout({
  title,
  subtitle,
  lastUpdated,
  children,
}: {
  title: string;
  subtitle?: string;
  lastUpdated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />
      <main className="pt-[72px]">
        <div className="max-w-3xl mx-auto px-6 py-12 lg:py-16">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-8"
          >
            <ArrowLeft size={16} />
            Back to home
          </Link>

          <header className="mb-10 pb-8 border-b border-border">
            <p className="text-primary text-xs font-semibold uppercase tracking-[3px] mb-3">
              AASTU Innovation &amp; Incubation Center
            </p>
            <h1 className="font-display text-3xl lg:text-4xl text-foreground mb-3">{title}</h1>
            {subtitle && <p className="text-muted-foreground text-base leading-relaxed">{subtitle}</p>}
            <p className="text-muted-foreground/70 text-sm mt-4">Last updated: {lastUpdated}</p>
          </header>

          <article className="legal-prose space-y-8 text-foreground/90">{children}</article>

          <div className="mt-12 pt-8 border-t border-border flex flex-wrap gap-4 text-sm">
            <Link to="/guide/innovator" className="text-primary hover:underline">
              Innovator Guide
            </Link>
            <Link to="/legal/terms-of-service" className="text-primary hover:underline">
              Terms of Service
            </Link>
            <Link to="/legal/profit-share-agreement" className="text-primary hover:underline">
              Profit Share Agreement
            </Link>
            <Link to="/register" className="text-muted-foreground hover:text-foreground">
              Create account
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-xl font-bold text-foreground mb-3">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}
