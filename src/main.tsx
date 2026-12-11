import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import App from './App'
import './styles.css'

// 마지막 입력이 터치·마우스면 초점 테두리를 숨기고, 키보드로 움직이면 다시 보인다.
// (Safari는 대화상자를 열거나 코드가 초점을 옮길 때 손가락으로 눌러도 테두리를 그린다.)
const keyboardKeys = new Set(['Tab', 'Enter', ' ', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])
addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer' }, true)
addEventListener('keydown', (event) => {
  if (keyboardKeys.has(event.key)) document.documentElement.dataset.input = 'keyboard'
}, true)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
