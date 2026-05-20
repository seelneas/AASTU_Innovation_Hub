const IMAGES = {
  health:
    "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&q=80&auto=format&fit=crop",
  agri:
    "https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&q=80&auto=format&fit=crop",
  finance:
    "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80&auto=format&fit=crop",
  education:
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&q=80&auto=format&fit=crop",
  iot:
    "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80&auto=format&fit=crop",
  mobile:
    "https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=800&q=80&auto=format&fit=crop",
  ai:
    "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=800&q=80&auto=format&fit=crop",
  environment:
    "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=800&q=80&auto=format&fit=crop",
  transport:
    "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=800&q=80&auto=format&fit=crop",
  defaults: [
    "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800&q=80&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&q=80&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&q=80&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&q=80&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&q=80&auto=format&fit=crop",
  ],
};

export function getProjectImage(
  department = "",
  summary = "",
  name = "",
  index = 0
): string {
  const text = `${department} ${summary} ${name}`.toLowerCase();

  if (/health|medical|medi|hospital|clinic|doctor|patient|telemedicine|pharma|biomedical/.test(text))
    return IMAGES.health;
  if (/agri|farm|soil|crop|plant|food|harvest|livestock|irrigation|crop/.test(text))
    return IMAGES.agri;
  if (/pay|bank|financ|fintech|money|transaction|wallet|loan|insurance|invest/.test(text))
    return IMAGES.finance;
  if (/learn|school|teach|student|education|curriculum|course|study|academic|lms/.test(text))
    return IMAGES.education;
  if (/iot|sensor|hardware|circuit|electronic|embedded|arduino|raspberry|firmware/.test(text))
    return IMAGES.iot;
  if (/mobile|android|ios|smartphone/.test(text))
    return IMAGES.mobile;
  if (/\bai\b|machine.?learning|deep.?learning|neural|nlp|data.?sci|analytic|predict|computer.?vision/.test(text))
    return IMAGES.ai;
  if (/environ|sustain|climate|green|solar|energy|power|renewable|clean/.test(text))
    return IMAGES.environment;
  if (/transport|logistics|supply.?chain|delivery|vehicle|drone|fleet/.test(text))
    return IMAGES.transport;

  return IMAGES.defaults[index % IMAGES.defaults.length];
}
