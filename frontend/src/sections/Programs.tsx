import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Lightbulb, Wrench, GraduationCap, Check } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const stages = [
  {
    number: "01",
    title: "Ideation & Validation",
    description:
      "Define your problem statement, validate your hypothesis with real users, and refine your value proposition with AI-assisted market research.",
    icon: Lightbulb,
    deliverables: [
      "Problem Validation Report",
      "AI-Generated Market Analysis",
      "Mentor Assignment",
    ],
  },
  {
    number: "02",
    title: "Prototype & Build",
    description:
      "Develop your minimum viable product with access to co-working spaces, technical workshops, and seed funding to cover initial development costs.",
    icon: Wrench,
    deliverables: [
      "MVP Development Grant",
      "Technical Mentorship",
      "Co-working Space Access",
    ],
  },
  {
    number: "03",
    title: "Scale & Graduate",
    description:
      "Pitch to investors, finalize your business model, and launch into the market with ongoing alumni support and networking opportunities.",
    icon: GraduationCap,
    deliverables: [
      "Investor Pitch Day",
      "Alumni Network Access",
      "Post-Graduation Mentorship",
    ],
  },
];

export default function Programs() {
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const cards = cardsRef.current.filter(Boolean) as HTMLDivElement[];

    gsap.fromTo(
      section.querySelector(".programs-header"),
      { y: 40, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
        },
      }
    );

    cards.forEach((card, i) => {
      gsap.fromTo(
        card,
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          delay: i * 0.2,
          ease: "power3.out",
          scrollTrigger: {
            trigger: card,
            start: "top 85%",
          },
        }
      );
    });
  }, []);

  return (
    <section
      id="programs"
      ref={sectionRef}
      className="bg-background py-24 lg:py-32 px-6 lg:px-12 scroll-mt-[88px]"
    >
      <div className="max-w-7xl mx-auto">
        <div className="programs-header mb-16">
          <p className="text-primary text-sm font-medium uppercase tracking-[3px] mb-4">
            THE JOURNEY
          </p>
          <h2 className="font-display text-4xl lg:text-5xl text-foreground leading-tight max-w-2xl">
            From Concept to Market in Three Stages
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {stages.map((stage, i) => (
            <div
              key={stage.number}
              ref={(el) => {
                cardsRef.current[i] = el;
              }}
              className="group bg-card border border-border-subtle rounded-xl p-8 lg:p-10 hover:border-primary transition-colors duration-300"
            >
              <div className="flex items-center justify-between mb-6">
                <stage.icon
                  size={48}
                  className="text-primary"
                  strokeWidth={1.5}
                />
                <span className="font-display text-sm text-muted-foreground">
                  {stage.number}
                </span>
              </div>

              <h3 className="font-bold text-2xl text-foreground mb-4">
                {stage.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed mb-8">
                {stage.description}
              </p>

              <ul className="space-y-3">
                {stage.deliverables.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 text-sm text-muted-foreground"
                  >
                    <Check size={16} className="text-primary flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
