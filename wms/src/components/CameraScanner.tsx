import { useEffect, useRef, useState } from 'react'
import { CameraOff, Loader2 } from 'lucide-react'

// BarcodeDetector есть не во всех lib.dom — описываем минимум сами
interface Detected { rawValue: string; format: string }
interface Detector { detect(src: CanvasImageSource): Promise<Detected[]> }
interface DetectorCtor { new (o?: { formats?: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> }

interface Props {
  active: boolean
  onCode: (code: string, format: string) => void
  onError?: (message: string) => void
}

/**
 * Камера + нативный BarcodeDetector (EAN-13 и QR). Работает в Chrome/Edge/Android и в Electron.
 * Нужен HTTPS или localhost. Если камера/детектор недоступны — показывает причину,
 * а экран сканирования остаётся рабочим через ручной ввод и эмуляцию.
 */
export function CameraScanner({ active, onCode, onError }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'idle' | 'starting' | 'on' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  const onCodeRef = useRef(onCode); onCodeRef.current = onCode
  const onErrorRef = useRef(onError); onErrorRef.current = onError

  useEffect(() => {
    if (!active) { setState('idle'); return }
    let stop = false
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const fail = (m: string) => { if (stop) return; setState('error'); setMsg(m); onErrorRef.current?.(m) }

    ;(async () => {
      const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      if (!navigator.mediaDevices?.getUserMedia) return fail('Камера недоступна: нужен HTTPS или localhost')
      if (!Ctor) return fail('Этот браузер не умеет читать коды (нет BarcodeDetector). Используйте ввод вручную или Chrome')
      setState('starting')
      try {
        let formats = ['ean_13', 'qr_code']
        const supported = await Ctor.getSupportedFormats?.()
        if (supported) formats = formats.filter((f) => supported.includes(f))
        if (!formats.length) return fail('Браузер не поддерживает EAN-13 и QR')
        const detector = new Ctor({ formats })
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return }
        const v = video.current
        if (!v) return
        v.srcObject = stream
        await v.play()
        setState('on')
        const tick = async () => {
          if (stop) return
          try {
            if (v.readyState >= 2) {
              const found = await detector.detect(v)
              if (found[0]?.rawValue) onCodeRef.current(found[0].rawValue, found[0].format)
            }
          } catch { /* кадр не распознан — пробуем следующий */ }
          timer = setTimeout(tick, 150)
        }
        void tick()
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ''
        fail(name === 'NotAllowedError' ? 'Доступ к камере запрещён' : name === 'NotFoundError' ? 'Камера не найдена' : 'Не удалось запустить камеру')
      }
    })()

    return () => {
      stop = true
      if (timer) clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      if (video.current) video.current.srcObject = null
    }
  }, [active])

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-card bg-black">
      <video ref={video} playsInline muted className="h-full w-full object-cover" />
      {state === 'on' && (
        <>
          <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-white/70" />
          <i className="scanline" />
        </>
      )}
      {state !== 'on' && (
        <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white/80">
          {state === 'starting' ? <span className="flex items-center gap-2"><Loader2 size={18} className="animate-spin" /> Запуск камеры…</span>
            : state === 'error' ? <span className="flex flex-col items-center gap-2"><CameraOff size={28} />{msg}</span>
            : <span>Камера выключена</span>}
        </div>
      )}
    </div>
  )
}
