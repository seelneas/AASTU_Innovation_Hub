import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Link } from "react-router-dom";
import { useTheme } from "next-themes";

const WORDS = ["START", "YOUR", "IDEA", "HERE", "AASTU"];

const BIRD_GOLD = 0xb08b32;
const BIRD_GOLD_DARK = 0x7a6124;

export default function Hero() {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [showContent, setShowContent] = useState(false);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const vantaRef = useRef<HTMLDivElement>(null);
  const vantaEffect = useRef<any>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Word cycling + GSAP reveal animation
  useEffect(() => {
    let index = 0;
    intervalRef.current = setInterval(() => {
      index = (index + 1) % WORDS.length;
      setCurrentWordIndex(index);
      if (index === WORDS.length - 1) {
        setTimeout(() => {
          setShowContent(true);
          if (subtitleRef.current) {
            gsap.fromTo(
              subtitleRef.current,
              { opacity: 0, y: 20 },
              { opacity: 1, y: 0, duration: 1, ease: "power3.out" }
            );
          }
          if (ctaRef.current) {
            gsap.fromTo(
              ctaRef.current,
              { opacity: 0, y: 20 },
              { opacity: 1, y: 0, duration: 1, delay: 0.5, ease: "power3.out" }
            );
          }
        }, 500);
      }
    }, 1500);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // Vanta birds — white canvas in light mode, dark in dark mode
  useEffect(() => {
    let cancelled = false;

    async function initVanta() {
      if (vantaEffect.current) {
        vantaEffect.current.destroy();
        vantaEffect.current = null;
      }

      try {
        const THREE = await import("three");
        const BIRDS = (await import("vanta/dist/vanta.birds.min")).default;

        if (cancelled || !vantaRef.current) return;

        (window as any).THREE = THREE;

        vantaEffect.current = BIRDS({
          el: vantaRef.current,
          THREE: THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          scale: 1.0,
          scaleMobile: 1.0,
          backgroundColor: isLight ? 0xffffff : 0x000a14,
          color1: BIRD_GOLD,
          color2: BIRD_GOLD_DARK,
          quantity: 5.0,
          birdSize: 1.5,
          wingSpan: 30.0,
          speedLimit: 8.0,
          separation: 20.0,
          alignment: 20.0,
          cohesion: 20.0,
        });
      } catch (err) {
        console.warn("Vanta.js failed to load, using CSS fallback:", err);
      }
    }

    initVanta();

    return () => {
      cancelled = true;
      if (vantaEffect.current) {
        vantaEffect.current.destroy();
        vantaEffect.current = null;
      }
    };
  }, [isLight]);

  const currentWord = WORDS[currentWordIndex];

  return (
    <section id="hero" className="relative w-full min-h-screen flex items-center justify-center overflow-hidden scroll-mt-0">
      {/* Vanta target + CSS fallback background */}
      <div
        ref={vantaRef}
        className="absolute inset-0 z-0"
        style={{
          width: "100vw",
          height: "100vh",
          background: isLight
            ? "linear-gradient(135deg, #ffffff 0%, #f8fafc 50%, #ffffff 100%)"
            : "linear-gradient(135deg, hsl(212 100% 8%) 0%, hsl(210 100% 14%) 50%, hsl(212 100% 8%) 100%)",
        }}
      />

      {/* Animated particles fallback (CSS-only, visible until Vanta loads) */}
      <div className="absolute inset-0 z-[1] overflow-hidden pointer-events-none">
        <div className="absolute w-2 h-2 rounded-full bg-primary/30 animate-float-1" style={{ top: "20%", left: "15%" }} />
        <div className="absolute w-1.5 h-1.5 rounded-full bg-primary/20 animate-float-2" style={{ top: "60%", left: "70%" }} />
        <div className="absolute w-3 h-3 rounded-full bg-primary/15 animate-float-3" style={{ top: "40%", left: "45%" }} />
        <div className="absolute w-1 h-1 rounded-full bg-primary/25 animate-float-1" style={{ top: "75%", left: "25%" }} />
        <div className="absolute w-2 h-2 rounded-full bg-primary/20 animate-float-2" style={{ top: "30%", left: "80%" }} />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-4">
        <div className="mb-8" style={{ perspective: "1000px" }}>
          <h1
            className="font-display font-bold text-foreground leading-none"
            style={{
              fontSize: "clamp(3rem, 15vw, 200px)",
              letterSpacing: "-0.05em",
              textShadow: "var(--hero-glow)",
              transition: "all 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            {currentWord.split("").map((char, i) => (
              <span
                key={`${currentWordIndex}-${i}`}
                className="inline-block"
                style={{
                  animation: `charIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) ${
                    i * 0.03
                  }s both`,
                }}
              >
                {char}
              </span>
            ))}
          </h1>
        </div>

        <p
          ref={subtitleRef}
          className="text-muted-foreground text-lg max-w-[640px] leading-relaxed opacity-0"
          style={{ display: showContent ? "block" : "none" }}
        >
          Transform your vision into a venture. The AASTU Innovation Hub
          provides the mentorship, funding, and AI-powered tools to take your
          idea from concept to market.
        </p>

        <div
          ref={ctaRef}
          className="flex flex-col sm:flex-row gap-4 mt-8 opacity-0"
          style={{ display: showContent ? "flex" : "none" }}
        >
          <Link
            to="/register"
            className="bg-primary text-primary-foreground font-semibold px-8 py-3 rounded-lg hover:scale-[1.02] transition-transform"
          >
            Apply Now
          </Link>
          <Link
            to="/projects"
            className="border border-primary text-primary px-8 py-3 rounded-lg hover:bg-primary/5 transition-colors"
          >
            Explore Projects
          </Link>
        </div>
      </div>

      <style>{`
        @keyframes charIn {
          from {
            opacity: 0;
            transform: translateY(40px) scale(0.8) rotateX(-40deg);
            filter: blur(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1) rotateX(0deg);
            filter: blur(0px);
          }
        }
        @keyframes float-1 {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0.3; }
          50% { transform: translateY(-30px) translateX(20px); opacity: 0.6; }
        }
        @keyframes float-2 {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0.2; }
          50% { transform: translateY(25px) translateX(-15px); opacity: 0.5; }
        }
        @keyframes float-3 {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0.15; }
          50% { transform: translateY(-20px) translateX(-25px); opacity: 0.4; }
        }
        .animate-float-1 { animation: float-1 6s ease-in-out infinite; }
        .animate-float-2 { animation: float-2 8s ease-in-out infinite; }
        .animate-float-3 { animation: float-3 10s ease-in-out infinite; }
      `}</style>
    </section>
  );
}
