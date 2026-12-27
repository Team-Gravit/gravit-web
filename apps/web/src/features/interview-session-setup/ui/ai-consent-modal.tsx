import { Button } from '@/shared/ui/button';
import { Modal, ModalDescription, ModalTitle } from '@/shared/ui/modal';

// 개인정보 처리방침의 「개인정보의 국외 이전」 OpenAI 항목과 같은 내용이어야 한다.
const TRANSFER_DETAILS = [
  { label: '보내는 정보', value: '면접 질문, 답변 텍스트, 답변 음성' },
  { label: '받는 곳', value: 'OpenAI (미국)' },
  { label: '쓰는 목적', value: '답변 채점, 음성을 텍스트로 변환' },
  { label: '보관 기간', value: '최대 30일' },
];

interface AiConsentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAgree: () => void;
}

/** 답변을 외부 AI에 보내기 전에 동의를 받는 모달. 시안 없음(2026-12-28 확인). */
export function AiConsentModal({ open, onOpenChange, onAgree }: AiConsentModalProps) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} className="max-w-117.5 p-4 pt-6 md:px-8 md:py-7">
      <div className="flex flex-col gap-7 break-keep">
        <div className="flex flex-col items-center gap-2 text-center">
          <ModalTitle className="text-headline1 md:text-heading1 text-text-1">
            AI가 답변을 채점해요
          </ModalTitle>
          <ModalDescription className="text-label1 md:text-headline1 text-text-4">
            채점을 위해 아래 정보를 외부 AI 서비스에 보내요
          </ModalDescription>
        </div>
        <dl className="flex flex-col gap-3 rounded-12 bg-purple-50 p-4">
          {TRANSFER_DETAILS.map(({ label, value }) => (
            <div key={label} className="flex items-baseline gap-4">
              <dt className="w-20 shrink-0 text-label1 text-text-3">{label}</dt>
              <dd className="min-w-0 text-body2-normal text-text-1">{value}</dd>
            </div>
          ))}
        </dl>
        {/* 처리방침으로 이동하면 선택 초안이 초기화되므로 링크 대신 위치를 안내한다. */}
        <p className="text-label2 text-text-3">
          동의하지 않으면 AI 면접을 이용할 수 없어요. 자세한 내용은 환경설정의 개인정보 처리
          방침에서 볼 수 있어요.
        </p>
        <div className="flex w-full gap-3">
          <Button
            variant="stroke-neutral"
            size="cta"
            className="w-auto min-w-21 shrink-0"
            onClick={() => onOpenChange(false)}
          >
            취소
          </Button>
          <Button size="cta" className="flex-1" onClick={onAgree}>
            동의하고 시작하기
          </Button>
        </div>
      </div>
    </Modal>
  );
}
