package service

import (
	"errors"
	"testing"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/errores"
)

func TestUsuarioServiceImpl_HashContraseña_ok(t *testing.T) {
	s := NewUsuarioService(nil, nil, 10).(*UsuarioServiceImpl)
	hash, err := s.HashContraseña("mi-clave")
	if err != nil {
		t.Fatalf("HashContraseña: %v", err)
	}
	if !contrasena.CompararBcrypt(hash, "mi-clave") {
		t.Fatal("el hash no verifica con la contraseña original")
	}
}

func TestUsuarioServiceImpl_HashContraseña_vacía(t *testing.T) {
	s := NewUsuarioService(nil, nil, 10).(*UsuarioServiceImpl)
	_, err := s.HashContraseña("")
	if err == nil {
		t.Fatal("esperaba error con contraseña vacía")
	}
	if !errors.Is(err, errores.ErrEntradaInvalida) {
		t.Fatalf("esperaba ErrEntradaInvalida, obtuve %v", err)
	}
}
