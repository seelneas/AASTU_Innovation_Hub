import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowLeft,
  Users,
  DollarSign,
  MessageSquare,
  Loader2,
  Layers,
} from "lucide-react";
import LandingNavbar from "@/components/LandingNavbar";
import Footer from "@/sections/Footer";
import axios from "axios";
import { getProjectImage } from "@/lib/projectImage";
import { scrollPageToTop } from "@/lib/landingNav";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1";

interface Project {
  id: string;
  name: string;
  founder_name: string;
  department: string;
  pipeline_status: string;
  budget_approved: string | null;
  budget_requested: string | null;
  short_summary: string | null;
  application_area: string | null;
  general_objective?: string | null;
  expected_output?: string | null;
  methodology?: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  incubating: "Incubating",
  business: "Business",
  graduated: "Graduated",
};

const STATUS_COLOR: Record<string, string> = {
  incubating: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  business: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  graduated: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

function formatFunding(approved: string | null, requested: string | null): string {
  const amount = approved ?? requested;
  if (!amount || Number(amount) === 0) return null!;
  return `ETB ${Number(amount).toLocaleString()}`;
}

export function ProjectsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [departmentFilter, setDepartmentFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    scrollPageToTop();
  }, []);

  useEffect(() => {
    if (!id) scrollPageToTop();
  }, [id]);

  useEffect(() => {
    axios
      .get<{ success: boolean; data: Project[] }>(`${API_BASE}/projects`)
      .then((res) => setProjects(res.data.data))
      .catch(() => setError("Failed to load projects. Please try again later."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!id) { setSelectedProject(null); return; }
    const cached = projects.find((p) => p.id === id);
    if (cached) { setSelectedProject(cached); window.scrollTo(0, 0); return; }
    setLoadingDetail(true);
    axios
      .get<{ success: boolean; data: Project }>(`${API_BASE}/projects/${id}`)
      .then((res) => { setSelectedProject(res.data.data); window.scrollTo(0, 0); })
      .catch(() => navigate("/projects"))
      .finally(() => setLoadingDetail(false));
  }, [id, projects]);

  const departments = Array.from(new Set(projects.map((p) => p.department).filter(Boolean))).sort();

  const filtered = projects.filter((p) => {
    const matchDept = !departmentFilter || p.department === departmentFilter;
    const matchStage = !stageFilter || p.pipeline_status === stageFilter;
    const matchSearch =
      searchQuery === "" ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.short_summary ?? "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchDept && matchStage && matchSearch;
  });

  if (loadingDetail) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />

      <main className="pt-[72px]">
        {/* ── Detail View ── */}
        {selectedProject ? (
          <div className="max-w-5xl mx-auto px-6 py-10">
            <button
              onClick={() => navigate("/projects")}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
            >
              <ArrowLeft size={16} /> Back to Projects
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {/* Image */}
              <div className="lg:col-span-3">
                <div className="relative rounded-2xl overflow-hidden aspect-[16/10]">
                  <img
                    src={getProjectImage(
                      selectedProject.department,
                      selectedProject.short_summary ?? "",
                      selectedProject.name
                    )}
                    alt={selectedProject.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                    <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full">
                      {selectedProject.department}
                    </span>
                    <span
                      className={`text-xs font-medium px-3 py-1 rounded-full border ${
                        STATUS_COLOR[selectedProject.pipeline_status] ??
                        "bg-muted text-muted-foreground"
                      }`}
                    >
                      {STATUS_LABEL[selectedProject.pipeline_status] ?? selectedProject.pipeline_status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Info */}
              <div className="lg:col-span-2 flex flex-col gap-5">
                <h1 className="font-display text-2xl lg:text-3xl text-foreground leading-snug">
                  {selectedProject.name}
                </h1>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  {selectedProject.short_summary ??
                    selectedProject.general_objective ??
                    "No description available."}
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-card border border-border rounded-xl p-4">
                    <Users size={16} className="text-primary mb-2" />
                    <p className="text-foreground font-semibold text-sm truncate">
                      {selectedProject.founder_name}
                    </p>
                    <p className="text-muted-foreground text-xs mt-0.5">Founded by</p>
                  </div>
                  {formatFunding(selectedProject.budget_approved, selectedProject.budget_requested) && (
                    <div className="bg-card border border-border rounded-xl p-4">
                      <DollarSign size={16} className="text-primary mb-2" />
                      <p className="text-foreground font-semibold text-sm">
                        {formatFunding(selectedProject.budget_approved, selectedProject.budget_requested)}
                      </p>
                      <p className="text-muted-foreground text-xs mt-0.5">Funding</p>
                    </div>
                  )}
                </div>

                {selectedProject.expected_output && (
                  <div className="bg-card border border-border rounded-xl p-4">
                    <p className="text-muted-foreground text-xs uppercase tracking-wider mb-2">
                      Expected Output
                    </p>
                    <p className="text-foreground text-sm leading-relaxed line-clamp-4">
                      {selectedProject.expected_output}
                    </p>
                  </div>
                )}

                <button className="mt-auto w-full bg-primary text-primary-foreground font-semibold py-3 rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
                  <MessageSquare size={16} /> Connect with Team
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ── Hero ── */}
            <div className="relative bg-card border-b border-border py-20 px-6 overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_hsl(var(--primary)/0.08),_transparent_60%)]" />
              <div className="max-w-6xl mx-auto relative">
                <p className="text-primary text-xs font-semibold uppercase tracking-[4px] mb-4">
                  Innovation Showcase
                </p>
                <h1 className="font-display text-4xl lg:text-5xl text-foreground mb-4 leading-tight">
                  Incubation Projects
                </h1>
                <p className="text-muted-foreground max-w-xl text-base">
                  Discover the ventures actively growing inside the AASTU Innovation Hub —
                  from early-stage prototypes to market-ready businesses.
                </p>
              </div>
            </div>

            {/* ── Search & filters ── */}
            <div className="max-w-6xl mx-auto px-6 pt-8 pb-4">
              <div className="flex flex-col md:flex-row gap-3 md:items-center">
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by project name or summary…"
                    className="w-full bg-card border border-border rounded-xl pl-11 pr-4 py-3.5 text-foreground text-base placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 md:min-w-[280px]">
                  <SlidersHorizontal size={16} className="text-muted-foreground hidden sm:block" aria-hidden />
                  <label className="sr-only" htmlFor="projects-dept-filter">
                    Department
                  </label>
                  <select
                    id="projects-dept-filter"
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="flex-1 min-w-[140px] bg-card border border-border rounded-xl px-3 py-3 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="">All departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="projects-stage-filter">
                    Stage
                  </label>
                  <select
                    id="projects-stage-filter"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                    className="flex-1 min-w-[140px] bg-card border border-border rounded-xl px-3 py-3 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="">All stages</option>
                    <option value="incubating">Incubating</option>
                    <option value="business">Business</option>
                    <option value="graduated">Graduated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ── Grid ── */}
            <div className="max-w-6xl mx-auto px-6 pb-16 pt-4">
              {loading ? (
                <div className="flex items-center justify-center py-32">
                  <Loader2 className="animate-spin text-primary" size={32} />
                </div>
              ) : error ? (
                <div className="text-center py-24 bg-card border border-border rounded-2xl">
                  <Layers size={40} className="text-muted-foreground mx-auto mb-4" />
                  <p className="text-foreground font-semibold mb-1">Something went wrong</p>
                  <p className="text-muted-foreground text-sm">{error}</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-24 bg-card border border-border rounded-2xl">
                  <Search size={40} className="text-muted-foreground mx-auto mb-4" />
                  <p className="text-foreground font-semibold mb-1">No projects found</p>
                  <p className="text-muted-foreground text-sm">
                    Try adjusting your filters or search query
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filtered.map((project, idx) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      index={idx}
                      onClick={() => navigate(`/projects/${project.id}`)}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {!selectedProject && <Footer />}
    </div>
  );
}

/* ── Card component ── */
interface CardProps {
  project: Project;
  index: number;
  onClick: () => void;
}

function ProjectCard({ project, index, onClick }: CardProps) {
  const image = getProjectImage(
    project.department,
    project.short_summary ?? "",
    project.name,
    index
  );
  const funding = formatFunding(project.budget_approved, project.budget_requested);

  return (
    <div
      onClick={onClick}
      className="group cursor-pointer bg-card border border-border rounded-2xl overflow-hidden hover:border-primary/40 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
    >
      {/* Image */}
      <div className="relative aspect-[16/10] overflow-hidden">
        <img
          src={image}
          alt={project.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        {/* Overlaid badges */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="bg-primary text-primary-foreground text-[11px] font-semibold px-2.5 py-1 rounded-full truncate max-w-[60%]">
            {project.department}
          </span>
          <span
            className={`text-[11px] font-medium px-2.5 py-1 rounded-full border backdrop-blur-sm ${
              STATUS_COLOR[project.pipeline_status] ?? "bg-white/10 text-white border-white/20"
            }`}
          >
            {STATUS_LABEL[project.pipeline_status] ?? project.pipeline_status}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-5">
        <h3 className="text-foreground font-semibold text-base mb-2 group-hover:text-primary transition-colors line-clamp-1">
          {project.name}
        </h3>
        <p className="text-muted-foreground text-sm leading-relaxed line-clamp-2 mb-4">
          {project.short_summary ?? "No description available."}
        </p>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Users size={13} />
            <span className="truncate max-w-[120px]">{project.founder_name}</span>
          </div>
          {funding && (
            <div className="flex items-center gap-1 text-primary font-medium">
              <DollarSign size={12} />
              <span>{funding}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
