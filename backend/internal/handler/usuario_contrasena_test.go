package handler

import (
	"errors"
	"testing"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
)

func TestValidarPoliticaContraseñaUsuario_ok(t *testing.T) {
	if err := ValidarPoliticaContraseñaUsuario("abcdef12"); err != nil {
		t.Fatal(err)
	}
}

func TestValidarPoliticaContraseñaUsuario_corta(t *testing.T) {
	err := ValidarPoliticaContraseñaUsuario("ab1")
	if err == nil {
		t.Fatal("esperaba error")
	}
}

func TestValidarPoliticaContraseñaUsuario_sinDigito(t *testing.T) {
	err := ValidarPoliticaContraseñaUsuario("abcdefgh")
	if err == nil {
		t.Fatal("esperaba error")
	}
}

func TestValidarPoliticaContraseñaUsuario_sinLetra(t *testing.T) {
	err := ValidarPoliticaContraseñaUsuario("12345678")
	if err == nil {
		t.Fatal("esperaba error")
	}
}

func TestValidarCrearUsuarioInput_contraseñaObligatoria(t *testing.T) {
	input := CrearUsuarioInput{
		Nombre: "N", Email: "n@test.com", DepartamentoID: "550e8400-e29b-41d4-a716-446655440000",
		Rol: domain.RolSolicitante, Activo: true,
	}
	_, err := ValidarCrearUsuarioInput(input)
	if err == nil {
		t.Fatal("esperaba error sin contraseña")
	}
}

func TestValidarCrearUsuarioInput_passwordOContraseña(t *testing.T) {
	input := CrearUsuarioInput{
		Nombre: "N", Email: "n@test.com", DepartamentoID: "550e8400-e29b-41d4-a716-446655440000",
		Rol: domain.RolSolicitante, Activo: true, Password: "Secret12ab",
	}
	plain, err := ValidarCrearUsuarioInput(input)
	if err != nil {
		t.Fatal(err)
	}
	if plain != "Secret12ab" {
		t.Fatalf("plain = %q", plain)
	}
}

func TestValidarActualizarUsuarioInput_sinCambioContraseña(t *testing.T) {
	input := ActualizarUsuarioInput{
		Nombre: "N", Email: "n@test.com", DepartamentoID: "550e8400-e29b-41d4-a716-446655440000",
		Rol: domain.RolSolicitante, Activo: true,
	}
	plain, cambiar, err := ValidarActualizarUsuarioInput(input)
	if err != nil {
		t.Fatal(err)
	}
	if cambiar || plain != "" {
		t.Fatalf("cambiar=%v plain=%q", cambiar, plain)
	}
}

func TestValidarActualizarUsuarioInput_nuevaContraseña(t *testing.T) {
	n := "NuevaClave99"
	input := ActualizarUsuarioInput{
		Nombre: "N", Email: "n@test.com", DepartamentoID: "550e8400-e29b-41d4-a716-446655440000",
		Rol: domain.RolSolicitante, Activo: true, NuevaContraseña: &n,
	}
	plain, cambiar, err := ValidarActualizarUsuarioInput(input)
	if err != nil {
		t.Fatal(err)
	}
	if !cambiar || plain != n {
		t.Fatalf("cambiar=%v plain=%q", cambiar, plain)
	}
}

func TestUsuarioRespuestaSinHash(t *testing.T) {
	u := &domain.Usuario{ID: "1", PasswordHash: "$2a$10$xxx"}
	out := usuarioRespuestaSinHash(u)
	if out.PasswordHash != "" {
		t.Fatal("debe limpiar hash en copia de respuesta")
	}
	if u.PasswordHash == "" {
		t.Fatal("no mutar original")
	}
}

func TestErrEntrada_wrapped(t *testing.T) {
	err := ErrEntrada("msg")
	if !errors.Is(err, errores.ErrEntradaInvalida) {
		t.Fatal("esperaba wrap de ErrEntradaInvalida")
	}
}
