import type { UseCapabilitiesResult } from '../workbench/useCapabilities'
import './header.css'

interface HeaderProps {
  capabilities: UseCapabilitiesResult
}

function capabilitiesLabel(capabilities: UseCapabilitiesResult): string {
  if (capabilities.status === 'loading') return '偵測後端中…'
  if (capabilities.status === 'unavailable') return '後端：未連接（網頁版基本功能仍可用）'
  return `後端：${capabilities.capabilities.mode === 'desktop' ? '桌面版（本機）' : '雲端轉檔服務'}`
}

export function Header({ capabilities }: HeaderProps) {
  return (
    <header className="app-header">
      <span className="app-header__brand">
        <span className="app-header__logo" aria-hidden="true">
          📄
        </span>
        PDFlow
      </span>
      <span className="app-header__capabilities">{capabilitiesLabel(capabilities)}</span>
    </header>
  )
}
