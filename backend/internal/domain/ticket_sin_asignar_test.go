package domain

import "testing"

func TestEsTicketSinAsignar(t *testing.T) {
	t.Parallel()
	r := "uuid-resp"
	cases := []struct {
		name     string
		ticket   *Ticket
		esperado bool
	}{
		{"nil", nil, false},
		{
			"pendiente_sin_responsable",
			&Ticket{Estado: EstadoPendiente, ResponsableID: nil},
			true,
		},
		{
			"en_proceso_sin_responsable",
			&Ticket{Estado: EstadoEnProceso, ResponsableID: nil},
			true,
		},
		{
			"pendiente_con_responsable",
			&Ticket{Estado: EstadoPendiente, ResponsableID: &r},
			false,
		},
		{
			"finalizado_sin_responsable",
			&Ticket{Estado: EstadoFinalizado, ResponsableID: nil},
			false,
		},
		{
			"cancelado_sin_responsable",
			&Ticket{Estado: EstadoCancelado, ResponsableID: nil},
			false,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			if got := EsTicketSinAsignar(tc.ticket); got != tc.esperado {
				t.Fatalf("EsTicketSinAsignar() = %v, esperado %v", got, tc.esperado)
			}
		})
	}
}
