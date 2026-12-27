import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';

import {
  failFromNative,
  installNativeBridgeStub,
  respondFromNative,
  uninstallNativeBridgeStub,
} from '@/shared/api/mocks/native-bridge';
import { server } from '@/shared/api/mocks/server';
import { readPushDeviceId } from '@/entities/push-device';

import { usePushRegistration } from './use-push-registration';

function captureRegistrations() {
  const registrations: unknown[] = [];
  server.use(
    http.post('*/api/v1/fcm-tokens', async ({ request }) => {
      registrations.push(await request.json());
      return new HttpResponse(null, { status: 200 });
    }),
  );
  return registrations;
}

// 요청이 가지 않았음을 확인하기 전에 이어지는 비동기 처리가 끝날 시간을 준다.
function flushPending() {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

afterEach(() => {
  localStorage.clear();
  uninstallNativeBridgeStub();
});

describe('usePushRegistration', () => {
  it('알림을 허용하면 앱이 준 토큰과 기기 식별자를 IOS로 등록한다', async () => {
    const registrations = captureRegistrations();
    const nativeBridge = installNativeBridgeStub({ platform: 'ios' });
    renderHook(() => usePushRegistration());

    const request = nativeBridge.readLastRequest();
    expect(request.type).toBe('PUSH_REGISTER');
    respondFromNative(request.id, { status: 'granted', token: 'fcm-1', deviceId: 'device-1' });

    await waitFor(() =>
      expect(registrations).toEqual([{ deviceId: 'device-1', fcmToken: 'fcm-1', platform: 'IOS' }]),
    );
    // 로그아웃할 때 서버에 보낼 값이다.
    expect(readPushDeviceId()).toBe('device-1');
  });

  it('알림을 거부하면 등록하지 않는다', async () => {
    const registrations = captureRegistrations();
    const nativeBridge = installNativeBridgeStub({ platform: 'ios' });
    renderHook(() => usePushRegistration());

    respondFromNative(nativeBridge.readLastRequest().id, { status: 'denied' });
    await flushPending();

    expect(registrations).toEqual([]);
    expect(readPushDeviceId()).toBeNull();
  });

  it('푸시를 모르는 이전 앱이면 경고 없이 넘어간다', async () => {
    const registrations = captureRegistrations();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const nativeBridge = installNativeBridgeStub({ platform: 'ios' });
    renderHook(() => usePushRegistration());

    failFromNative(nativeBridge.readLastRequest().id, 'UNSUPPORTED');
    await flushPending();

    expect(registrations).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('브라우저에서는 아무 요청도 보내지 않는다', async () => {
    const registrations = captureRegistrations();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    await flushPending();

    expect(registrations).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });
});
