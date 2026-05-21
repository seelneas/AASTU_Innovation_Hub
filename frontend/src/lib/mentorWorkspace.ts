export type MentorStartupPanel =
  | 'overview'
  | 'evaluations'
  | 'documents'
  | 'award-letters'
  | 'grants'
  | 'resources';

export type MentorStartupActions = {
  evaluations: number;
  documents: number;
  grants: number;
  resources: number;
  award_letters: number;
};

export type MentorStartupSummary = {
  id: string;
  name: string;
  founder_name: string;
  department: string;
  pipeline_stage: number;
  pipeline_status: string;
  actions: MentorStartupActions;
  total: number;
};

export type MentorActionSummary = {
  applications_pending: number;
  startups: MentorStartupSummary[];
  totals: MentorStartupActions & { startups: number };
};

export const MENTOR_PANELS: { id: MentorStartupPanel; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'evaluations', label: 'Evaluations' },
  { id: 'documents', label: 'Documents' },
  { id: 'award-letters', label: 'Award letter' },
  { id: 'grants', label: 'Grants' },
  { id: 'resources', label: 'Resources' },
];

export function mentorStartupPath(startupId: string, panel: MentorStartupPanel = 'overview'): string {
  const params = new URLSearchParams({ tab: 'startups', startup: startupId, panel });
  return `/dashboard/mentor?${params.toString()}`;
}

export function mentorStartupsListPath(): string {
  return '/dashboard/mentor?tab=startups';
}

export function actionCountForPanel(actions: MentorStartupActions, panel: MentorStartupPanel): number {
  switch (panel) {
    case 'evaluations':
      return actions.evaluations;
    case 'documents':
      return actions.documents;
    case 'award-letters':
      return actions.award_letters;
    case 'grants':
      return actions.grants;
    case 'resources':
      return actions.resources;
    default:
      return 0;
  }
}
