import { Link } from 'react-router-dom'

/**
 * F2.2+ — landing pública. F2.3: redirección según sesión (p. ej. a `/app` si hay token).
 */
export const LandingPage = () => {
  return (
    <div className="w-full max-w-xl">
      <h1 className="text-xl font-semibold text-gray-800">
        Sistema de Tickets — Departamento Imagen
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        Punto de entrada (layout público, sin menú de app). En F2.3 esta ruta podrá redirigir según
        sesión.
      </p>
      <p className="mt-4 text-sm text-gray-600">
        <Link
          to="/login"
          className="font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800"
        >
          Iniciar sesión
        </Link>
        {' · '}
        <Link
          to="/app"
          className="font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800"
        >
          Ir al área de trabajo
        </Link>{' '}
        (shell completo: App, Tickets, Perfil, demo).
      </p>
    </div>
  )
}

