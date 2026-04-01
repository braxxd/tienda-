import { Outlet } from 'react-router-dom'
import { RegistroManejadoresSesion401 } from '../auth/RegistroManejadoresSesion401'

/** Reparte entre layout público y layout de app (rutas pathless como hermanas). */
export const LayoutRaiz = () => (
  <>
    <RegistroManejadoresSesion401 />
    <Outlet />
  </>
)
