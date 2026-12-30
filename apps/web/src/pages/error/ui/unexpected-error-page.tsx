import { Link } from '@tanstack/react-router';

import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { ErrorStatus } from '@/shared/ui/error-status';

const TITLE = '화면을 불러오지 못했어요.';
const CAUSE = '일시적인 문제가 생겼어요.';
const DESKTOP_ACTION_CLASS = 'md:h-12 md:w-auto md:flex-none md:px-10 md:text-body1-normal';

function handleRetryClick() {
  // 배포로 화면 파일이 사라졌으면 라우터만 다시 돌려서는 새 파일을 찾지 못한다. 문서부터 새로 받는다.
  window.location.reload();
}

export interface UnexpectedErrorPageProps {
  /** 하단 탭이 함께 보이는지. 보이면 홈으로 갈 길이 이미 있으므로 다시 시도만 둔다. */
  hasBottomTabBar?: boolean;
}

/** 화면을 그리다 난 에러를 받는 에러 화면. 시안은 없다 (2026-12-30 확인). */
export function UnexpectedErrorPage({ hasBottomTabBar = false }: UnexpectedErrorPageProps) {
  return (
    <div
      role="alert"
      data-slot="unexpected-error-page"
      className={cn(
        // 모바일: 셸 안팎 어디에 그려져도 높이가 같도록 화면에 고정한다.
        'fixed inset-0 flex flex-col bg-bg-0',
        hasBottomTabBar && 'pb-[calc(var(--bottom-tab-height)+var(--safe-area-bottom))]',
        'md:static md:min-h-[80dvh] md:items-center md:justify-center md:bg-transparent md:pb-0',
      )}
    >
      {/* 데스크톱: 배경이 중간에 끊기지 않게 화면 전체에 깐다. */}
      <div aria-hidden className="fixed inset-0 -z-10 hidden bg-bg-2 md:block" />
      {hasBottomTabBar ? (
        <ErrorStatus
          title={TITLE}
          descriptionLines={[CAUSE, '잠시 후 다시 시도해 주세요.']}
          actionsPlacement="inline"
          actions={
            <Button
              type="button"
              size="cta"
              className={cn('w-auto', DESKTOP_ACTION_CLASS)}
              onClick={handleRetryClick}
            >
              다시 시도
            </Button>
          }
        />
      ) : (
        <ErrorStatus
          title={TITLE}
          descriptionLines={[CAUSE, '다시 시도하거나 홈으로 이동해 주세요.']}
          actions={
            <>
              <Button
                asChild
                variant="stroke-neutral"
                size="cta"
                className={cn('flex-1', DESKTOP_ACTION_CLASS)}
              >
                <Link to="/main">홈으로</Link>
              </Button>
              <Button
                type="button"
                size="cta"
                className={cn('flex-1', DESKTOP_ACTION_CLASS)}
                onClick={handleRetryClick}
              >
                다시 시도
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
