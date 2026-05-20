import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isLanding = location.pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 100);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
      setMobileOpen(false);
    }
  };

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-[100] h-[72px] flex items-center justify-between px-6 lg:px-12 transition-all duration-300 ${scrolled || !isLanding
            ? "bg-background/90 backdrop-blur-[12px] border-b border-border-subtle"
            : "bg-transparent"
          }`}
      >
        <Link to="/" className="flex items-center gap-2">
          <span className="font-display text-xl text-foreground tracking-tight">
            AASTU
          </span>
          <span className="text-muted-foreground text-xs uppercase tracking-[2px] font-inter font-normal hidden sm:inline">
            INNOVATION HUB
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {isLanding ? (
            <>
              <button
                onClick={() => scrollToSection("programs")}
                className="text-muted-foreground text-sm hover:text-foreground transition-colors"
              >
                Programs
              </button>
              <button
                onClick={() => scrollToSection("projects")}
                className="text-muted-foreground text-sm hover:text-foreground transition-colors"
              >
                Projects
              </button>
              <button
                onClick={() => scrollToSection("metrics")}
                className="text-muted-foreground text-sm hover:text-foreground transition-colors"
              >
                About
              </button>
            </>
          ) : (
            <Link
              to="/projects"
              className="text-muted-foreground text-sm hover:text-foreground transition-colors"
            >
              Explore Projects
            </Link>
          )}
          <Link
            to="/apply-as-investor"
            className="text-muted-foreground text-sm hover:text-foreground transition-colors"
          >
            Invest
          </Link>
          <Link
            to="/login"
            className="text-primary text-sm border border-primary px-4 py-2 rounded-lg hover:bg-primary/10 transition-all"
          >
            Log In
          </Link>
          <Link
            to="/register"
            className="bg-primary text-primary-foreground text-sm font-semibold px-5 py-2.5 rounded-lg hover:scale-[1.02] transition-transform"
          >
            Sign Up
          </Link>
        </div>

        <div className="flex items-center gap-4 md:hidden">
          <button
            className="text-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="fixed inset-0 z-[99] bg-background pt-[72px] md:hidden">
          <div className="flex flex-col p-6 gap-4 border-t border-border-subtle">
            {isLanding && (
              <>
                <button
                  onClick={() => scrollToSection("programs")}
                  className="text-muted-foreground text-left text-lg py-3 border-b border-border-subtle hover:text-foreground"
                >
                  Programs
                </button>
                <button
                  onClick={() => scrollToSection("projects")}
                  className="text-muted-foreground text-left text-lg py-3 border-b border-border-subtle hover:text-foreground"
                >
                  Projects
                </button>
                <button
                  onClick={() => scrollToSection("metrics")}
                  className="text-muted-foreground text-left text-lg py-3 border-b border-border-subtle hover:text-foreground"
                >
                  About
                </button>
              </>
            )}
            <Link
              to="/apply-as-investor"
              onClick={() => setMobileOpen(false)}
              className="text-muted-foreground text-lg text-left py-3 border-b border-border-subtle hover:text-foreground"
            >
              Apply as Investor
            </Link>
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="text-primary text-lg text-left py-3 border-b border-border-subtle"
            >
              Log In
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="bg-primary text-primary-foreground text-lg font-semibold py-3 px-5 rounded-lg text-center mt-4"
            >
              Sign Up
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
