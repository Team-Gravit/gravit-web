import { Outlet, createFileRoute, useMatches } from '@tanstack/react-router';

import { APP_SHELL_SCROLL_RESTORATION_ID } from '@/app/router/scroll-restoration';
import { cn } from '@/shared/lib/cn';
import { usePushRegistration } from '@/features/push-register';
import { UnexpectedErrorPage } from '@/pages/error';
import { BottomTabBar } from '@/widgets/bottom-tab-bar';
import { Header, type HeaderVariant } from '@/widgets/header';
import { NotificationPopover } from '@/widgets/notification';

export const Route = createFileRoute('/_authenticated/_app-shell')({
  component: AppShell,
  // 셸 자체가 실패하면 하단 탭도 없으므로 홈 버튼이 있는 화면을 쓴다.
  errorComponent: () => <UnexpectedErrorPage />,
});

/**
 * 가장 깊은 라우트의 `headerVariant`를 사용하고, 없으면 부모 값을 거슬러 올라가 상속한다.
 * 어느 라우트에도 지정되지 않았으면 `solid`를 사용한다.
 */
function AppShell() {
  // 온보딩을 마친 사용자만 이 셸에 들어오므로 가입 도중에는 알림 권한을 묻지 않는다.
  usePushRegistration();

  const matches = useMatches();
  const headerVariant: HeaderVariant =
    [...matches].reverse().find((match) => match.staticData.headerVariant)?.staticData
      .headerVariant ?? 'solid';
  // 일부 자식 화면은 앱 셸 안에서도 모바일 전체 화면으로 동작한다.
  const isBottomTabBarHidden = matches.some((match) => match.staticData.hideBottomTabBar);

  return (
    <div className="h-dvh overflow-hidden">
      {/*
        앱 캔버스 배경. 블록 배경색(bg-bg-2)이 아니라 전용 -z-20 레이어로 둔다.
        - 일반 페이지: 이 회색이 콘텐츠 뒤(고정 헤더 뒤 영역 포함)로 비쳐 흰/회색 seam을 없앤다.
        - full-bleed 배경 페이지(리그): 자기 배경(-z-10)이 이 위를 덮는다.
        블록 배경으로 칠하면 -z-10 리그 배경을 가려버리므로 레이어로 분리한다.
      */}
      <div aria-hidden className="fixed inset-0 -z-20 bg-bg-2" />

      <div className="hidden md:block">
        <Header variant={headerVariant} notificationSlot={<NotificationPopover />} />
      </div>

      {/*
        콘텐츠 영역이 앱 셸의 스크롤을 소유한다. 패딩은 고정 바텀탭과 solid 헤더에
        콘텐츠가 가리지 않게 하며, overlay 헤더는 히어로와 겹치도록 상단 패딩을 두지 않는다.
        iOS 고무줄 튕김은 끈다. 제목 막대까지 끌려 내려가 위에 회색 틈이 생기기 때문이다.
        당겨서 새로고침이 필요한 탭 루트는 PullToRefresh로 제목 막대 아래만 내린다.
      */}
      <div
        data-scroll-restoration-id={APP_SHELL_SCROLL_RESTORATION_ID}
        className={cn(
          'h-full overflow-y-auto overscroll-y-none md:pb-0',
          // 탭바가 없으면 탭바 대신 화면이 홈 인디케이터 영역을 비운다.
          isBottomTabBarHidden
            ? 'pb-(--safe-area-bottom)'
            : 'pb-[calc(var(--bottom-tab-height)+var(--safe-area-bottom))]',
          headerVariant === 'solid' && 'md:pt-(--desktop-header-height)',
        )}
      >
        <Outlet />
      </div>

      {isBottomTabBarHidden ? null : (
        <div className="md:hidden">
          <BottomTabBar />
        </div>
      )}
    </div>
  );
}
