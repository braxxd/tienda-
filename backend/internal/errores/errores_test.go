package errores

import (
	"testing"
)

func TestCodigoHTTP_ErrDemasiadosIntentos(t *testing.T) {
	if got := CodigoHTTP(ErrDemasiadosIntentos); got != HTTPTooManyRequests {
		t.Fatalf("CodigoHTTP: %d, want %d", got, HTTPTooManyRequests)
	}
}

func TestMensajeParaCliente_ErrDemasiadosIntentos(t *testing.T) {
	msg := MensajeParaCliente(ErrDemasiadosIntentos)
	if msg == "" {
		t.Fatal("mensaje vacío")
	}
	if msg == MensajeParaCliente(ErrCredencialesInvalidas) {
		t.Fatal("429 no debe usar el mismo texto que credenciales inválidas")
	}
}
