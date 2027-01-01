import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';

import error404Illustration from './assets/error-404.svg';
import loadFailedMascot from './assets/load-failed-mascot.webp';

const ILLUSTRATIONS = {
  404: error404Illustration,
} as const;

export type ErrorStatusCode = keyof typeof ILLUSTRATIONS;

export interface ErrorStatusProps {
  /** 상태 코드 그림. 코드로 나눌 수 없는 에러는 비워 두면 불러오기 실패 마스코트를 보여준다. */
  code?: ErrorStatusCode;
  title: string;
  descriptionLines: string[];
  actions: ReactNode;
  /** 모바일 버튼 자리. `bottom`은 화면 맨 아래, `inline`은 안내 바로 아래다. 데스크톱은 항상 안내 아래다. */
  actionsPlacement?: 'bottom' | 'inline';
  className?: string;
}

export function ErrorStatus({
  code,
  title,
  descriptionLines,
  actions,
  actionsPlacement = 'bottom',
  className,
}: ErrorStatusProps) {
  return (
    <div
      data-slot="error-status"
      className={cn(
        'flex flex-1 flex-col items-center justify-center md:flex-none md:gap-6',
        className,
      )}
    >
      <div
        className={cn(
          'flex flex-col items-center justify-center px-4 md:flex-none md:gap-6',
          actionsPlacement === 'bottom' ? 'flex-1 gap-10' : 'gap-6',
        )}
      >
        {code ? (
          <img src={ILLUSTRATIONS[code]} alt="" className="w-43 md:w-60" />
        ) : (
          <img src={loadFailedMascot} alt="" className="w-24 md:w-40" />
        )}
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-heading1 text-text-1 md:text-title3 md:text-text-2">{title}</h1>
          <p className="text-body2-normal text-text-4 md:text-body1-normal">
            {descriptionLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>
      </div>
      <div
        className={cn(
          'flex gap-3 md:w-auto md:gap-4 md:p-0',
          actionsPlacement === 'bottom' ? 'w-full px-4 pt-5 pb-safe-5' : 'pt-6',
        )}
      >
        {actions}
      </div>
    </div>
  );
}
