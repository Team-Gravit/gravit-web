import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import { HomeIcon } from '@/shared/ui/icon';
import { IconButton } from '@/shared/ui/icon-button';

import type { SessionSetupProgress } from '../model/session-setup-rules';
import { SetupProgress } from './setup-progress';

interface SetupStepFrameProps {
  title: string;
  description?: string;
  headingAlign?: 'left' | 'center';
  desktopHeadingAlign?: 'left' | 'center';
  headingClassName?: string;
  progress: SessionSetupProgress | null;
  onExit: () => void;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * 설정 단계의 공통 틀. 제목·본문·하단 버튼을 받아 배치한다.
 * 긴 화면에서도 홈과 이전/다음 버튼을 사용할 수 있도록 상단 바와 하단 버튼을 sticky로 둔다.
 */
export function SetupStepFrame({
  title,
  description,
  headingAlign = 'center',
  desktopHeadingAlign = headingAlign,
  headingClassName,
  progress,
  onExit,
  children,
  footer,
}: SetupStepFrameProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 단계를 옮기면 누른 버튼이 사라지거나 비활성화돼 포커스를 잃는다. 새 단계의 제목에서 다시 시작하게 한다.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <div className="flex min-h-dvh flex-col bg-bg-2">
      {/*
        스크롤한 본문이 헤더 뒤로 비치지 않도록 페이지 배경 위에 시안의 반투명 흰색을 겹친다.
      */}
      <header className="sticky top-0 z-10 box-content flex h-12 shrink-0 items-center border-b border-divider-1 bg-bg-0 px-3 pt-(--safe-area-top) md:h-18 md:bg-bg-2 md:bg-linear-to-r md:from-white/20 md:to-white/20 md:px-7">
        <IconButton
          icon={HomeIcon}
          aria-label="AI면접 홈으로 이동"
          onClick={onExit}
          className="rounded-none text-icon md:size-8"
        />
      </header>

      {/*
        진행 단계가 있으면 데스크톱에서 위아래로 60px을 띄운다.
        진행 단계가 없으면 본문을 세로 중앙에 두고, 낮은 화면에서는 제목과 본문 간격을 줄인다.
      */}
      <main className="flex flex-1 flex-col md:items-center md:px-8">
        <div
          className={cn(
            'flex w-full flex-1 flex-col items-center gap-8 px-4 py-10 md:max-w-300 md:gap-0 md:p-0',
            // 모바일 진행 단계는 상단 바에서 20px 아래에 둔다(시안).
            progress ? 'pt-5' : 'md:justify-center md:py-10',
          )}
        >
          {progress && <SetupProgress progress={progress} className="md:my-15" />}
          {/* 로딩·오류 표시가 제목 아래 남은 공간의 가운데에 오도록 본문 높이를 늘린다. */}
          <div
            className={cn(
              'flex w-full flex-1 flex-col gap-8',
              !description && 'md:gap-[clamp(--spacing(8),6vh,--spacing(15))]',
              !progress && 'md:flex-none',
            )}
          >
            <div
              className={cn(
                'flex w-full flex-col gap-2 md:gap-4',
                headingAlign === 'left' ? 'text-left' : 'text-center',
                desktopHeadingAlign === 'left' ? 'md:text-left' : 'md:text-center',
                headingClassName,
              )}
            >
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-heading2 text-text-1 outline-none md:text-display2"
              >
                {title}
              </h1>
              {description && (
                <p className="text-caption1 text-text-3 md:text-heading1">{description}</p>
              )}
            </div>
            {/* Tab으로 이동한 선택지가 sticky 상단 바와 하단 버튼 뒤에 가려지지 않게 여백을 두고 스크롤한다. */}
            <div className="flex w-full flex-1 flex-col [&_input]:scroll-mt-32 [&_input]:scroll-mb-50">
              {children}
            </div>
          </div>
        </div>

        {/* 짧은 본문에서는 화면 바닥에, 긴 본문에서는 스크롤 중에도 하단에 표시한다. */}
        <footer className="sticky bottom-0 flex w-full gap-3 bg-bg-2 px-4 pt-5 pb-safe-5 md:max-w-300 md:justify-end md:px-0 md:pt-3 md:pb-10">
          {footer}
        </footer>
      </main>
    </div>
  );
}
