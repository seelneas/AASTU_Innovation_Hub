import { useState, useEffect } from 'react';

import { Link, useNavigate } from 'react-router-dom';

import {

  Upload, FlaskConical, Building2, GraduationCap,

  AlertCircle, LogOut, Send, FolderOpen,

  ChevronRight, User, FileText, Clock, BarChart2, MapPin,

  CheckCircle2, Trophy, Users,

} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';

import { getWindowStatus, type WindowStatus } from '@/services/windowService';

import { cn } from '@/lib/utils';



const PHASES = [

  {

    icon: Upload,

    label: 'Application',

    desc: 'Submit your innovation project for mentor evaluation.',

    color: 'bg-blue-100 text-blue-700 border-blue-200',

    subSteps: [

      'Section 1 — college, department, year, contact details, and project title',

      'Sections 2–3 — innovation summary, background, and project objectives',

      'Sections 4–5 — application area, methodology, timeline, and budget (uploads optional)',

      'Section 6 — review your answers and submit for mentor evaluation',

    ],

    upNext: 'Mentor evaluates your proposal within 1–3 business days',

  },

  {

    icon: FlaskConical,

    label: 'Prototyping',

    desc: 'Build your prototype with lab access and mentor guidance.',

    color: 'bg-primary/10 text-primary border-primary/20',

    subSteps: [

      'Access labs, equipment, and materials via resource requests',

      'Submit milestone updates for each evaluation period',

      'Receive rubric-based mentor feedback and scores',

      'Advance when your prototype is competition-ready',

    ],

    upNext: 'Demo Day competition — pitch your prototype to the panel',

  },

  {

    icon: Building2,

    label: 'Incubation',

    desc: 'Grow your startup with funding, documents, and support.',

    color: 'bg-purple-100 text-purple-700 border-purple-200',

    subSteps: [

      'Submit Detailed Proposal, Agreement Letter & Budget List',

      'Receive your Award Letter once all documents are approved',

      'Request and manage grant funding (up to 500,000 ETB)',

      'Track startup metrics and profit milestones',

    ],

    upNext: 'Business launch — operating as a registered startup',

  },

  {

    icon: GraduationCap,

    label: 'Graduation',

    desc: 'Launch as a fully operational, independent business.',

    color: 'bg-green-100 text-green-700 border-green-200',

    subSteps: [

      'Complete all program requirements and reports',

      'Present final business results to the panel',

      'Graduate from the AASTU IIC program',

      'Launch as an independent, self-sustaining business',

    ],

    upNext: undefined,

  },

];



const CHECKLIST = [

  {
    icon: User,
    text: 'College, department, year of study, phone number, and project title (your AASTU email comes from your account)',
  },

  {
    icon: FileText,
    text: 'Short summary of your innovation and background / justification for the problem you are solving',
  },

  {
    icon: Trophy,
    text: 'One general objective and a list of specific, measurable objectives',
  },

  {
    icon: MapPin,
    text: 'Application area, methodology / proposed solution, and expected output',
  },

  {
    icon: Clock,
    text: 'Timeline or work plan written in the form (a Gantt chart file is optional)',
  },

  {
    icon: BarChart2,
    text: 'Budget and materials written in the form (a budget table file is optional)',
  },

  {
    icon: Users,
    text: 'Co-innovator names and roles only if you have team members (optional)',
  },

];



export function InnovatorWelcome() {

  const { user, logout } = useAuth();

  const navigate = useNavigate();

  const [windowStatus, setWindowStatus] = useState<WindowStatus | null>(null);

  const [windowLoading, setWindowLoading] = useState(true);

  const [expandedPhase, setExpandedPhase] = useState<number | null>(0);



  useEffect(() => {

    let mounted = true;

    getWindowStatus()

      .then(res => { if (mounted) setWindowStatus(res.data); })

      .catch(() => { })

      .finally(() => { if (mounted) setWindowLoading(false); });

    return () => { mounted = false; };

  }, []);



  const handleLogout = async () => {

    await logout();

    navigate('/login');

  };



  const firstName = user?.name?.split(' ')[0] || 'Innovator';



  return (

    <div className="min-h-screen bg-background flex flex-col">

      <header className="w-full h-16 bg-card border-b border-border flex items-center justify-between px-6 shrink-0">

        <span className="font-bold text-lg text-primary">AASTU IIC</span>

        <div className="flex items-center gap-4">

          <span className="text-sm text-muted-foreground hidden sm:block">{user?.name}</span>

          <button

            onClick={handleLogout}

            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"

          >

            <LogOut className="w-4 h-4" />

            <span className="hidden sm:inline">Logout</span>

          </button>

        </div>

      </header>



      <main className="flex-1 flex items-start justify-center px-6 sm:px-10 lg:px-16 py-10 sm:py-14">

        {windowLoading ? (

          <div className="flex items-center gap-3 text-muted-foreground text-sm mt-20">

            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />

            Checking application window…

          </div>

        ) : windowStatus?.open === false ? (

          <div className="flex flex-col items-center gap-6 text-center max-w-sm mt-20">

            <AlertCircle className="w-12 h-12 text-amber-500" />

            <div className="space-y-1">

              <h2 className="text-xl font-bold text-foreground">No Application Window Open</h2>

              <p className="text-sm text-muted-foreground">

                {windowStatus.reason || 'There is no active application window at the moment. Check back later.'}

              </p>

            </div>

            <Link

              to="/projects"

              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-sm hover:bg-primary/90 transition-all"

            >

              <FolderOpen size={18} /> Browse Projects

            </Link>

          </div>

        ) : (

          <div className="w-full max-w-4xl">

            <article className="bg-card/80 rounded-3xl shadow-sm ring-1 ring-border/60 overflow-hidden">

              {/* Welcome header */}

              <div className="px-6 sm:px-10 pt-8 sm:pt-10 pb-6 text-center border-b border-border/60">

                <h1 className="text-3xl sm:text-4xl font-black text-foreground">Welcome, {firstName}!</h1>

                <p className="text-muted-foreground mt-3 text-base sm:text-lg leading-relaxed max-w-2xl mx-auto">

                  The AASTU Innovation &amp; Incubation Center guides you from idea to graduation. Review the journey

                  below, prepare what you need, then start your application when ready.

                </p>

              </div>



              {/* Journey */}

              <div className="px-6 sm:px-10 py-6 border-b border-border/60">

                <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-4">

                  Your innovation journey

                </p>

                <div className="relative flex items-start">

                  <div className="absolute top-3.5 left-3 right-3 h-px bg-border" />

                  {PHASES.map((phase, i) => {

                    const Icon = phase.icon;

                    const active = expandedPhase === i;

                    return (

                      <button

                        key={phase.label}

                        type="button"

                        onClick={() => setExpandedPhase(active ? null : i)}

                        className="flex flex-col items-center flex-1 relative z-10 group"

                      >

                        <div

                          className={cn(

                            'w-7 h-7 rounded-full flex items-center justify-center border-2 bg-card transition-all',

                            active

                              ? 'border-primary bg-primary text-white shadow-sm ring-4 ring-primary/15'

                              : 'border-border text-muted-foreground/50 group-hover:border-primary/50 group-hover:text-primary/70'

                          )}

                        >

                          <Icon size={11} />

                        </div>

                        <p

                          className={cn(

                            'text-[9px] font-bold uppercase tracking-wide mt-2 text-center leading-tight transition-colors',

                            active ? 'text-primary' : 'text-muted-foreground/60 group-hover:text-muted-foreground'

                          )}

                        >

                          {i + 1}. {phase.label}

                        </p>

                      </button>

                    );

                  })}

                </div>



                {expandedPhase !== null && (() => {

                  const phase = PHASES[expandedPhase];

                  const Icon = phase.icon;

                  return (

                    <div className="mt-6 pt-6 border-t border-border/50 space-y-4">

                      <div className="flex items-center gap-3">

                        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center border shrink-0', phase.color)}>

                          <Icon size={18} />

                        </div>

                        <div>

                          <p className="font-bold text-foreground">{expandedPhase + 1}. {phase.label}</p>

                          <p className="text-sm text-muted-foreground">{phase.desc}</p>

                        </div>

                      </div>

                      <ul className="grid sm:grid-cols-2 gap-2">

                        {phase.subSteps.map((step, j) => (

                          <li

                            key={j}

                            className="flex items-start gap-2 p-3 bg-secondary/25 rounded-xl text-xs text-muted-foreground leading-snug"

                          >

                            <span className={cn('text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shrink-0 border', phase.color)}>

                              {j + 1}

                            </span>

                            {step}

                          </li>

                        ))}

                      </ul>

                      {phase.upNext && (

                        <p className="text-xs text-muted-foreground flex items-start gap-1.5">

                          <ChevronRight size={11} className="text-primary shrink-0 mt-0.5" />

                          <span>

                            <span className="font-semibold text-foreground/70">Up next:</span> {phase.upNext}

                          </span>

                        </p>

                      )}

                    </div>

                  );

                })()}

              </div>



              {/* Prepare checklist */}

              <div className="px-6 sm:px-10 py-6 border-b border-border/60">

                <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-4">

                  What to prepare before you start

                </p>

                <ul className="space-y-3">

                  {CHECKLIST.map(({ icon: Icon, text }, i) => (

                    <li key={i} className="flex items-start gap-3">

                      <div className="w-6 h-6 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">

                        <Icon size={12} className="text-primary" />

                      </div>

                      <p className="text-sm text-muted-foreground leading-relaxed">{text}</p>

                    </li>

                  ))}

                </ul>

              </div>



              {/* CTA */}

              <div className="px-6 sm:px-10 py-8 bg-primary/[0.04]">

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">

                  <div className="space-y-2 max-w-xl">

                    <div className="flex items-center gap-2">

                      <CheckCircle2 className="text-green-500 shrink-0" size={18} />

                      <p className="text-sm font-bold text-foreground">Application window is open</p>

                    </div>

                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">

                      You are at <span className="font-semibold text-foreground">Step 1 — Application</span>. Progress

                      is saved automatically so you can continue later (~20 minutes).

                    </p>

                  </div>

                  <Link

                    to="/dashboard/innovator/apply"

                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-colors shrink-0"

                  >

                    <Send size={16} /> Start Your Application

                  </Link>

                </div>

              </div>

            </article>

          </div>

        )}

      </main>

    </div>

  );

}


