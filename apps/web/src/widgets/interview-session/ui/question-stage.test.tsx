import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AudioPlayerProvider } from '@/shared/ui/audio-player';

import { QuestionStage } from './question-stage';

function renderStage(current: number, content: string) {
  return (
    <AudioPlayerProvider>
      <button type="button">다른 버튼</button>
      <QuestionStage current={current} total={5} content={content} />
    </AudioPlayerProvider>
  );
}

describe('QuestionStage', () => {
  it('다음 문항으로 바뀌면 새 질문으로 포커스가 간다', () => {
    const { rerender } = render(renderStage(1, '첫 질문'));
    screen.getByRole('button', { name: '다른 버튼' }).focus();

    rerender(renderStage(2, '둘째 질문'));

    expect(screen.getByText('둘째 질문')).toHaveFocus();
  });
});
