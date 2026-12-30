import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LeagueUser } from '@/entities/league';
import { PullToRefresh } from '@/shared/ui/pull-to-refresh';

import { RankingList, type RankingListProps } from './ranking-list';
import type { UserRankRowProps } from './user-rank-row';

const MY_USER_ID = 57;

vi.mock('./ranking-row-skeleton', () => ({
  RankingRowSkeleton: () => <div data-testid="skeleton-row" />,
}));
vi.mock('./user-rank-row', () => ({
  UserRankRow: ({ user, ref }: UserRankRowProps) => <div ref={ref}>{`row-${user.userId}`}</div>,
}));

function renderRankingList(props: Partial<RankingListProps>) {
  const users = [{ userId: MY_USER_ID }] as LeagueUser[];
  const { container } = render(
    <PullToRefresh onRefresh={() => Promise.resolve()}>
      <RankingList
        users={users}
        hasNextPage={false}
        isFetchingNextPage={false}
        onLoadMore={() => {}}
        {...props}
      />
    </PullToRefresh>,
  );

  /** 목록 맨 위에서 아래로 당긴 뒤의 새로고침 상태. */
  function pullRow() {
    const row = screen.getByText(`row-${MY_USER_ID}`);
    fireEvent.touchStart(row, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 0, clientY: 100 }] });
    return container.querySelector('[data-slot="pull-to-refresh"]')?.getAttribute('data-status');
  }

  return { pullRow };
}

describe('RankingList', () => {
  beforeEach(() => {
    // jsdom 에는 scrollIntoView 가 없다.
    Element.prototype.scrollIntoView = vi.fn();
    // jsdom 에는 IntersectionObserver 가 없다. 여기서는 불러오기를 일으키지 않는다.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('내 티어에서 위 순위가 남아 있으면 맨 위에서 당겨도 시작하지 않는다', () => {
    const { pullRow } = renderRankingList({ myUserId: MY_USER_ID, hasPreviousPage: true });

    expect(pullRow()).toBe('idle');
  });

  it('1위까지 불러왔으면 맨 위에서 당길 때 시작한다', () => {
    const { pullRow } = renderRankingList({ myUserId: MY_USER_ID, hasPreviousPage: false });

    expect(pullRow()).toBe('pulling');
  });

  it('다른 티어는 1위부터 보여주므로 hasPreviousPage 와 무관하게 시작한다', () => {
    const { pullRow } = renderRankingList({ hasPreviousPage: true });

    expect(pullRow()).toBe('pulling');
  });

  describe('첫 진입에 위아래 순위 불러오기', () => {
    const onLoadPrevious = vi.fn();
    const onLoadMore = vi.fn();
    const props: RankingListProps = {
      users: [{ userId: MY_USER_ID }] as LeagueUser[],
      myUserId: MY_USER_ID,
      hasPreviousPage: true,
      isFetchingPreviousPage: false,
      onLoadPrevious,
      hasNextPage: true,
      isFetchingNextPage: false,
      onLoadMore,
    };

    beforeEach(() => {
      onLoadPrevious.mockClear();
      onLoadMore.mockClear();
    });

    it('스켈레톤이 뜰 만큼 응답이 늦어도 위 순위를 불러온다', () => {
      vi.useFakeTimers();
      const { rerender } = render(<RankingList {...props} users={[]} isLoading />);
      act(() => vi.advanceTimersByTime(1000));

      rerender(<RankingList {...props} />);
      vi.useRealTimers();

      expect(onLoadPrevious).toHaveBeenCalledTimes(1);
    });

    it('위 순위를 불러오는 중에는 아래 순위를 요청하지 않고, 끝나면 요청한다', () => {
      const { rerender } = render(<RankingList {...props} />);
      expect(onLoadPrevious).toHaveBeenCalledTimes(1);

      rerender(<RankingList {...props} isFetchingPreviousPage />);
      expect(onLoadMore).not.toHaveBeenCalled();

      rerender(<RankingList {...props} />);
      expect(onLoadMore).toHaveBeenCalledTimes(1);
    });
  });

  describe('더 불러올 순위가 남은 쪽의 스켈레톤 행', () => {
    const baseProps: RankingListProps = {
      users: [{ userId: MY_USER_ID }] as LeagueUser[],
      hasNextPage: false,
      isFetchingNextPage: false,
      onLoadMore: () => {},
    };

    it('아래 순위가 남아 있으면 마지막 행 뒤에 보여준다', () => {
      render(<RankingList {...baseProps} hasNextPage />);

      const lastRow = screen.getByText(`row-${MY_USER_ID}`);
      const [skeletonRow] = screen.getAllByTestId('skeleton-row');
      expect(lastRow.compareDocumentPosition(skeletonRow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('위 순위가 남아 있으면 센터링이 끝난 뒤 첫 행 앞에 보여준다', () => {
      vi.useFakeTimers();
      // 티어를 다시 골라 들어온 경우라 불러오기 없이 바로 센터링한다.
      render(
        <RankingList
          {...baseProps}
          myUserId={MY_USER_ID}
          hasPreviousPage
          animateCentering={false}
        />,
      );
      expect(screen.queryByTestId('skeleton-row')).not.toBeInTheDocument();

      act(() => vi.runAllTimers());
      vi.useRealTimers();

      const firstRow = screen.getByText(`row-${MY_USER_ID}`);
      const [skeletonRow] = screen.getAllByTestId('skeleton-row');
      expect(firstRow.compareDocumentPosition(skeletonRow)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
    });

    it('위아래를 모두 불러왔으면 보여주지 않는다', () => {
      render(<RankingList {...baseProps} />);

      expect(screen.queryByTestId('skeleton-row')).not.toBeInTheDocument();
    });
  });

  describe('더 불러오기에 실패했을 때', () => {
    it('자동 요청을 멈추고, 다시 시도를 누르면 onRetryLoadMore 를 호출한다', async () => {
      // 목록 끝이 항상 미리 불러오기 범위 안에 있는 상황을 만든다.
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(private callback: IntersectionObserverCallback) {}
          observe() {
            this.callback(
              [{ isIntersecting: true }] as IntersectionObserverEntry[],
              this as unknown as IntersectionObserver,
            );
          }
          disconnect() {}
        },
      );
      const onLoadMore = vi.fn();
      const onRetryLoadMore = vi.fn(() => Promise.resolve());
      const props: RankingListProps = {
        users: [{ userId: MY_USER_ID }] as LeagueUser[],
        hasNextPage: true,
        isFetchingNextPage: false,
        onLoadMore,
        onRetryLoadMore,
      };
      const { rerender } = render(<RankingList {...props} />);
      expect(onLoadMore).toHaveBeenCalledTimes(1);

      rerender(<RankingList {...props} isFetchingNextPage />);
      rerender(<RankingList {...props} hasLoadError />);
      expect(onLoadMore).toHaveBeenCalledTimes(1);

      await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
      expect(onRetryLoadMore).toHaveBeenCalledTimes(1);
    });
  });

  describe('미리 불러오는 방향', () => {
    const rootMargins: (string | undefined)[] = [];
    const onLoadPrevious = vi.fn();
    const onLoadMore = vi.fn();

    /** 위아래 순위가 모두 남은 내 티어 목록을 센터링이 끝난 상태로 그린다. */
    function renderCenteredList() {
      vi.useFakeTimers();
      render(
        <RankingList
          users={[{ userId: MY_USER_ID }] as LeagueUser[]}
          myUserId={MY_USER_ID}
          animateCentering={false}
          hasPreviousPage
          onLoadPrevious={onLoadPrevious}
          hasNextPage
          isFetchingNextPage={false}
          onLoadMore={onLoadMore}
        />,
      );
      act(() => vi.runAllTimers());
      vi.useRealTimers();
      return screen.getByText(`row-${MY_USER_ID}`);
    }

    function drag(row: HTMLElement, distance: number) {
      fireEvent.touchStart(row, { touches: [{ clientX: 0, clientY: 100 }] });
      fireEvent.touchMove(row, { touches: [{ clientX: 0, clientY: 100 + distance }] });
    }

    function stubObserver(isIntersecting: boolean) {
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          private targets: Element[] = [];
          constructor(
            private callback: IntersectionObserverCallback,
            options?: IntersectionObserverInit,
          ) {
            rootMargins.push(options?.rootMargin);
          }
          observe(target: Element) {
            this.targets.push(target);
            if (this.targets.length < 2) return;
            this.callback(
              this.targets.map((item) => ({
                target: item,
                isIntersecting,
              })) as unknown as IntersectionObserverEntry[],
              this as unknown as IntersectionObserver,
            );
          }
          disconnect() {}
        },
      );
    }

    beforeEach(() => {
      rootMargins.length = 0;
      onLoadPrevious.mockClear();
      onLoadMore.mockClear();
    });

    it('목록을 움직이기 전에는 어느 쪽도 미리 불러오지 않는다', () => {
      stubObserver(false);
      renderCenteredList();

      expect(rootMargins.at(-1)).toBe('0px 0px 0px');
    });

    it('손가락을 아래로 끌면 위쪽만, 위로 끌면 아래쪽만 미리 불러온다', () => {
      stubObserver(false);
      const row = renderCenteredList();

      drag(row, 50);
      expect(rootMargins.at(-1)).toMatch(/^[1-9]\d*px 0px 0px$/);

      drag(row, -50);
      expect(rootMargins.at(-1)).toMatch(/^0px 0px [1-9]\d*px$/);
    });

    it('위아래 끝이 동시에 감지되어도 한쪽만 요청한다', () => {
      stubObserver(true);
      renderCenteredList();

      expect(onLoadPrevious.mock.calls.length + onLoadMore.mock.calls.length).toBe(1);
    });
  });
});
