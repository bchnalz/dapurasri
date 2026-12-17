import { RouterProvider } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { router } from '@/routes'
import { ReloadPrompt } from '@/components/ReloadPrompt'

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-center" richColors closeButton duration={2000} />
      <ReloadPrompt />
    </>
  )
}
