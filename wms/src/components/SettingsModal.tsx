import { useState } from 'react'
import { Modal, Button, Input, Segmented } from './ui'
import { useAuth, useTheme, useToast } from '../module/hooks'

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { theme, toggle } = useTheme()
  const { user, changePassword } = useAuth()
  const push = useToast((s) => s.push)
  const [oldP, setOld] = useState(''), [newP, setNew] = useState(''), [rep, setRep] = useState(''), [err, setErr] = useState('')
  const close = () => { setOld(''); setNew(''); setRep(''); setErr(''); onClose() }
  const submit = async () => {
    if (newP !== rep) return setErr('Пароли не совпадают')
    const e = await changePassword!(oldP, newP)
    if (e) return setErr(e)
    push('Пароль изменён', 'ok'); close()
  }
  return (
    <Modal open={open} onClose={close} title="Настройки">
      <div className="space-y-5">
        <div>
          <div className="mb-1 text-sm font-medium text-muted">Тема оформления</div>
          <Segmented value={theme} onChange={(v) => v !== theme && toggle()} options={[{ v: 'light', l: 'Светлая' }, { v: 'dark', l: 'Тёмная' }]} />
        </div>
        {changePassword && <div className="space-y-3 border-t border-line pt-4">
          <div className="font-bold">Смена пароля <span className="font-normal text-muted">· {user?.login}</span></div>
          <Input label="Текущий пароль" type="password" value={oldP} onChange={(e) => { setOld(e.target.value); setErr('') }} />
          <Input label="Новый пароль" type="password" value={newP} onChange={(e) => { setNew(e.target.value); setErr('') }} />
          <Input label="Повторите новый пароль" type="password" value={rep} onChange={(e) => { setRep(e.target.value); setErr('') }} error={err} />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={close}>Закрыть</Button>
            <Button onClick={submit} disabled={!oldP || !newP || !rep}>Сменить пароль</Button>
          </div>
        </div>}
      </div>
    </Modal>
  )
}
