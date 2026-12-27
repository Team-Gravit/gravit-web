import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRecording } from './use-recording';

const stopTrack = vi.fn();
const stream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
const getUserMedia = vi.fn<() => Promise<MediaStream>>();

class FakeMediaRecorder {
  static isTypeSupported = () => true;
  state: RecordingState = 'inactive';
  mimeType = 'audio/mp4';
  onstop: (() => void) | null = null;
  ondataavailable: ((event: BlobEvent) => void) | null = null;

  constructor(readonly stream: MediaStream) {}

  start() {
    this.state = 'recording';
  }

  pause() {
    this.state = 'paused';
  }

  resume() {
    this.state = 'recording';
  }

  stop() {
    this.state = 'inactive';
    // 실제 브라우저처럼 stop 이벤트는 나중에 온다.
    queueMicrotask(() => this.onstop?.());
  }
}

beforeEach(() => {
  stopTrack.mockReset();
  getUserMedia.mockReset().mockResolvedValue(stream);
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

describe('useRecording', () => {
  it('녹음을 멈추면 마이크를 끄고 onStop 을 호출한다', async () => {
    const onStop = vi.fn();
    const { result } = renderHook(() => useRecording({ onStop }));
    await act(() => result.current.startRecording());

    await act(async () => {
      await result.current.stopRecording();
    });

    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it.each(['녹음 중', '일시정지 중'])(
    '%s 화면을 나가면 마이크를 끄고 onStop 은 호출하지 않는다',
    async (phase) => {
      const onStop = vi.fn();
      const { result, unmount } = renderHook(() => useRecording({ onStop }));
      await act(() => result.current.startRecording());
      if (phase === '일시정지 중') {
        act(() => result.current.pauseRecording());
      }

      unmount();
      await Promise.resolve();

      expect(stopTrack).toHaveBeenCalledTimes(1);
      expect(onStop).not.toHaveBeenCalled();
    },
  );

  it('권한을 기다리는 동안 화면을 나가면 뒤늦게 켜진 마이크를 끄고 녹음하지 않는다', async () => {
    let allowMicrophone: (value: MediaStream) => void = () => {};
    getUserMedia.mockReturnValue(
      new Promise((resolve) => {
        allowMicrophone = resolve;
      }),
    );
    const onStart = vi.fn();
    const { result, unmount } = renderHook(() => useRecording({ onStart }));
    const starting = result.current.startRecording();

    unmount();
    allowMicrophone(stream);
    await starting;

    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });
});
