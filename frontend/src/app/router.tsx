import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
} from 'react-router-dom'
import { RutaLoginPublica } from '../auth/RutaLoginPublica'
import { RutaSoloAdmin } from '../auth/RutaSoloAdmin'
import { RutaTicketsLectura } from '../auth/RutaTicketsLectura'
import { RutaTicketsSolicitanteOAdmin } from '../auth/RutaTicketsSolicitanteOAdmin'
import { AppLayout } from '../layouts/AppLayout'
import { ProtectedLayout } from '../layouts/ProtectedLayout'
import { LayoutRaiz } from '../layouts/LayoutRaiz'
import { PublicLayout } from '../layouts/PublicLayout'
import { AppHomePage } from '../pages/AppHomePage'
import { DemoAdjuntoPage } from '../pages/DemoAdjuntoPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PerfilPage } from '../pages/PerfilPage'
import { AdminUsuarioEditarPage } from '../pages/AdminUsuarioEditarPage'
import { AdminUsuarioNuevoPage } from '../pages/AdminUsuarioNuevoPage'
import { AdminUsuariosPage } from '../pages/AdminUsuariosPage'
import { TicketDetallePage } from '../pages/TicketDetallePage'
import { TicketNuevoPage } from '../pages/TicketNuevoPage'
import { TicketsPage } from '../pages/TicketsPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LayoutRaiz />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/login" replace />,
          },
          // 7.1 — /login público: RutaLoginPublica + bootstrap de sesión
          { path: 'login', element: <RutaLoginPublica /> },
        ],
      },
      {
        // 7.3 — rutas bajo ProtectedLayout: sin sesión → /login con state.from
        element: <ProtectedLayout />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: 'app', element: <AppHomePage /> },
              {
                element: <RutaTicketsLectura />,
                children: [
                  { path: 'tickets', element: <TicketsPage /> },
                  { path: 'tickets/:ticketId', element: <TicketDetallePage /> },
                ],
              },
              {
                element: <RutaTicketsSolicitanteOAdmin />,
                children: [{ path: 'tickets/nuevo', element: <TicketNuevoPage /> }],
              },
              {
                path: 'perfil',
                element: <PerfilPage />,
              },
              { path: 'demo/adjunto', element: <DemoAdjuntoPage /> },
              {
                element: <RutaSoloAdmin />,
                children: [
                  { path: 'admin/usuarios', element: <AdminUsuariosPage /> },
                  { path: 'admin/usuarios/nuevo', element: <AdminUsuarioNuevoPage /> },
                  { path: 'admin/usuarios/:id', element: <AdminUsuarioEditarPage /> },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export const AppRouter = () => <RouterProvider router={router} />
