import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Link } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import axios from "axios";
import { getProjectImage } from "@/lib/projectImage";

gsap.registerPlugin(ScrollTrigger);

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1";

interface Project {
  id: string;
  name: string;
  founder_name: string;
  department: string;
  pipeline_status: string;
  short_summary: string | null;
}

export default function FeaturedProjects() {
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get<{ success: boolean; data: Project[] }>(`${API_BASE}/projects`)
      .then((res) => setProjects(res.data.data.slice(0, 4)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    const carousel = carouselRef.current;
    const section = sectionRef.current;
    if (!section || !header || !carousel || projects.length === 0) return;

    gsap.fromTo(
      header.children,
      { y: 30, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.15,
        duration: 0.6,
        ease: "power2.out",
        scrollTrigger: { trigger: section, start: "top 75%" },
      }
    );

    gsap.fromTo(
      carousel.children,
      { y: 40, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.15,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: carousel, start: "top 80%" },
      }
    );
  }, [projects]);

  return (
    <section
      id="projects"
      ref={sectionRef}
      className="bg-card py-24 lg:py-32 px-6 lg:px-12 scroll-mt-[88px]"
    >
      <div className="max-w-7xl mx-auto">
        <div
          ref={headerRef}
          className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-12"
        >
          <div>
            <p className="text-primary text-sm font-medium uppercase tracking-[3px] mb-4">
              SUCCESS STORIES
            </p>
            <h2 className="font-display text-4xl lg:text-5xl text-foreground leading-tight">
              Ventures Born in the Hub
            </h2>
          </div>
          <Link
            to="/projects"
            className="text-primary font-medium mt-4 sm:mt-0 inline-flex items-center gap-2 hover:gap-3 transition-all"
          >
            View All Projects <ArrowRight size={18} />
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-primary" size={28} />
          </div>
        ) : projects.length === 0 ? (
          <p className="text-muted-foreground text-center py-20">
            No projects yet — check back soon.
          </p>
        ) : (
          <div
            ref={carouselRef}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {projects.map((project, idx) => (
              <Link
                to={`/projects/${project.id}`}
                key={project.id}
                className="group block bg-background border border-border rounded-2xl overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                {/* Image with gradient overlay */}
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={getProjectImage(
                      project.department,
                      project.short_summary ?? "",
                      project.name,
                      idx
                    )}
                    alt={project.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
                  <span className="absolute bottom-3 left-3 bg-primary text-primary-foreground text-[11px] font-semibold px-2.5 py-1 rounded-full">
                    {project.department}
                  </span>
                </div>

                {/* Card body */}
                <div className="p-5">
                  <h3 className="font-bold text-base text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-1">
                    {project.name}
                  </h3>
                  <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-3">
                    {project.short_summary ?? "An innovation from AASTU's incubation program."}
                  </p>
                  <p className="text-muted-foreground/60 text-xs">
                    Founded by {project.founder_name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
