import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SetupStepFrame } from './setup-step-frame';

function renderFrame(title: string) {
  return (
    <SetupStepFrame
      title={title}
      progress={null}
      onExit={() => {}}
      footer={<button type="button">다음</button>}
    >
      본문
    </SetupStepFrame>
  );
}

describe('SetupStepFrame', () => {
  it('단계가 바뀌면 새 단계의 제목으로 포커스가 간다', () => {
    const { rerender } = render(renderFrame('답변 방식'));
    screen.getByRole('button', { name: '다음' }).focus();

    rerender(renderFrame('난이도'));

    expect(screen.getByRole('heading', { name: '난이도' })).toHaveFocus();
  });

  it('같은 단계에서 다시 그려져도 포커스를 빼앗지 않는다', () => {
    const { rerender } = render(renderFrame('답변 방식'));
    const nextButton = screen.getByRole('button', { name: '다음' });
    nextButton.focus();

    rerender(renderFrame('답변 방식'));

    expect(nextButton).toHaveFocus();
  });
});
