import { House, Paperclip, Ticket, User, Users } from 'lucide-react'
import { ItemNavPrincipal } from './ItemNavPrincipal'

export interface ListaNavAppProps {
  puedeVerTickets: boolean
  esAdmin: boolean
  puedeVerDemoAdjuntos: boolean
}

/**
 * Ítems del menú principal de la app (misma lista en aside escritorio y panel móvil).
 */
export const ListaNavApp = ({
  puedeVerTickets,
  esAdmin,
  puedeVerDemoAdjuntos,
}: ListaNavAppProps) => (
  <>
    <ItemNavPrincipal
      to="/app"
      icon={<House className="h-4 w-4" strokeWidth={2} />}
    >
      Inicio
    </ItemNavPrincipal>
    {puedeVerTickets ? (
      <ItemNavPrincipal
        to="/tickets"
        end={false}
        icon={<Ticket className="h-4 w-4" strokeWidth={2} />}
      >
        Mis tickets
      </ItemNavPrincipal>
    ) : null}
    <ItemNavPrincipal
      to="/perfil"
      icon={<User className="h-4 w-4" strokeWidth={2} />}
    >
      Perfil
    </ItemNavPrincipal>
    {esAdmin ? (
      <ItemNavPrincipal
        to="/admin/usuarios"
        icon={<Users className="h-4 w-4" strokeWidth={2} />}
      >
        Usuarios
      </ItemNavPrincipal>
    ) : null}
    {puedeVerDemoAdjuntos ? (
      <ItemNavPrincipal
        to="/demo/adjunto"
        icon={<Paperclip className="h-4 w-4" strokeWidth={2} />}
      >
        Demo adjuntos
      </ItemNavPrincipal>
    ) : null}
  </>
)
