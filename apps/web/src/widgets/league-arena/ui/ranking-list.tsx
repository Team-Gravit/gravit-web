import type { Ref } from 'react';

import type { LeagueUser } from '@/entities/league';
import { cn } from '@/shared/lib/cn';
import { useDelayedFlag } from '@/shared/lib/use-delayed-flag';
import { CardRetryStatus } from '@/shared/ui/card';
import { PULL_TO_REFRESH_BLOCK_ATTRIBUTE } from '@/shared/ui/pull-to-refresh';

import { useScrollAnchor } from '../lib/use-scroll-anchor';
import { RankingRowSkeleton } from './ranking-row-skeleton';
import { UserRankRow } from './user-rank-row';

const SKELETON_ROW_COUNT = 8;
// 더 불러올 순위가 남은 쪽 끝에 이어 붙이는 스켈레톤 행 수. 미리 불러오기가 늦을 때만 화면에 보인다.
const MORE_SKELETON_ROW_COUNT = 3;
// 이 시간(ms) 이상 로딩이 지속될 때만 스켈레톤을 띄운다. 빠른 응답의 깜빡임 방지.
const SKELETON_DELAY_MS = 300;

export interface RankingListProps {
  users: LeagueUser[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  /** 첫 페이지 로딩 중이면 스켈레톤을 보여준다. */
  isLoading?: boolean;
  /**
   * 내 userId. 주어지면 센터 모드 — 내 행을 중앙에 띄우고 위로도 더 불러온다(내 티어일 때만).
   * 없으면 하단 단방향 무한스크롤.
   */
  myUserId?: number;
  hasPreviousPage?: boolean;
  isFetchingPreviousPage?: boolean;
  onLoadPrevious?: () => void;
  /** 위나 아래 순위를 더 불러오다 실패했는가. 남은 쪽 끝의 스켈레톤을 재시도 버튼으로 바꾼다. */
  hasLoadError?: boolean;
  /** 거부되면 실패로 보고 토스트를 띄운다. */
  onRetryLoadMore?: () => Promise<unknown>;
  onRetryLoadPrevious?: () => Promise<unknown>;
  /** 센터링을 애니메이션으로 보여줄지(첫 진입) 즉시 점프할지(티어 전환 재진입). */
  animateCentering?: boolean;
}

/** 랭킹 행 목록. 센터 모드면 내 순위로 스크롤하고 양방향, 아니면 하단으로만 무한로딩한다. */
export function RankingList({
  users,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  isLoading = false,
  myUserId,
  hasPreviousPage = false,
  isFetchingPreviousPage = false,
  onLoadPrevious = () => {},
  hasLoadError = false,
  onRetryLoadMore = () => Promise.resolve(),
  onRetryLoadPrevious = () => Promise.resolve(),
  animateCentering = true,
}: RankingListProps) {
  const centerMode = myUserId != null;
  const hasUnloadedRowsAbove = centerMode && hasPreviousPage;

  // 로딩이 임계 시간을 넘겨야 스켈레톤을 띄운다(빠른 응답은 그냥 데이터로 채움).
  // 플래그는 로딩이 끝난 뒤 한 번 더 그려야 꺼진다. 그사이 목록이 없으면 useScrollAnchor가 스크롤 준비를
  // 놓치므로 isLoading도 함께 본다.
  const isLoadingDelayed = useDelayedFlag(isLoading, SKELETON_DELAY_MS);
  const showSkeleton = isLoading && isLoadingDelayed;

  const {
    scrollRef,
    topSentinelRef,
    bottomSentinelRef,
    targetRef,
    hasCentered,
    userScrollHandlers,
  } = useScrollAnchor({
    centerMode,
    rowCount: users.length,
    firstRowId: users[0]?.userId ?? null,
    hasTarget: centerMode && users.some((user) => user.userId === myUserId),
    animateCentering,
    hasPreviousPage,
    isFetchingPreviousPage,
    onLoadPrevious,
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
    hasLoadError,
  });

  if (showSkeleton) {
    return (
      <div className="flex w-full flex-col px-4 pt-6 md:px-5.5 md:py-1 gap-3 md:gap-6">
        <SkeletonRows count={SKELETON_ROW_COUNT} />
      </div>
    );
  }

  // 로딩이 끝났는데 랭킹이 비어 있을 때만 안내한다(로딩 중엔 이 문구를 띄우지 않는다).
  if (!isLoading && users.length === 0) {
    return (
      <div className="flex h-full flex-1 items-center justify-center py-10">
        <p className="text-center text-body1-normal text-text-2-w">
          해당 티어의 첫 주인공을 기다리고 있어요.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      {...userScrollHandlers}
      // 받아 둔 목록의 맨 위여도 더 높은 순위가 남아 있으면 새로고침 대신 이어서 불러온다.
      {...(hasUnloadedRowsAbove && { [PULL_TO_REFRESH_BLOCK_ATTRIBUTE]: '' })}
      // 위에 행이 추가될 때의 위치 보정은 useScrollAnchor가 한다. 브라우저의 자동 보정까지 겹치면 두 번 밀린다.
      className="scrollbar-hide px-4 flex h-full flex-col gap-3 overflow-y-auto [overflow-anchor:none] pt-6 pb-3 md:gap-6 md:px-5.5 md:py-1"
    >
      {hasUnloadedRowsAbove && hasCentered && (
        <UnloadedRows
          sentinelRef={topSentinelRef}
          sentinelClassName="bottom-0"
          hasError={hasLoadError}
          onRetry={onRetryLoadPrevious}
        />
      )}
      {users.map((user) => {
        const isMine = user.userId === myUserId;

        return (
          <UserRankRow
            key={user.userId}
            ref={isMine ? targetRef : undefined}
            user={user}
            isMine={isMine}
          />
        );
      })}
      {hasNextPage && (
        <UnloadedRows
          sentinelRef={bottomSentinelRef}
          sentinelClassName="top-0"
          hasError={hasLoadError}
          onRetry={onRetryLoadMore}
        />
      )}
    </div>
  );
}

interface UnloadedRowsProps {
  sentinelRef: Ref<HTMLDivElement>;
  /** 센티넬을 실제 행과 맞닿은 가장자리에 붙인다. 미리 불러오는 거리를 실제 행 기준으로 재기 위해서다. */
  sentinelClassName: 'top-0' | 'bottom-0';
  hasError: boolean;
  onRetry: () => Promise<unknown>;
}

/** 아직 불러오지 않은 순위 자리. 실패해도 스켈레톤 높이를 유지해 보던 순위가 밀리지 않게 한다. */
function UnloadedRows({ sentinelRef, sentinelClassName, hasError, onRetry }: UnloadedRowsProps) {
  return (
    <div className="relative shrink-0">
      {/* 목록의 자식으로 두면 앞뒤로 gap이 한 번씩 더 생겨 스켈레톤과 실제 행의 자리가 어긋난다. */}
      <div ref={sentinelRef} className={cn('absolute h-px w-full', sentinelClassName)} />
      <div className={cn('flex flex-col gap-3 md:gap-6', hasError && 'invisible')}>
        <SkeletonRows count={MORE_SKELETON_ROW_COUNT} />
      </div>
      {hasError && (
        <CardRetryStatus
          sectionName="순위"
          onRetry={onRetry}
          // 기본 문구색은 흰 카드용 회색이라 어두운 리그 배경에서 잘 안 보인다.
          className="absolute inset-0 [&>p]:text-text-2-w"
        />
      )}
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }).map((_, index) => <RankingRowSkeleton key={index} />);
}
