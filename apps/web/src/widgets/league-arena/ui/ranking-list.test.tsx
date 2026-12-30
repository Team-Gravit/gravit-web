import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LeagueUser } from '@/entities/league';
import { PullToRefresh } from '@/shared/ui/pull-to-refresh';

import { RankingList, type RankingListProps } from './ranking-list';

const MY_USER_ID = 57;

vi.mock('./user-rank-row', () => ({
  UserRankRow: ({ user }: { user: LeagueUser }) => <div>{`row-${user.userId}`}</div>,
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

describe('RankingList 당겨서 새로고침', () => {
  beforeEach(() => {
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
});
