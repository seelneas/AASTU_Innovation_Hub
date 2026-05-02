import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowLeft,
  ExternalLink,
  Users,
  DollarSign,
  MessageSquare,
} from "lucide-react";
import LandingNavbar from "@/components/LandingNavbar";
import Footer from "@/sections/Footer";

const allProjects = [
  {
    id: 1,
    title: "MediConnect Ethiopia",
    tag: "HealthTech",
    stage: "Build",
    description:
      "A telemedicine platform connecting rural Ethiopian communities with specialist doctors in Addis Ababa.",
    team: "Abebe T. & Sara M.",
    image: "/images/project-mediconnect.jpg",
    funding: "$15,000",
    tech: ["React Native", "Node.js", "MongoDB"],
    fullDescription:
      "MediConnect Ethiopia bridges the healthcare gap between rural communities and urban specialists. The platform enables video consultations, prescription management, and health record tracking. With over 500 consultations completed in the pilot phase, the venture is now seeking seed funding to expand to 5 additional regions.",
  },
  {
    id: 2,
    title: "AgriSense",
    tag: "AgriTech",
    stage: "Ideation",
    description:
      "IoT-based soil monitoring sensors that provide real-time analytics to smallholder farmers via SMS.",
    team: "Dawit K. & Helen B.",
    image: "/images/project-agrisense.jpg",
    funding: "$8,000",
    tech: ["IoT", "Python", "Twilio"],
    fullDescription:
      "AgriSense empowers smallholder farmers with affordable soil monitoring technology. Low-cost IoT sensors collect data on moisture, nutrients, and pH levels, sending actionable insights to farmers via SMS. The solution has already been tested with 50 farmers in the Oromia region.",
  },
  {
    id: 3,
    title: "PayLink",
    tag: "FinTech",
    stage: "Graduation",
    description:
      "A peer-to-peer payment application enabling seamless money transfers between Ethiopian university innovators.",
    team: "Yonas G. & Betelhem A.",
    image: "/images/project-paylink.jpg",
    funding: "$25,000",
    tech: ["Flutter", "Firebase", "Stripe API"],
    fullDescription:
      "PayLink simplifies campus transactions by enabling instant peer-to-peer transfers, bill splitting, and merchant payments. With 2,000 active users across 3 universities, the platform processes over $50,000 in monthly transactions.",
  },
  {
    id: 4,
    title: "LearnCore",
    tag: "EdTech",
    stage: "Build",
    description:
      "An adaptive learning management system tailored for Ethiopian STEM curriculum with offline-first architecture.",
    team: "Mikiyas L. & Kidist T.",
    image: "/images/project-learncore.jpg",
    funding: "$12,000",
    tech: ["React", "Django", "PostgreSQL"],
    fullDescription:
      "LearnCore is an adaptive LMS designed specifically for the Ethiopian STEM curriculum. Its offline-first architecture ensures innovators can access content even with intermittent internet connectivity. The platform includes interactive simulations, progress tracking, and AI-powered study recommendations.",
  },
];

const filters = ["All", "HealthTech", "AgriTech", "FinTech", "EdTech"];
const stages = ["All", "Ideation", "Build", "Graduation"];

export function ProjectsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selectedProject, setSelectedProject] = useState<number | null>(id ? parseInt(id) : null);
  const [tagFilter, setTagFilter] = useState("All");
  const [stageFilter, setStageFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (id) {
      setSelectedProject(parseInt(id));
      window.scrollTo(0, 0);
    } else {
      setSelectedProject(null);
    }
  }, [id]);

  const handleSelectProject = (projectId: number | null) => {
    if (projectId) {
      navigate(`/projects/${projectId}`);
    } else {
      navigate("/projects");
    }
  };

  const filtered = allProjects.filter((p) => {
    const matchTag = tagFilter === "All" || p.tag === tagFilter;
    const matchStage = stageFilter === "All" || p.stage === stageFilter;
    const matchSearch =
      searchQuery === "" ||
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchTag && matchStage && matchSearch;
  });

  const project = selectedProject
    ? allProjects.find((p) => p.id === selectedProject)
    : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />

      <main className="pt-[72px]">
        {project ? (
          <div className="max-w-6xl mx-auto px-6 py-8">
            <button
              onClick={() => handleSelectProject(null)}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6"
            >
              <ArrowLeft size={18} /> Back to Projects
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div>
                <img
                  src={project.image}
                  alt={project.title}
                  className="w-full aspect-video object-cover rounded-xl"
                />
              </div>

              <div>
                <div className="flex items-center gap-3 mb-4">
                  <span className="bg-primary/20 text-primary text-xs font-medium px-3 py-1 rounded-full border border-primary/30">
                    {project.tag}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    Stage: {project.stage}
                  </span>
                </div>
                <h1 className="font-display text-3xl text-foreground mb-4">
                  {project.title}
                </h1>
                <p className="text-muted-foreground leading-relaxed mb-6">
                  {project.fullDescription}
                </p>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-card border border-border rounded-lg p-4">
                    <DollarSign size={18} className="text-primary mb-2" />
                    <p className="text-foreground font-semibold">
                      {project.funding}
                    </p>
                    <p className="text-muted-foreground text-xs">Funding Raised</p>
                  </div>
                  <div className="bg-card border border-border rounded-lg p-4">
                    <Users size={18} className="text-primary mb-2" />
                    <p className="text-foreground font-semibold">{project.team}</p>
                    <p className="text-muted-foreground text-xs">Founded By</p>
                  </div>
                </div>

                <div className="mb-6">
                  <p className="text-muted-foreground text-sm mb-2">Tech Stack</p>
                  <div className="flex flex-wrap gap-2">
                    {project.tech.map((t) => (
                      <span
                        key={t}
                        className="bg-card border border-border text-foreground text-xs px-3 py-1 rounded-full"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <button className="w-full bg-primary text-primary-foreground font-semibold py-3 rounded-lg hover:scale-[1.02] transition-transform flex items-center justify-center gap-2">
                  <MessageSquare size={18} /> Connect with Team
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="bg-card border-b border-border py-16 px-6">
              <div className="max-w-6xl mx-auto">
                <p className="text-primary text-sm font-medium uppercase tracking-[3px] mb-4">
                  INNOVATION SHOWCASE
                </p>
                <h1 className="font-display text-4xl lg:text-5xl text-foreground mb-4">
                  Explore Graduated Projects
                </h1>
                <p className="text-muted-foreground max-w-2xl">
                  Discover the innovative ventures born in the AASTU Innovation
                  Hub. Filter by industry, development stage, or funding needs.
                </p>
              </div>
            </div>

            <div className="max-w-6xl mx-auto px-6 py-8">
              <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4 mb-8">
                <div className="relative flex-1 w-full lg:w-auto">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search projects..."
                    className="w-full lg:w-80 bg-card border border-border rounded-lg pl-9 pr-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {filters.map((f) => (
                    <button
                      key={f}
                      onClick={() => setTagFilter(f)}
                      className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                        tagFilter === f
                          ? "bg-primary text-primary-foreground font-medium"
                          : "bg-card text-muted-foreground border border-border hover:text-foreground"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    size={16}
                    className="text-muted-foreground"
                  />
                  {stages.map((s) => (
                    <button
                      key={s}
                      onClick={() => setStageFilter(s)}
                      className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                        stageFilter === s
                          ? "bg-primary/10 text-primary border border-primary/30"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filtered.map((project) => (
                  <div
                    key={project.id}
                    onClick={() => handleSelectProject(project.id)}
                    className="group bg-card border border-border rounded-xl overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                  >
                    <div className="aspect-video overflow-hidden">
                      <img
                        src={project.image}
                        alt={project.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <span className="bg-primary/20 text-primary text-xs font-medium px-2 py-0.5 rounded-full border border-primary/10">
                          {project.tag}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {project.stage}
                        </span>
                      </div>
                      <h3 className="text-foreground font-semibold text-lg mb-2 group-hover:text-primary transition-colors">
                        {project.title}
                      </h3>
                      <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                        {project.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">
                          {project.team}
                        </span>
                        <ExternalLink
                          size={14}
                          className="text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="text-center py-16">
                  <Search size={48} className="text-muted-foreground mx-auto mb-4" />
                  <p className="text-foreground text-lg mb-2">No projects found</p>
                  <p className="text-muted-foreground">
                    Try adjusting your filters or search query
                  </p>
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
