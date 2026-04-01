/**
 * Error HTTP con detalles por campo devueltos por el backend (`details`, `errors`, etc.).
 */
export class ApiValidacionError extends Error {
  readonly detallesPorCampo: Readonly<Record<string, string>>

  constructor(
    mensajePrincipal: string,
    detallesPorCampo: Record<string, string>,
  ) {
    super(mensajePrincipal)
    this.name = 'ApiValidacionError'
    this.detallesPorCampo = detallesPorCampo
  }
}
