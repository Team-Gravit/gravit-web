import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { useInterviewSessionStore } from '@/entities/interview-session';
import { AudioPlayerProvider } from '@/shared/ui/audio-player';

import { TextAnswerButton } from './text-answer-button';

async function openAnswerInput() {
  const user = userEvent.setup();
  const { container } = render(
    <AudioPlayerProvider>
      <TextAnswerButton />
    </AudioPlayerProvider>,
  );
  act(() => {
    container.querySelector('audio')?.dispatchEvent(new Event('ended'));
  });
  await user.click(screen.getByRole('button', { name: '답변 작성하기' }));
  return user;
}

beforeEach(() => {
  useInterviewSessionStore.getState().reset();
});

describe('TextAnswerButton', () => {
  it('「답변 작성하기」를 누르면 입력창으로 포커스가 간다', async () => {
    await openAnswerInput();

    expect(screen.getByRole('textbox', { name: '답변' })).toHaveFocus();
  });

  it('입력하고 「답변 완료하기」를 누르면 앞뒤 공백을 뺀 답변을 저장하고 다음 문항으로 간다', async () => {
    const user = await openAnswerInput();

    await user.keyboard(' 스택은 후입선출이에요 ');
    await user.tab();
    await user.keyboard('{Enter}');

    const { answers, currentIndex } = useInterviewSessionStore.getState();
    expect(answers[1]?.content).toBe('스택은 후입선출이에요');
    expect(currentIndex).toBe(1);
  });
});
