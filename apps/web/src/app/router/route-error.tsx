import { useMatches } from '@tanstack/react-router';

import { UnexpectedErrorPage } from '@/pages/error';

/** 라우터 기본 에러 화면. 에러가 난 라우트 자리에만 그려져 앱 셸의 헤더와 하단 탭은 남는다. */
export function RouteError() {
  const matches = useMatches();
  const isInAppShell = matches.some((match) => match.routeId === '/_authenticated/_app-shell');
  const isBottomTabBarHidden = matches.some((match) => match.staticData.hideBottomTabBar);

  return <UnexpectedErrorPage hasBottomTabBar={isInAppShell && !isBottomTabBarHidden} />;
}
