export const INNOVATOR_GUIDE_CONSENT_KEY = 'aastu_innovator_guide_ai_consent_v1';
export const INNOVATOR_GUIDE_TERMS_ANCHOR = 'innovator-ai-assistant';
export const INNOVATOR_GUIDE_TERMS_PATH = `/legal/terms-of-service#${INNOVATOR_GUIDE_TERMS_ANCHOR}`;

export function hasInnovatorGuideConsent(): boolean {
  try {
    return localStorage.getItem(INNOVATOR_GUIDE_CONSENT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setInnovatorGuideConsent(): void {
  try {
    localStorage.setItem(INNOVATOR_GUIDE_CONSENT_KEY, 'true');
  } catch {
    /* ignore */
  }
}
