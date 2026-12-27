// 한 기기에서 여러 계정을 쓸 수 있어 동의를 계정별로 남긴다.
// OpenAI에 보내는 항목이나 받는 곳이 바뀌면 버전을 올려 다시 동의를 받는다.
const AI_CONSENT_KEY_PREFIX = 'gravit.interview-ai-consent.v1.';

export function hasAiConsent(userId: number): boolean {
  return localStorage.getItem(`${AI_CONSENT_KEY_PREFIX}${userId}`) !== null;
}

export function saveAiConsent(userId: number): void {
  localStorage.setItem(`${AI_CONSENT_KEY_PREFIX}${userId}`, new Date().toISOString());
}
