import { useUI } from '../store/useUI.js'

export default function Toast() {
  const msg = useUI(s => s.toastMsg)
  const act = useUI(s => s.toastAct)
  const undo = () => { useUI.getState().toast(''); act.fn() }
  return <div id="toast" role="status" className={(msg ? 'show' : '') + (act ? ' act' : '')}>
    {msg}{act && <button onClick={undo}>{act.label}</button>}
  </div>
}
