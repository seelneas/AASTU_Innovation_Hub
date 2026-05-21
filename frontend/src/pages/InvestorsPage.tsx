import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useTheme } from 'next-themes';
import {
  ArrowRight, Building2, Handshake, ShieldCheck, TrendingUp,
  Users, LineChart, CheckCircle2, Sparkles, Globe2, FileSearch,
} from 'lucide-react';
import LandingNavbar from '@/components/LandingNavbar';
import Footer from '@/sections/Footer';
import { cn } from '@/lib/utils';

const ease = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.6, ease },
};

const heroStagger = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.11, delayChildren: 0.2 },
  },
};

const heroItem = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease } },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.94 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.55, ease } },
};

const cardHover = {
  y: -6,
  scale: 1.02,
  transition: { duration: 0.25, ease },
};

const BENEFITS = [
  { icon: FileSearch, title: 'Vetted deal flow', desc: 'Access UIL-reviewed startups from AASTU’s innovation pipeline — not open-market noise.' },
  { icon: Handshake, title: 'Warm introductions', desc: 'Coordinators facilitate structured intros after you express interest in a startup.' },
  { icon: ShieldCheck, title: 'Verified partners', desc: 'Every investor completes document review before browsing the incubation portfolio.' },
  { icon: TrendingUp, title: 'Stage-aligned opportunities', desc: 'From prototyping through incubation — match your thesis to where teams actually are.' },
];

const STEPS = [
  { n: '01', title: 'Apply & verify', desc: 'Submit company documents and investment focus. UIL reviews and approves partner accounts.' },
  { n: '02', title: 'Browse startups', desc: 'Explore startups marked as seeking investment with summaries, sectors, and pipeline context.' },
  { n: '03', title: 'Express interest', desc: 'Signal intent on specific ventures. UIL tracks status from intro to partnership.' },
  { n: '04', title: 'Meet & invest', desc: 'Coordinate meetings through the hub and pursue terms directly with founders.' },
];

const STATS = [
  { value: '50+', label: 'Innovation ventures' },
  { value: '8', label: 'Focus sectors' },
  { value: '100%', label: 'Document-verified investors' },
];

/** Single hero base color + overlay gradient (base stays solid so chevron matches exactly). */
function getHeroTheme(isLight: boolean) {
  const edge = isLight ? 'hsl(42, 38%, 90%)' : 'hsl(212, 100%, 8%)';
  const overlay = isLight
    ? 'linear-gradient(180deg, hsl(42 56% 44% / 0.18) 0%, hsl(42 56% 44% / 0.08) 50%, transparent 70%)'
    : 'linear-gradient(180deg, hsl(212, 100%, 5%) 0%, hsl(210, 100%, 9%) 50%, transparent 70%)';
  return { edge, overlay };
}

/** Downward-pointing hero wedge; uses --investors-hero-edge from parent section. */
function HeroChevron({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.div
      className="absolute bottom-[2.5px] left-0 right-0 z-20 pointer-events-none leading-[0]"
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ delay: 0.75, duration: 0.7, ease }}
    >
      <svg
        viewBox="0 0 1440 96"
        className="w-full h-[5.5rem] sm:h-[6.5rem] md:h-[7.5rem] block"
        preserveAspectRatio="none"
        aria-hidden
      >
        <rect width="1440" height="96" className="fill-background" />
        <path fill="var(--investors-hero-edge)" d="M0,0 L720,96 L1440,0 Z" />
        <path
          fill="none"
          d="M0,0 L720,96 L1440,0"
          strokeWidth={1.5}
          className="stroke-primary/55"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </motion.div>
  );
}

function FloatingCard({
  className,
  isLight,
  children,
  delay = 0,
  reducedMotion,
}: {
  className?: string;
  isLight: boolean;
  children: ReactNode;
  delay?: number;
  reducedMotion: boolean;
}) {
  return (
    <motion.div
      className={cn(
        'rounded-2xl border backdrop-blur-md p-4 shadow-xl',
        isLight
          ? 'border-primary/15 bg-card/95 shadow-primary/10'
          : 'border-primary/25 bg-card/90 shadow-black/40',
        className
      )}
      initial={reducedMotion ? false : { opacity: 0, y: 36, scale: 0.92 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.65, ease }}
      whileHover={reducedMotion ? undefined : cardHover}
    >
      {children}
    </motion.div>
  );
}

export function InvestorsPage() {
  const { resolvedTheme } = useTheme();
  const reducedMotion = useReducedMotion();
  const isLight = resolvedTheme !== 'dark';
  const heroTheme = getHeroTheme(isLight);

  return (
    <motion.div
      className="min-h-screen bg-background text-foreground"
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={reducedMotion ? undefined : { opacity: 1 }}
      transition={{ duration: 0.35 }}
    >
      <LandingNavbar />

      {/* Full-viewport hero + navbar overlay */}
      <section
        id="investors-hero"
        className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center overflow-hidden text-center"
        style={
          {
            '--investors-hero-edge': heroTheme.edge,
            backgroundColor: heroTheme.edge,
            backgroundImage: heroTheme.overlay,
          } as React.CSSProperties
        }
      >
        {!isLight && (
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 80% 50% at 50% 0%, hsl(42 56% 44% / 0.15) 0%, transparent 55%)',
            }}
            aria-hidden
          />
        )}

        <div className="relative z-10 flex flex-1 w-full flex-col items-center justify-center min-h-0 px-6 lg:px-12 pt-[72px] pb-[6.5rem] sm:pb-[7.5rem]">
          <motion.div
            className="w-full max-w-3xl mx-auto flex flex-col items-center text-center"
            variants={reducedMotion ? undefined : heroStagger}
            initial={reducedMotion ? false : 'hidden'}
            animate={reducedMotion ? undefined : 'show'}
          >
            <motion.p variants={reducedMotion ? undefined : heroItem} className="text-sm font-semibold tracking-wide uppercase mb-4 text-primary w-full">
              AASTU Innovation &amp; Incubation Center
            </motion.p>
            <motion.h1
              variants={reducedMotion ? undefined : heroItem}
              className="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-foreground w-full leading-[1.08]"
            >
              The rise of your portfolio begins here.
            </motion.h1>
            <motion.p
              variants={reducedMotion ? undefined : heroItem}
              className="mt-5 text-muted-foreground text-base sm:text-lg max-w-2xl w-full leading-relaxed"
            >
              Partner with Ethiopia&apos;s next generation of university-built startups — curated, coached, and ready for serious capital.
            </motion.p>
            <motion.div
              variants={reducedMotion ? undefined : heroItem}
              className="mt-8 sm:mt-10 w-full flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <motion.div whileHover={reducedMotion ? undefined : { scale: 1.04 }} whileTap={reducedMotion ? undefined : { scale: 0.98 }}>
                <Link
                  to="/apply-as-investor"
                  className={cn(
                    'inline-flex items-center gap-2 font-semibold px-8 py-3.5 rounded-2xl transition shadow-lg',
                    'bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/25'
                  )}
                >
                  Apply to invest <ArrowRight className="w-4 h-4" />
                </Link>
              </motion.div>
              <motion.div whileHover={reducedMotion ? undefined : { scale: 1.03 }} whileTap={reducedMotion ? undefined : { scale: 0.98 }}>
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-2 text-foreground font-medium px-6 py-3.5 rounded-2xl border border-border bg-background/50 hover:bg-background transition"
                >
                  View public projects
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>

        <HeroChevron reducedMotion={!!reducedMotion} />
      </section>

      {/* Floating preview cards — below hero */}
      <section className="relative z-10 -mt-px py-14 sm:py-20 px-6 lg:px-12 bg-background overflow-hidden">
        <div
          className={cn(
            'absolute inset-0 pointer-events-none opacity-60',
            'bg-primary/5'
          )}
          aria-hidden
        />
        <motion.div
          initial={reducedMotion ? false : { opacity: 0 }}
          whileInView={reducedMotion ? undefined : { opacity: 1 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.4 }}
          className="relative max-w-4xl mx-auto h-[240px] sm:h-[300px]"
        >
          <FloatingCard
            isLight={isLight}
            reducedMotion={!!reducedMotion}
            delay={0.95}
            className="absolute left-0 sm:left-4 top-8 w-36 sm:w-44 animate-[float_6s_ease-in-out_infinite]"
          >
            <p className="text-[10px] text-muted-foreground uppercase font-bold">Portfolio</p>
            <motion.p
              className="text-2xl font-black text-primary mt-1"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.5 }}
              animate={reducedMotion ? undefined : { opacity: 1, scale: 1 }}
              transition={{ delay: 1.35, duration: 0.45, ease }}
            >
              12
            </motion.p>
            <p className="text-xs text-muted-foreground">Active interests</p>
            <div className="mt-3 h-10 flex items-end gap-1">
              {[40, 55, 45, 70, 65, 90].map((h, i) => (
                <motion.div
                  key={i}
                  className="flex-1 bg-primary/30 rounded-t origin-bottom"
                  style={{ height: `${h}%` }}
                  initial={reducedMotion ? false : { scaleY: 0 }}
                  animate={reducedMotion ? undefined : { scaleY: 1 }}
                  transition={{ delay: 1.15 + i * 0.07, duration: 0.45, ease }}
                />
              ))}
            </div>
          </FloatingCard>
          <FloatingCard
            isLight={isLight}
            reducedMotion={!!reducedMotion}
            delay={1.1}
            className="absolute right-0 sm:right-4 top-4 w-40 sm:w-48 animate-[float_7s_ease-in-out_infinite_0.5s]"
          >
            <p className="text-[10px] text-muted-foreground uppercase font-bold">Startup</p>
            <p className="text-sm font-bold text-foreground mt-1 truncate">AgriSense IoT</p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">Seeking investment</p>
            <p className="text-xs text-muted-foreground mt-2">Incubation · AgTech</p>
          </FloatingCard>
          <FloatingCard
            isLight={isLight}
            reducedMotion={!!reducedMotion}
            delay={1.25}
            className="absolute left-1/2 -translate-x-1/2 bottom-0 w-52 sm:w-60 z-10"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <div className="text-left min-w-0">
                <p className="text-xs text-muted-foreground">Intro status</p>
                <p className="text-sm font-bold text-foreground">Meeting scheduled</p>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500 ml-auto shrink-0" />
            </div>
          </FloatingCard>
        </motion.div>
      </section>

      {/* Clear entry */}
      <section className="py-24 px-6 lg:px-12 bg-background border-t border-border">
        <motion.div {...fadeUp} className="max-w-3xl mx-auto text-center mb-14">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
            A clear entry to university innovation investing.
          </h2>
          <p className="mt-4 text-muted-foreground leading-relaxed">
            Skip cold outreach. The hub centralizes applications, mentoring, and incubation so you meet teams with traction, documentation, and coordinator oversight.
          </p>
          <motion.div whileHover={reducedMotion ? undefined : { scale: 1.05 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }}>
            <Link
              to="/apply-as-investor"
              className="inline-block mt-6 text-sm font-semibold bg-primary text-primary-foreground px-6 py-2.5 rounded-full hover:bg-primary/90 transition"
            >
              Learn more & apply
            </Link>
          </motion.div>
        </motion.div>

        <motion.div
          {...fadeUp}
          className="max-w-md mx-auto relative"
          whileHover={reducedMotion ? undefined : { y: -8 }}
          transition={{ duration: 0.35, ease }}
        >
          <div className="rounded-[2rem] border-8 border-foreground/90 bg-foreground p-2 shadow-2xl">
            <div className="rounded-[1.5rem] bg-card p-6 min-h-[420px]">
              <p className="text-xs text-muted-foreground font-medium">Investor dashboard</p>
              <p className="text-3xl font-black text-foreground mt-2">Browse</p>
              <p className="text-primary text-sm font-semibold">Verified startups</p>
              <motion.div
                className="mt-8 space-y-3"
                variants={reducedMotion ? undefined : stagger}
                initial={reducedMotion ? false : 'hidden'}
                whileInView={reducedMotion ? undefined : 'show'}
                viewport={{ once: true, margin: '-20px' }}
              >
                {['HealthTech', 'Clean Energy', 'EdTech'].map((sector, i) => (
                  <motion.div
                    key={sector}
                    variants={reducedMotion ? undefined : staggerItem}
                    whileHover={reducedMotion ? undefined : { x: 4, transition: { duration: 0.2 } }}
                    className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border shadow-sm"
                  >
                    <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center text-primary text-xs font-bold">
                      {sector.slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">Startup {i + 1}</p>
                      <p className="text-xs text-muted-foreground">{sector}</p>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">Open</span>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
          <div className="absolute -inset-8 rounded-full blur-3xl -z-10 bg-primary/10" aria-hidden />
        </motion.div>
      </section>

      {/* Growth / stats */}
      <section className="py-20 px-6 lg:px-12 bg-muted/30">
        <motion.div {...fadeUp} className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display text-3xl font-bold text-foreground">See your partnership potential.</h2>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
              Connect with ventures backed by mentors, rubrics, and structured program milestones.
            </p>
          </div>
          <motion.div
            className="grid sm:grid-cols-3 gap-6 mb-12"
            variants={reducedMotion ? undefined : stagger}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true, margin: '-40px' }}
          >
            {STATS.map((s) => (
              <motion.div
                key={s.label}
                variants={reducedMotion ? undefined : staggerItem}
                whileHover={reducedMotion ? undefined : cardHover}
                className="bg-card rounded-2xl p-8 text-center border border-border shadow-sm"
              >
                <p className="text-4xl font-black text-primary">{s.value}</p>
                <p className="text-sm text-muted-foreground mt-2 font-medium">{s.label}</p>
              </motion.div>
            ))}
          </motion.div>
          <motion.div
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-4"
            variants={reducedMotion ? undefined : stagger}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true, margin: '-40px' }}
          >
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <motion.div
                key={title}
                variants={reducedMotion ? undefined : staggerItem}
                whileHover={reducedMotion ? undefined : cardHover}
                className="bg-card rounded-2xl p-6 border border-border shadow-sm"
              >
                <motion.div
                  className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center mb-4"
                  whileHover={reducedMotion ? undefined : { rotate: 8, scale: 1.08 }}
                >
                  <Icon className="w-5 h-5 text-primary" />
                </motion.div>
                <h3 className="font-bold text-foreground">{title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* How it works */}
      <section className="py-24 px-6 lg:px-12 bg-background">
        <motion.div {...fadeUp} className="max-w-6xl mx-auto">
          <h2 className="font-display text-3xl font-bold text-center text-foreground mb-4">How it works</h2>
          <p className="text-center text-muted-foreground max-w-lg mx-auto mb-14">
            From application to introduction — a single hub for investor relations at AASTU IIC.
          </p>
          <motion.div
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
            variants={reducedMotion ? undefined : stagger}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true, margin: '-40px' }}
          >
            {STEPS.map((step) => (
              <motion.div
                key={step.n}
                variants={reducedMotion ? undefined : staggerItem}
                whileHover={reducedMotion ? undefined : { y: -4, borderColor: 'hsl(var(--primary) / 0.35)' }}
                className="relative p-6 rounded-2xl border border-border bg-muted/20 transition-colors"
              >
                <span className="text-4xl font-black text-primary/20">{step.n}</span>
                <h3 className="font-bold text-foreground mt-3">{step.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* Trust — two columns */}
      <section className="py-24 px-6 lg:px-12 bg-muted/30">
        <motion.div {...fadeUp} className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-8">
          <motion.div
            variants={reducedMotion ? undefined : scaleIn}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true }}
            whileHover={reducedMotion ? undefined : { scale: 1.01 }}
            className="rounded-3xl bg-foreground text-background p-10 flex flex-col justify-between min-h-[320px]"
          >
            <div>
              <h2 className="font-display text-2xl font-bold leading-snug">
                The best programs turn research into{' '}
                <span className="text-primary">investable companies.</span>
              </h2>
              <p className="text-background/70 mt-4 text-sm leading-relaxed">
                AASTU IIC aligns mentors, coordinators, and UIL oversight so investors engage teams with clear governance and documentation.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 mt-8">
              {['AgTech', 'Health', 'Energy', 'EdTech', 'FinTech'].map((t, i) => (
                <motion.span
                  key={t}
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.8 }}
                  whileInView={reducedMotion ? undefined : { opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.05 * i, duration: 0.35, ease }}
                  whileHover={reducedMotion ? undefined : { scale: 1.08 }}
                  className="text-xs font-semibold px-3 py-1 rounded-full bg-background/10 text-primary cursor-default"
                >
                  {t}
                </motion.span>
              ))}
            </div>
          </motion.div>
          <motion.div
            variants={reducedMotion ? undefined : scaleIn}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true }}
            transition={{ delay: 0.12 }}
            whileHover={reducedMotion ? undefined : { scale: 1.01 }}
            className="rounded-3xl overflow-hidden border border-border bg-card shadow-lg relative min-h-[320px]"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/12 to-muted" />
            <div className="relative p-8 h-full flex flex-col justify-end">
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.25, duration: 0.5, ease }}
                className="bg-card/95 backdrop-blur rounded-2xl p-5 border border-border shadow-lg max-w-xs"
              >
                <div className="flex items-center gap-2 text-primary mb-2">
                  <LineChart className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">Pipeline insight</span>
                </div>
                <p className="text-2xl font-black text-foreground">Stage 4</p>
                <p className="text-sm text-muted-foreground">Incubation-ready ventures</p>
                <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="w-3.5 h-3.5" /> Coordinator-led intros
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* What you get list */}
      <section className="py-20 px-6 lg:px-12 bg-background">
        <motion.div {...fadeUp} className="max-w-3xl mx-auto">
          <h2 className="font-display text-2xl font-bold text-center text-foreground mb-10">What verified investors receive</h2>
          <motion.ul
            className="space-y-4"
            variants={reducedMotion ? undefined : stagger}
            initial={reducedMotion ? false : 'hidden'}
            whileInView={reducedMotion ? undefined : 'show'}
            viewport={{ once: true, margin: '-30px' }}
          >
            {[
              'Browse startups actively seeking investment (coordinator-flagged)',
              'Express interest with notes and preferred investment type',
              'UIL-mediated introduction workflow with status tracking',
              'Company profile visible to the coordination team',
              'Access after document verification (registration, TIN, letter of intent)',
            ].map((item) => (
              <motion.li
                key={item}
                variants={reducedMotion ? undefined : staggerItem}
                whileHover={reducedMotion ? undefined : { x: 6, backgroundColor: 'hsl(var(--muted) / 0.5)' }}
                className="flex items-start gap-3 p-4 rounded-xl bg-muted/30 border border-border transition-colors"
              >
                <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 text-sm leading-relaxed">{item}</span>
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>
      </section>

      {/* CTA */}
      <section className="relative py-28 px-6 lg:px-12 overflow-hidden bg-foreground text-background">
        <div
          className="absolute inset-0 opacity-40 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 50% 80% at 50% 100%, hsl(42 56% 44% / 0.45) 0%, transparent 70%)',
          }}
          aria-hidden
        />
        <motion.div
          {...fadeUp}
          className="relative max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-10"
        >
          <motion.div
            className="max-w-xl"
            initial={reducedMotion ? false : { opacity: 0, x: -24 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease }}
          >
            <motion.div
              animate={reducedMotion ? undefined : { rotate: [0, 8, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Globe2 className="w-10 h-10 text-primary mb-6" />
            </motion.div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              Expansion potential of Ethiopia&apos;s university innovation market.
            </h2>
            <p className="text-background/70 mt-4 leading-relaxed">
              Join a verified investor network aligned with national STEM priorities and AASTU&apos;s incubation pipeline.
            </p>
          </motion.div>
          <motion.div
            className="shrink-0 text-center lg:text-right"
            initial={reducedMotion ? false : { opacity: 0, x: 24 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.15, ease }}
          >
            <p className="text-background/70 text-sm mb-4 max-w-xs">
              Complete the partner application. UIL will review and enable your dashboard access.
            </p>
            <motion.div whileHover={reducedMotion ? undefined : { scale: 1.05 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }}>
              <Link
                to="/apply-as-investor"
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold px-10 py-4 rounded-2xl hover:bg-primary/90 transition shadow-lg shadow-primary/30"
              >
                Apply to invest now <ArrowRight className="w-5 h-5" />
              </Link>
            </motion.div>
          </motion.div>
        </motion.div>
      </section>

      <Footer hideCta />
    </motion.div>
  );
}
