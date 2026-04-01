package service

import (
	"testing"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/domain"
)

func TestContraseñaBcrypt_Validar_aceptaHashCorrecto(t *testing.T) {
	hash, err := contrasena.HashearBcrypt("secreto-local", 10)
	if err != nil {
		t.Fatalf("HashearBcrypt: %v", err)
	}
	u := &domain.Usuario{PasswordHash: hash}
	v := ContraseñaBcrypt{}
	if !v.Validar(u, "secreto-local") {
		t.Fatal("esperaba validación correcta")
	}
}

func TestContraseñaBcrypt_Validar_rechazaContraseñaIncorrecta(t *testing.T) {
	hash, err := contrasena.HashearBcrypt("secreto-local", 10)
	if err != nil {
		t.Fatalf("HashearBcrypt: %v", err)
	}
	u := &domain.Usuario{PasswordHash: hash}
	v := ContraseñaBcrypt{}
	if v.Validar(u, "otra-cosa") {
		t.Fatal("no debería validar contraseña incorrecta")
	}
}

func TestContraseñaBcrypt_Validar_rechazaSinPasswordHash(t *testing.T) {
	v := ContraseñaBcrypt{}
	u := &domain.Usuario{PasswordHash: ""}
	if v.Validar(u, "cualquiera") {
		t.Fatal("sin hash almacenado debe devolver false")
	}
}

func TestContraseñaBcrypt_Validar_rechazaContraseñaVacia(t *testing.T) {
	hash, err := contrasena.HashearBcrypt("x", 10)
	if err != nil {
		t.Fatalf("HashearBcrypt: %v", err)
	}
	u := &domain.Usuario{PasswordHash: hash}
	v := ContraseñaBcrypt{}
	if v.Validar(u, "") {
		t.Fatal("contraseña vacía no debe validar")
	}
}
