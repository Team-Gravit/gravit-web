// 푸시 수신 기기로 등록할 때 쓴 식별자다. 로그아웃할 때 서버가 이 기기의 토큰을 찾아 지우는 데 쓴다.
// 앱을 다시 켠 뒤 로그아웃해도 남아 있도록 저장소에 둔다.
const STORAGE_KEY = 'pushDeviceId';

export function readPushDeviceId(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

export function writePushDeviceId(deviceId: string): void {
  localStorage.setItem(STORAGE_KEY, deviceId);
}

export function clearPushDeviceId(): void {
  localStorage.removeItem(STORAGE_KEY);
}
