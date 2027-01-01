import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UnexpectedErrorPage } from './unexpected-error-page';

/** 하단 탭이 있는 셸 안에서 `/broken` 화면이 그리다 실패하는 라우터. */
function renderBrokenScreen(hasBottomTabBar: boolean) {
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <Outlet />
        <nav>하단 탭</nav>
      </>
    ),
  });
  const brokenRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/broken',
    component: () => {
      throw new Error('화면 파일을 받지 못함');
    },
  });
  const mainRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/main',
    component: () => <p>메인 화면</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([brokenRoute, mainRoute]),
    history: createMemoryHistory({ initialEntries: ['/broken'] }),
    defaultErrorComponent: () => <UnexpectedErrorPage hasBottomTabBar={hasBottomTabBar} />,
  });
  // 렌더 에러는 React와 라우터가 콘솔에도 남긴다.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<RouterProvider router={router} />);
}

describe('UnexpectedErrorPage', () => {
  it('화면이 그리다 실패하면 하단 탭은 남기고 그 자리에 다시 시도 버튼만 보인다', async () => {
    renderBrokenScreen(true);

    expect(
      await screen.findByRole('heading', { name: '화면을 불러오지 못했어요.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '홈으로' })).not.toBeInTheDocument();
    expect(screen.getByText('하단 탭')).toBeInTheDocument();
  });

  it('하단 탭이 없을 때 「홈으로」를 누르면 메인 화면으로 벗어난다', async () => {
    renderBrokenScreen(false);

    await userEvent.click(await screen.findByRole('link', { name: '홈으로' }));

    expect(await screen.findByText('메인 화면')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
