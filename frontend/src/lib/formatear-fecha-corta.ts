const patronFechaIsoSimple = /^\d{4}-\d{2}-\d{2}$/u

export const formatearFechaCorta = (fecha: string): string => {
  try {
    let date = new Date(fecha)
    if (patronFechaIsoSimple.test(fecha)) {
      const [year, month, day] = fecha.split('-').map(Number)
      date = new Date(Date.UTC(year, month - 1, day))
      return new Intl.DateTimeFormat('es-AR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
    }
    return new Intl.DateTimeFormat('es-AR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date)
  } catch {
    return fecha
  }
}
