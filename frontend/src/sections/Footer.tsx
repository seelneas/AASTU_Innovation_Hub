import type { MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Phone, MapPin, ExternalLink } from "lucide-react";
import { scrollPageToTop, scrollToLandingSection } from "@/lib/landingNav";
import { cn } from "@/lib/utils";

type FooterLinkItem =
  | { label: string; type: "landing"; sectionId: string }
  | { label: string; type: "route"; to: string }
  | { label: string; type: "external"; href: string };

const footerLinks: Record<string, FooterLinkItem[]> = {
  Platform: [
    { label: "Home", type: "landing", sectionId: "hero" },
    { label: "Projects", type: "route", to: "/projects" },
    { label: "Programs", type: "landing", sectionId: "programs" },
    { label: "About Us", type: "landing", sectionId: "metrics" },
  ],
  Resources: [
    { label: "Innovator Guide", type: "route", to: "/guide/innovator" },
    { label: "Terms of Service", type: "route", to: "/legal/terms-of-service" },
    { label: "Profit Share Agreement", type: "route", to: "/legal/profit-share-agreement" },
  ],
  AASTU: [
    { label: "Official Website", type: "external", href: "https://www.aastu.edu.et/" },
    { label: "About AASTU", type: "external", href: "https://www.aastu.edu.et/about-us/" },
    { label: "Facebook", type: "external", href: "https://www.facebook.com/aastu.edu.et" },
    {
      label: "LinkedIn",
      type: "external",
      href: "https://www.linkedin.com/school/addis-ababa-science-and-technology-university/",
    },
    { label: "Telegram", type: "external", href: "https://t.me/pir2011" },
  ],
};

function FooterNavItem({ item }: { item: FooterLinkItem }) {
  const navigate = useNavigate();
  const location = useLocation();
  const className =
    "text-muted-foreground/70 text-sm hover:text-primary hover:opacity-100 transition-colors inline-flex items-center gap-1";

  if (item.type === "external") {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
        {item.label}
        <ExternalLink size={12} className="opacity-60" aria-hidden />
      </a>
    );
  }

  if (item.type === "route") {
    return (
      <Link
        to={item.to}
        className={className}
        onClick={() => {
          if (location.pathname === item.to) scrollPageToTop("smooth");
        }}
      >
        {item.label}
      </Link>
    );
  }

  const goToSection = (e: MouseEvent) => {
    e.preventDefault();
    if (location.pathname === "/") {
      scrollToLandingSection(item.sectionId);
      window.history.replaceState(null, "", `/#${item.sectionId}`);
      return;
    }
    navigate(`/#${item.sectionId}`);
  };

  return (
    <a href={`/#${item.sectionId}`} onClick={goToSection} className={className}>
      {item.label}
    </a>
  );
}

type FooterProps = {
  /** Hide the large “Ready to build…” CTA block (e.g. investors / apply pages). */
  hideCta?: boolean;
};

export default function Footer({ hideCta = false }: FooterProps) {
  return (
    <footer className={cn('bg-popover pb-10 px-6 lg:px-12', hideCta ? 'pt-12' : 'pt-20')}>
      <div className="max-w-7xl mx-auto">
        {!hideCta && (
          <div className="text-center pb-16 mb-12 border-b border-border/50">
            <h2 className="font-display text-3xl lg:text-4xl text-foreground mb-6">
              Ready to build something extraordinary?
            </h2>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register"
                className="inline-block bg-primary text-primary-foreground font-semibold px-8 py-3.5 rounded-lg hover:scale-[1.02] transition-transform text-lg"
              >
                Start Your Application
              </Link>
              <Link
                to="/investors"
                className="inline-block border border-primary text-primary font-semibold px-8 py-3.5 rounded-lg hover:bg-primary/10 transition-all text-lg"
              >
                For Investors
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-[2px] mb-4">
                {category}
              </h3>
              <ul className="space-y-3">
                {links.map((item) => (
                  <li key={item.label}>
                    <FooterNavItem item={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-[2px] mb-4">
              Contact
            </h3>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-muted-foreground/70 text-sm">
                <Mail size={14} className="text-primary" />
                innovation@aastu.edu.et
              </li>
              <li className="flex items-center gap-2 text-muted-foreground/70 text-sm">
                <Phone size={14} className="text-primary" />
                +251 111 234 567
              </li>
              <li className="flex items-start gap-2 text-muted-foreground/70 text-sm">
                <MapPin size={14} className="text-primary flex-shrink-0 mt-0.5" />
                Addis Ababa, Ethiopia
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between pt-8 border-t border-border/50 gap-4">
          <p className="text-muted-foreground/50 text-xs">
            &copy; 2025 AASTU Innovation Hub. All rights reserved.
          </p>
          <div className="flex flex-wrap justify-center sm:justify-end gap-x-4 gap-y-1 text-muted-foreground/50 text-xs">
            <Link to="/legal/terms-of-service" className="hover:text-foreground transition-colors">
              Terms of Service
            </Link>
            <span>&middot;</span>
            <Link to="/legal/profit-share-agreement" className="hover:text-foreground transition-colors">
              Profit Share Agreement
            </Link>
            <span>&middot;</span>
            <Link to="/legal/terms-of-service#privacy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
