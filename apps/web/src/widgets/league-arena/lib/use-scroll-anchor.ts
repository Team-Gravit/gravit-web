import {
  type TouchEvent,
  type WheelEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

// 첫 진입 smooth 스크롤은 `scrollend`로 끝을 안다. 스크롤할 거리가 없으면 이벤트가 오지 않아 상한을 둔다.
const CENTER_SCROLL_MAX_WAIT_MS = 2000;
// `scrollend`가 없는 브라우저(iOS 26.2 미만)는 끝을 알 수 없어 대략의 시간만큼 기다린다.
const CENTER_SCROLL_ESTIMATE_MS = 600;

// 목록 끝이 이만큼 가까워지면 다음 순위를 미리 불러온다. 모바일 기준 약 16행(한 페이지는 10행)이다.
// 튕기는 스크롤을 흉내 내 600px와 비교해 정했다 (#482 측정).
const PRELOAD_DISTANCE_PX = 1200;
// 손가락이 이만큼 움직여야 스크롤 방향으로 본다. 탭할 때의 흔들림을 거른다.
const TOUCH_DIRECTION_THRESHOLD_PX = 6;

interface UseScrollAnchorParams {
  /** 내 순위를 중앙에 띄우는 모드(내 티어일 때만 true). false면 하단 단방향 무한스크롤만 한다. */
  centerMode: boolean;
  /** 현재 목록의 행 수. 페이지 로드 변화를 감지하는 안정 신호. */
  rowCount: number;
  /** 목록 첫 행의 식별자. 상단 prepend를 감지해 스크롤 위치를 보정하는 기준. */
  firstRowId: number | null;
  /** 센터링 대상(내 행)이 현재 렌더돼 있는가. */
  hasTarget: boolean;
  /** 센터링을 애니메이션으로 보여줄지(첫 진입) 즉시 점프할지(티어 전환 재진입). */
  animateCentering: boolean;

  hasPreviousPage: boolean;
  isFetchingPreviousPage: boolean;
  onLoadPrevious: () => void;

  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;

  /** 마지막 불러오기가 실패했는가. 자동으로 다시 부르면 실패가 끝없이 반복되므로 재시도 전까지 멈춘다. */
  hasLoadError: boolean;
}

/** 스크롤이 멈추면 onSettle을 한 번 부른다. 반환한 함수를 부르면 대기를 취소한다. */
function waitForScrollSettle(
  container: HTMLElement,
  isAnimated: boolean,
  onSettle: () => void,
): () => void {
  const supportsScrollEnd = 'onscrollend' in container;
  const animatedWait = supportsScrollEnd ? CENTER_SCROLL_MAX_WAIT_MS : CENTER_SCROLL_ESTIMATE_MS;
  const timer = window.setTimeout(settle, isAnimated ? animatedWait : 0);
  container.addEventListener('scrollend', settle);

  function cancel() {
    clearTimeout(timer);
    container.removeEventListener('scrollend', settle);
  }
  function settle() {
    cancel();
    onSettle();
  }

  return cancel;
}

/**
 * 리그 랭킹 리스트의 스크롤을 담당한다.
 *
 * - 센터 모드: 진입 시 위·아래 한 페이지씩 버퍼를 채운 뒤 내 행을 중앙으로 스크롤한다
 *   (첫 진입은 부드럽게, 티어 전환 재진입은 즉시). 센터링이 끝나면 상·하단 센티넬로 양방향 로딩을 켠다.
 * - 센터링 중에 옵저버를 켜면 상단 prepend가 일어나 그 보정이 스크롤을 밀어 애니메이션을 끊으므로,
 *   스크롤이 멈춘 뒤에 옵저버를 켠다.
 * - 상단 prepend는 보이는 위치가 아래로 튀므로, 늘어난 높이만큼 scrollTop을 더해 보정한다
 *   (paint 전에 해야 깜빡이지 않아 useLayoutEffect).
 * - 미리 불러오기는 사용자가 움직이는 방향으로만 한다. `userScrollHandlers`가 방향을 알아낸다.
 * - 비(非)센터 모드: 하단 센티넬만으로 아래로만 더 불러온다.
 *
 * 반환한 ref를 스크롤 컨테이너·상/하단 센티넬·내 행에 각각 붙이고, `userScrollHandlers`를 컨테이너에 펼친다.
 * 목록 위의 스켈레톤 행은 `hasCentered`가 true일 때부터 그려야 높이 보정이 맞는다.
 */
export function useScrollAnchor({
  centerMode,
  rowCount,
  firstRowId,
  hasTarget,
  animateCentering,
  hasPreviousPage,
  isFetchingPreviousPage,
  onLoadPrevious,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  hasLoadError,
}: UseScrollAnchorParams) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);

  // 양방향 로딩을 켜도 되는지. 센터링이 끝난 순간 이미 미리 불러오기 범위 안일 수 있어, state로 두고
  // 옵저버를 다시 걸어 현재 위치부터 판단하게 한다.
  const [hasCentered, setHasCentered] = useState(false);
  // 센터링이 끝난 렌더에서 목록 위에 스켈레톤 행이 붙는다. 그 높이를 한 번 보정하기 위한 체크.
  const wasCenteredRef = useRef(false);
  // 사용자가 목록을 움직이는 방향. 그 방향만 미리 불러와 안 볼 순위까지 받지 않는다. 움직이기 전이나
  // 반대 방향은 끝이 화면에 들어올 때만 불러온다.
  const [scrollDirection, setScrollDirection] = useState<'up' | 'down' | null>(null);
  const touchStartYRef = useRef(0);
  // 센터링을 한 번만 시작하기 위한 가드.
  const centeringStartedRef = useRef(false);
  const cancelSettleWaitRef = useRef<(() => void) | null>(null);

  // 진입 버퍼링을 방향별로 한 번씩만 요청하기 위한 체크.
  const prevBufferedRef = useRef(false);
  const nextBufferedRef = useRef(false);

  // prepend 보정용: 직전 렌더의 첫 행 식별자와 컨테이너 높이.
  const prevFirstRowIdRef = useRef<number | null>(null);
  const prevScrollHeightRef = useRef(0);

  // 무한 쿼리는 요청을 하나만 유지해서, 한쪽을 불러오는 중에 반대쪽을 요청하면 앞의 요청이 취소된다.
  const isFetchingPage = isFetchingPreviousPage || isFetchingNextPage;

  // --- 진입 센터링: (첫 진입만) 위/아래 버퍼 확보 후 내 행을 중앙으로 ---
  useLayoutEffect(() => {
    if (!centerMode || centeringStartedRef.current) return;
    const container = scrollRef.current;
    const target = targetRef.current;
    if (!container || !target || !hasTarget) return;

    // 버퍼링은 첫 진입(animate)에서만. 재진입은 이미 캐시된 이웃 위에서 바로 센터한다 — 재진입마다
    // fetch를 돌리면 빠른 티어 전환 중 비동기 로딩이 센터 타이밍과 엇갈려 위치가 어긋난다.
    if (animateCentering) {
      if (isFetchingPage) return;
      if (hasPreviousPage && !prevBufferedRef.current) {
        prevBufferedRef.current = true;
        onLoadPrevious();
        return;
      }
      if (hasNextPage && !nextBufferedRef.current) {
        nextBufferedRef.current = true;
        onLoadMore();
        return;
      }
    }

    // 버퍼가 준비됐거나 더 받을 페이지가 없음 → 중앙 정렬. 이후 prepend 보정의 기준점도 지금 값으로.
    centeringStartedRef.current = true;
    prevScrollHeightRef.current = container.scrollHeight;
    prevFirstRowIdRef.current = firstRowId;
    target.scrollIntoView({ behavior: animateCentering ? 'smooth' : 'auto', block: 'center' });

    // 즉시 점프(재진입)는 바로 켜도 안전하고, smooth(첫 진입)는 스크롤이 끝난 뒤 켠다.
    cancelSettleWaitRef.current = waitForScrollSettle(container, animateCentering, () =>
      setHasCentered(true),
    );
  }, [
    centerMode,
    hasTarget,
    animateCentering,
    firstRowId,
    hasPreviousPage,
    onLoadPrevious,
    hasNextPage,
    onLoadMore,
    isFetchingPage,
  ]);

  // 언마운트 시 대기를 정리한다. 다시 마운트되면(StrictMode) 센터링부터 새로 한다.
  useEffect(() => {
    return () => {
      cancelSettleWaitRef.current?.();
      centeringStartedRef.current = false;
    };
  }, []);

  // --- 상단 prepend 스크롤 보정 (센터링 이후에만) ---
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const isPrepend =
      prevFirstRowIdRef.current !== null && firstRowId !== prevFirstRowIdRef.current;

    const isTopSkeletonAdded = hasCentered && !wasCenteredRef.current;

    if (hasCentered && (isPrepend || isTopSkeletonAdded)) {
      // 위에 끼워진 행 높이만큼 scrollTop 을 밀어 보이는 위치를 고정한다.
      container.scrollTop += container.scrollHeight - prevScrollHeightRef.current;
    }

    wasCenteredRef.current = hasCentered;
    prevFirstRowIdRef.current = firstRowId;
    prevScrollHeightRef.current = container.scrollHeight;
  }, [hasCentered, firstRowId, rowCount]);

  // --- 상·하단 센티넬: 끝이 가까워지면 더 불러오기 ---
  useEffect(() => {
    const root = scrollRef.current;
    // 센터 모드 진입 중(센터링 전)에는 버퍼링을 명시 호출이 맡는다.
    const isReady = !centerMode || hasCentered;
    if (!root || !isReady || isFetchingPage || hasLoadError) return;

    const topMargin = scrollDirection === 'up' ? PRELOAD_DISTANCE_PX : 0;
    const bottomMargin = scrollDirection === 'down' ? PRELOAD_DISTANCE_PX : 0;
    // 옵저버를 하나만 둔다. 둘로 나누면 위아래가 동시에 울려 나중 요청이 앞의 요청을 취소한다.
    const observer = new IntersectionObserver(
      (entries) => {
        const reached = entries.find((entry) => entry.isIntersecting);
        if (!reached) return;

        if (reached.target === topSentinelRef.current) {
          onLoadPrevious();
        } else {
          onLoadMore();
        }
      },
      { root, rootMargin: `${topMargin}px 0px ${bottomMargin}px` },
    );
    if (hasPreviousPage && topSentinelRef.current) observer.observe(topSentinelRef.current);
    if (hasNextPage && bottomSentinelRef.current) observer.observe(bottomSentinelRef.current);
    return () => observer.disconnect();
  }, [
    centerMode,
    hasCentered,
    scrollDirection,
    hasPreviousPage,
    hasNextPage,
    isFetchingPage,
    onLoadPrevious,
    onLoadMore,
    hasLoadError,
    rowCount,
  ]);

  // 센터링·위치 보정도 scroll 이벤트를 내므로, 사용자가 움직인 것인지는 터치와 휠로 구분한다.
  const userScrollHandlers = {
    onTouchStart: (event: TouchEvent) => {
      touchStartYRef.current = event.touches[0].clientY;
    },
    onTouchMove: (event: TouchEvent) => {
      const deltaY = event.touches[0].clientY - touchStartYRef.current;
      if (Math.abs(deltaY) < TOUCH_DIRECTION_THRESHOLD_PX) return;
      // 손가락을 아래로 끌면 목록은 위로 올라간다.
      setScrollDirection(deltaY > 0 ? 'up' : 'down');
    },
    onWheel: (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      setScrollDirection(event.deltaY < 0 ? 'up' : 'down');
    },
  };

  return {
    scrollRef,
    topSentinelRef,
    bottomSentinelRef,
    targetRef,
    hasCentered,
    userScrollHandlers,
  };
}
