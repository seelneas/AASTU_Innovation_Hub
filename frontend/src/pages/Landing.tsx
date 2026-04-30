import LandingNavbar from "@/components/LandingNavbar";
import Hero from "@/sections/Hero";
import PlatformMetrics from "@/sections/PlatformMetrics";
import FeaturedProjects from "@/sections/FeaturedProjects";
import Programs from "@/sections/Programs";
import Footer from "@/sections/Footer";

export function Landing() {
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
