import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000
const UPDATE_TOAST_ID = 'pwa-update'

export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return
      const checkForUpdate = async () => {
        if (registration.installing || !navigator.onLine) return
        try {
          const resp = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } })
          if (resp.status === 200) await registration.update()
        } catch {
          // offline / jaringan bermasalah: coba lagi di cek berikutnya
        }
      }
      setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate()
      })
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    toast.info('Versi baru tersedia', {
      id: UPDATE_TOAST_ID,
      description: 'Muat ulang untuk memakai versi terbaru.',
      duration: Infinity,
      closeButton: false,
      action: {
        label: 'Muat ulang',
        onClick: () => updateServiceWorker(true),
      },
    })
  }, [needRefresh, updateServiceWorker])

  return null
}
