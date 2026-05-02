import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const projects = [
  {
    id: 1,
    title: "MediConnect Ethiopia",
    tag: "HealthTech",
    description:
      "A telemedicine platform connecting rural Ethiopian communities with specialist doctors in Addis Ababa.",
    team: "Abebe T. & Sara M.",
    image: "/images/project-mediconnect.jpg",
  },
  {
    id: 2,
    title: "AgriSense",
    tag: "AgriTech",
    description:
      "IoT-based soil monitoring sensors that provide real-time analytics to smallholder farmers via SMS.",
    team: "Dawit K. & Helen B.",
    image: "/images/project-agrisense.jpg",
  },
  {
    id: 3,
    title: "PayLink",
    tag: "FinTech",
    description:
      "A peer-to-peer payment application enabling seamless money transfers between Ethiopian university innovators.",
    team: "Yonas G. & Betelhem A.",
    image: "/images/project-paylink.jpg",
  },
  {
    id: 4,
    title: "LearnCore",
    tag: "EdTech",
    description:
      "An adaptive learning management system tailored for Ethiopian STEM curriculum with offline-first architecture.",
    team: "Mikiyas L. & Kidist T.",
    image: "/images/project-learncore.jpg",
  },
];

export default function FeaturedProjects() {
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const header = headerRef.current;
    const carousel = carouselRef.current;
    if (!section || !header || !carousel) return;

    gsap.fromTo(
      header.children,
      { y: 30, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.15,
        duration: 0.6,
        ease: "power2.out",
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
        },
      }
    );

    gsap.fromTo(
      carousel.children,
      { x: 100, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        stagger: 0.2,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: carousel,
          start: "top 80%",
        },
      }
    );
  }, []);

  return (
    <section
      id="projects"
      ref={sectionRef}
      className="bg-card py-24 lg:py-32 px-6 lg:px-12"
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

        <div
          ref={carouselRef}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {projects.map((project) => (
            <Link
              to={`/projects/${project.id}`}
              key={project.id}
              className="group block bg-background border border-border-subtle rounded-xl overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
            >
              <div className="aspect-[3/2] overflow-hidden">
                <img
                  src={project.image}
                  alt={project.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-5">
                <span className="inline-block bg-primary/10 text-primary text-xs font-medium px-3 py-1 rounded-full mb-3">
                  {project.tag}
                </span>
                <h3 className="font-bold text-lg text-foreground mb-2">
                  {project.title}
                </h3>
                <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-3">
                  {project.description}
                </p>
                <p className="text-muted-foreground/60 text-xs">
                  Founded by {project.team}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
