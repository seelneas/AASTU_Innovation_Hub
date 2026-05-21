import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import LandingNavbar from "@/components/LandingNavbar";
import Hero from "@/sections/Hero";
import PlatformMetrics from "@/sections/PlatformMetrics";
import FeaturedProjects from "@/sections/FeaturedProjects";
import Programs from "@/sections/Programs";
import Footer from "@/sections/Footer";
import { scrollPageToTop, scrollToLandingSection } from "@/lib/landingNav";

export function Landing() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace("#", "");
      const t = window.setTimeout(() => scrollToLandingSection(id), 80);
      return () => window.clearTimeout(t);
    }
    scrollPageToTop();
  }, [hash]);

  return (
    <div className="min-h-screen bg-background">
      <LandingNavbar />
      <Hero />
      <PlatformMetrics />
      <FeaturedProjects />
      <Programs />
      <Footer />
    </div>
  );
}
