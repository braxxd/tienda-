package contrasena

import "testing"

func TestHashearBcrypt_CompararBcrypt(t *testing.T) {
	hash, err := HashearBcrypt("mi-secreto", 10)
	if err != nil {
		t.Fatalf("HashearBcrypt: %v", err)
	}
	if !CompararBcrypt(hash, "mi-secreto") {
		t.Fatal("CompararBcrypt debería aceptar la misma contraseña")
	}
	if CompararBcrypt(hash, "otra") {
		t.Fatal("CompararBcrypt no debería aceptar contraseña distinta")
	}
}

func TestHashearBcrypt_costeInvalido(t *testing.T) {
	_, err := HashearBcrypt("x", 3)
	if err == nil {
		t.Fatal("esperaba error con coste < MinCost")
	}
}
