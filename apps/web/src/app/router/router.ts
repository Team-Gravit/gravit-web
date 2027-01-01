import { createRouter } from '@tanstack/react-router';

import { queryClient } from '../query/query-client';
import { routeTree } from '../routeTree.gen';
import { RouteError } from './route-error';
import { SCROLL_TO_TOP_SELECTORS } from './scroll-restoration';

export const router = createRouter({
  routeTree,
  context: {
    queryClient,
  },
  // 새 이동은 맨 위, 뒤로·앞으로는 떠날 때 위치로 복원한다 (sessionStorage 에 저장).
  scrollRestoration: true,
  // 라우터는 기본으로 window 만 맨 위로 올린다. 이 앱은 레이아웃의 상자가 스크롤하므로 함께 지정한다.
  scrollToTopSelectors: SCROLL_TO_TOP_SELECTORS,
  defaultPreloadStaleTime: 0,
  // 지정하지 않으면 라우터의 영어 화면(Something went wrong!)이 앱 전체를 덮는다.
  defaultErrorComponent: RouteError,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }

  /** 라우트가 앱 셸에 전달하는 정적 메타. 셸 레이아웃이 `useMatches()`로 읽는다. */
  interface StaticDataRouteOption {
    /** 데스크톱 헤더 표면. 기본 `solid`. */
    headerVariant?: 'overlay' | 'solid';
    /** 좁은 화면에서 하단 탭 바와 콘텐츠 여백을 숨긴다. */
    hideBottomTabBar?: boolean;
    /** 앱의 시계·배터리 글자색. 맨 위 배경이 어두우면 `light`. 기본 `dark`. */
    statusBarStyle?: 'light' | 'dark';
    /** 브라우저 상단 색. 기본은 흰색이며, `null`이면 색 지정을 해제한다. */
    browserTopColor?: string | null;
    /** 앱(iOS)에서 왼쪽 끝을 밀어 뒤로 가기를 허용하는지. 기본 `true`. 하위 라우트가 상속한다. */
    swipeBack?: boolean;
  }
}

declare module '@tanstack/history' {
  /** 라우터 이동에 함께 전달하는 화면 흐름 정보. */
  interface HistoryState {
    /** 온보딩 제출 직후 완료 화면으로 이동했는지 여부. */
    fromOnboarding?: boolean;
    /** 레슨 제출 직후 결과 화면으로 이동했는지 여부. */
    fromLessonSubmission?: boolean;
    /** 결과 화면에서 출발한 유닛으로 돌아갈 수 있는지 판단하는 데 사용한다. */
    launchedFromUnitId?: number;
  }
}
