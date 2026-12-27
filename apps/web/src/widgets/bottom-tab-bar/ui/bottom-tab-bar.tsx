import { Link, useLocation } from '@tanstack/react-router';

import { getNavItems } from '@/shared/config';
import { cn } from '@/shared/lib/cn';

import { TAB_ICONS } from '../model/nav';

export function BottomTabBar() {
  const { pathname } = useLocation();

  return (
    <nav
      data-slot="bottom-tab-bar"
      aria-label="하단 탭"
      // 탭 높이는 그대로 두고 홈 인디케이터 영역만큼 아래를 비운다.
      className="fixed inset-x-0 bottom-0 z-40 box-content h-(--bottom-tab-height) bg-white pb-(--safe-area-bottom) shadow-[0_4px_7px_rgba(0,0,0,0.1)]"
    >
      <ul className="flex h-full items-center justify-around">
        {getNavItems().map((item) => {
          const { idle: Icon, active: ActiveIcon } = TAB_ICONS[item.to];
          // /friends 처럼 마이그래빗에서 파생된 별도 경로는 마이그래빗 탭을 활성으로 본다.
          const forceActive = item.to === '/my' && pathname.startsWith('/friends');

          return (
            <li key={item.to} className="w-1/4">
              <Link to={item.to} className="flex flex-col items-center justify-center gap-1">
                {({ isActive }) => {
                  const active = isActive || forceActive;
                  return (
                    <>
                      {active ? <ActiveIcon /> : <Icon />}
                      <span className={cn('text-caption1', active ? 'text-main' : 'text-icon')}>
                        {item.label}
                      </span>
                    </>
                  );
                }}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
