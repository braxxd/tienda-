import { Link } from 'react-router-dom'

export const NotFoundPage = () => {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center py-8 text-center">
      <h1 className="text-2xl font-semibold text-gray-800">404</h1>
      <p className="mt-2 text-sm text-gray-600">No encontramos esa página.</p>
      <Link
        to="/"
        className="mt-6 text-sm font-medium text-blue-600 underline decoration-blue-400 underline-offset-2 hover:text-blue-800"
      >
        Volver al inicio
      </Link>
    </div>
  )
}
