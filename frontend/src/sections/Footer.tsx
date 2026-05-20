import { Link } from "react-router-dom";
import { Mail, Phone, MapPin } from "lucide-react";

const footerLinks = {
  Platform: ["Home", "Projects", "Programs", "About Us"],
  Resources: [
    "Innovator Guide",
    "Coordinator Portal",
    "API Documentation",
    "Privacy Policy",
  ],
  Community: ["Discord Server", "LinkedIn", "Twitter/X", "Newsletter"],
};

export default function Footer() {
  return (
    <footer className="bg-popover pt-20 pb-10 px-6 lg:px-12">
      <div className="max-w-7xl mx-auto">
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
              to="/apply-as-investor"
              className="inline-block border border-primary text-primary font-semibold px-8 py-3.5 rounded-lg hover:bg-primary/10 transition-all text-lg"
            >
              Apply as Investor
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="text-muted-foreground text-sm font-semibold uppercase tracking-[2px] mb-4">
                {category}
              </h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-muted-foreground/70 text-sm hover:text-primary hover:opacity-100 transition-colors"
                    >
                      {link}
                    </a>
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
          <div className="flex gap-4 text-muted-foreground/50 text-xs">
            <a href="#" className="hover:text-foreground transition-colors">
              Terms of Service
            </a>
            <span>&middot;</span>
            <a href="#" className="hover:text-foreground transition-colors">
              Privacy Policy
            </a>
            <span>&middot;</span>
            <a href="#" className="hover:text-foreground transition-colors">
              Cookie Policy
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
