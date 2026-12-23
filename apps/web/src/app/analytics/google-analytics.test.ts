import { createElement } from 'react';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { router as appRouter } from '../router/router';
import { startGoogleAnalytics } from './google-analytics';

const GTAG_SCRIPT_SELECTOR = 'script[src*="googletagmanager.com"]';

function renderWithAnalytics(initialPath: string, measurementId: string) {
  const rootRoute = createRootRoute();
  const withdrawRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/withdraw',
    component: () => '탈퇴 화면',
  });
  const unitRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/units/$unitId',
    component: () => '유닛 화면',
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([withdrawRoute, unitRoute]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  }) as unknown as typeof appRouter;

  startGoogleAnalytics(router, measurementId);
  render(createElement(RouterProvider, { router }));

  return router;
}

function getCommands(): unknown[][] {
  return (window.dataLayer ?? []).map((command) => Array.from(command as ArrayLike<unknown>));
}

function getCommandIndex(commandName: string): number {
  return getCommands().findIndex(([name]) => name === commandName);
}

function getViewedPages(): unknown[] {
  return getCommands()
    .filter(([name, eventName]) => name === 'event' && eventName === 'page_view')
    .map(([, , page]) => (page as { page_location: string }).page_location);
}

describe('startGoogleAnalytics', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    delete window.dataLayer;
    document.querySelector(GTAG_SCRIPT_SELECTOR)?.remove();
  });

  it('측정 ID가 없으면 스크립트를 불러오지 않고 아무것도 보내지 않는다', async () => {
    renderWithAnalytics('/withdraw', '');

    await screen.findByText('탈퇴 화면');

    expect(document.querySelector(GTAG_SCRIPT_SELECTOR)).toBeNull();
    expect(window.dataLayer).toBeUndefined();
  });

  it('첫 화면은 page_view 를 직접 보내지 않고 config 앞에 정리한 주소를 설정한다', async () => {
    renderWithAnalytics('/withdraw?mailAuthCode=SECRET', 'G-TEST');
    await waitFor(() => expect(getCommandIndex('config')).toBeGreaterThan(-1));

    const commands = getCommands();
    const pageSetIndex = commands.findIndex(
      ([name, value]) => name === 'set' && typeof value === 'object',
    );
    expect(commands[pageSetIndex]?.[1]).toEqual({
      page_location: `${window.location.origin}/withdraw`,
      page_referrer: '',
    });
    expect(pageSetIndex).toBeLessThan(getCommandIndex('config'));
    expect(getViewedPages()).toEqual([]);
    expect(JSON.stringify(commands)).not.toContain('SECRET');
    expect(document.querySelectorAll(GTAG_SCRIPT_SELECTOR)).toHaveLength(1);
  });

  it('화면을 옮기면 ID를 뺀 라우트 경로로 page_view 를 보낸다', async () => {
    const router = renderWithAnalytics('/withdraw?mailAuthCode=SECRET', 'G-TEST');
    await waitFor(() => expect(getCommandIndex('config')).toBeGreaterThan(-1));

    router.history.push('/units/3');

    await waitFor(() =>
      expect(getViewedPages()).toEqual([`${window.location.origin}/units/$unitId`]),
    );
    expect(JSON.stringify(getCommands())).not.toContain('SECRET');
    expect(document.querySelectorAll(GTAG_SCRIPT_SELECTOR)).toHaveLength(1);
  });

  it('쿼리만 바뀌면 페이지 조회를 다시 보내지 않는다', async () => {
    const router = renderWithAnalytics('/units/3', 'G-TEST');
    await waitFor(() => expect(getCommandIndex('config')).toBeGreaterThan(-1));

    const handleResolved = vi.fn();
    router.subscribe('onResolved', handleResolved);
    router.history.push('/units/3?tab=a');
    await waitFor(() => expect(handleResolved).toHaveBeenCalled());

    expect(getViewedPages()).toEqual([]);
  });
});
