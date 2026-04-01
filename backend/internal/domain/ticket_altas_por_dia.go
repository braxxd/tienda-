package domain

// TicketAltasPorDiaPunto es un bucket diario para el gráfico de altas (Fase 6).
type TicketAltasPorDiaPunto struct {
	Fecha    string `json:"fecha"`
	Cantidad int    `json:"cantidad"`
}

// TicketAltasPorDiaMeta describe la serie devuelta al cliente.
type TicketAltasPorDiaMeta struct {
	ZonaHoraria  string `json:"zonaHoraria"`
	Granularidad string `json:"granularidad"`
	Desde        string `json:"desde"`
	Hasta        string `json:"hasta"`
}

// TicketAltasPorDiaResponse es el JSON de GET /api/tickets/metricas/altas-por-dia.
type TicketAltasPorDiaResponse struct {
	Serie []TicketAltasPorDiaPunto `json:"serie"`
	Meta  TicketAltasPorDiaMeta    `json:"meta"`
}
