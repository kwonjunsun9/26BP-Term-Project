import { useState } from 'react'
import { RotateCw } from 'lucide-react'

// 다시 시도 버튼: 둥근 화살표 아이콘만 보이고, 누르면 아이콘이 돌면서 다시 불러옵니다.
export default function RetryButton({ label = '다시 시도', onRetry }: { label?: string; onRetry: () => void }) {
  const [spinning, setSpinning] = useState(false)
  return (
    <button
      type="button"
      className="retry-spin"
      aria-label={label}
      title={label}
      data-spinning={spinning || undefined}
      onClick={() => {
        setSpinning(true)
        onRetry()
      }}
    >
      <RotateCw size={20} strokeWidth={2.25} aria-hidden="true" />
    </button>
  )
}
