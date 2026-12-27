import { isNativeVersionBelow } from '@repo/bridge-protocol';

/** 마이크 권한과 화면 안 영상 재생이 들어간 첫 앱 버전. 이보다 낮은 앱에서는 면접을 진행할 수 없다. */
const INTERVIEW_MIN_APP_VERSION = '1.1.0';

/** 헤더와 하단 탭바가 공유하는 경로와 레이블. */
export interface NavItem {
  to: '/main' | '/learning' | '/league' | '/my' | '/interview';
  label: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/main', label: '홈' },
  { to: '/learning', label: '학습' },
  { to: '/interview', label: 'AI면접' },
  { to: '/league', label: '리그' },
  { to: '/my', label: '마이그래빗' },
];

/** 지금 환경에서 보여줄 메뉴. 면접을 지원하지 않는 앱 버전에서는 AI면접을 뺀다. */
export function getNavItems(): readonly NavItem[] {
  if (isNativeVersionBelow(navigator.userAgent, INTERVIEW_MIN_APP_VERSION)) {
    return NAV_ITEMS.filter((item) => item.to !== '/interview');
  }

  return NAV_ITEMS;
}
