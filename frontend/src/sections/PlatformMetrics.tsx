import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface MetricCardProps {
  value: string;
  label: string;
  context: string;
  prefix?: string;
  suffix?: string;
  numericValue: number;
}

function MetricCard({ value, label, context }: MetricCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const trigger = ScrollTrigger.create({
      trigger: card,
      start: "top 80%",
      once: true,
      onEnter: () => {
        if (hasAnimated.current) return;
        hasAnimated.current = true;

        gsap.fromTo(
          card,
          { y: 40, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, ease: "power3.out" }
        );

        if (numberRef.current) {
          const target = parseInt(value.replace(/[^0-9]/g, ""), 10);
          const obj = { val: 0 };
          gsap.to(obj, {
            val: target,
            duration: 2,
            delay: 0.3,
            ease: "power2.out",
            onUpdate: () => {
              if (numberRef.current) {
                const displayVal = Math.floor(obj.val);
                if (value.includes("$")) {
                  numberRef.current.textContent = `$${(displayVal / 10).toFixed(1)}M`;
                } else if (value.includes("+")) {
                  numberRef.current.textContent = `${displayVal.toLocaleString()}+`;
                } else {
                  numberRef.current.textContent = displayVal.toLocaleString();
                }
              }
            },
          });
        }
      },
    });

    return () => trigger.kill();
  }, [value]);

  return (
    <div ref={cardRef} className="opacity-0">
      <div
        ref={numberRef}
        className="font-display text-6xl lg:text-7xl text-primary leading-none"
        style={{ textShadow: "var(--metric-glow)" }}
      >
        0
      </div>
      <h3 className="font-semibold text-lg text-foreground mt-4">{label}</h3>
      <p className="text-muted-foreground text-sm mt-2 leading-relaxed max-w-[280px]">
        {context}
      </p>
    </div>
  );
}

export default function PlatformMetrics() {
  const sectionRef = useRef<HTMLElement>(null);

  const metrics: MetricCardProps[] = [
    {
      value: "124",
      numericValue: 124,
      label: "Active Projects",
      context:
        "Currently in incubation across ideation, build, and graduation stages.",
    },
    {
      value: "$2.4M",
      numericValue: 24,
      prefix: "$",
      suffix: "M",
      label: "Funding Raised",
      context:
        "Total capital deployed to innovator-founded ventures since launch.",
    },
    {
      value: "48",
      numericValue: 48,
      label: "Graduated Startups",
      context: "Ventures that have successfully completed the full incubation program.",
    },
    {
      value: "1,200+",
      numericValue: 1200,
      suffix: "+",
      label: "Innovator Applicants",
      context: "Aspiring entrepreneurs who have submitted ideas to the Hub.",
    },
  ];

  return (
    <section
      id="metrics"
      ref={sectionRef}
      className="bg-background py-24 lg:py-32 px-6 lg:px-12 scroll-mt-[88px]"
    >
      <div className="max-w-7xl mx-auto">
        <p className="text-primary text-sm font-medium uppercase tracking-[3px] mb-4">
          BY THE NUMBERS
        </p>
        <h2 className="font-display text-4xl lg:text-5xl text-foreground leading-tight mb-16">
          Driving Innovation at Scale
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8">
          {metrics.map((metric, i) => (
            <MetricCard key={i} {...metric} />
          ))}
        </div>
      </div>
    </section>
  );
}
