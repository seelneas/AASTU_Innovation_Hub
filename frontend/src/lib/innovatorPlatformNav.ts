/** Innovator dashboard navigation — shared with AI guide context */
export const INNOVATOR_PLATFORM_NAV = [
  { label: 'Dashboard', path: '/dashboard/innovator', description: 'Overview, stats, and quick status' },
  { label: 'Apply', path: '/dashboard/innovator/apply', description: 'Submit or edit innovation application (when window is open)' },
  { label: 'My Startup', path: '/dashboard/innovator?tab=startup', description: 'Startup profile, pipeline stage, mentor info' },
  { label: 'Competitions', path: '/dashboard/innovator?tab=competitions', description: 'Competition participation (after prototyping stage)' },
  { label: 'Incubation', path: '/dashboard/innovator?tab=incubation', description: 'Incubation documents, proposals, agreements' },
  { label: 'Advisors', path: '/dashboard/innovator/advisors', description: 'Browse and connect with advisors' },
  { label: 'Events', path: '/dashboard/innovator?tab=events', description: 'University events, RSVP, bus tracking' },
  { label: 'Resources', path: '/dashboard/innovator?tab=resources', description: 'Request equipment, space, or other resources' },
  { label: 'Notifications', path: '/notifications', description: 'Alerts from mentors, coordinators, and the system' },
  { label: 'Profile', path: '/profile', description: 'Account name, phone, and avatar' },
  { label: 'Settings', path: '/settings', description: 'Password and security settings' },
  { label: 'Welcome walkthrough', path: '/dashboard/innovator/welcome', description: 'Program introduction for new innovators' },
  { label: 'Innovator Guide (help page)', path: '/guide/innovator', description: 'Written step-by-step program guide' },
] as const;
