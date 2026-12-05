import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { User, Lock } from 'lucide-react'
import { Button, Card, Input, Logo } from '../components/ui'
import { ThemeToggle } from '../components/Topbar'
import { useAuth } from '../store/app'
import { HOME } from '../config/nav'

export default function Login() {
  const { user, login } = useAuth()
  const [l, setL] = useState(''), [p, setP] = useState(''), [err, setErr] = useState('')
  if (user) return <Navigate to={HOME[user.role]} replace />
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!login(l, p)) setErr('Неверный логин или пароль')
  }
  return (
    <div className="relative grid min-h-full place-items-center p-4">
      <ThemeToggle className="absolute right-4 top-4" />
      <Card className="w-full max-w-sm">
        <form onSubmit={submit} className="space-y-4">
          <div className="flex justify-center py-2"><Logo /></div>
          <h1 className="text-center text-xl font-extrabold">Вход в систему</h1>
          <Input label="Логин" icon={User} value={l} onChange={(e) => { setL(e.target.value); setErr('') }} autoFocus autoComplete="username" />
          <Input label="Пароль" icon={Lock} type="password" value={p} onChange={(e) => { setP(e.target.value); setErr('') }} error={err} autoComplete="current-password" />
          <Button type="submit" className="w-full" big>Войти</Button>
          <p className="text-center text-xs text-muted">admin / admin · operator / operator · keeper / keeper</p>
        </form>
      </Card>
    </div>
  )
}
