// Package contrasena ofrece hashing de contraseñas con bcrypt (coste configurable vía config.Config).
package contrasena

import (
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

// HashearBcrypt genera un hash bcrypt de la contraseña en claro.
// El coste debe coincidir con config.Config.BcryptCost (típicamente 10–12).
func HashearBcrypt(contraseña string, cost int) (string, error) {
	if cost < bcrypt.MinCost || cost > bcrypt.MaxCost {
		return "", fmt.Errorf("coste bcrypt inválido: %d (válido %d–%d)", cost, bcrypt.MinCost, bcrypt.MaxCost)
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(contraseña), cost)
	if err != nil {
		return "", fmt.Errorf("generar hash bcrypt: %w", err)
	}
	return string(hash), nil
}

// CompararBcrypt comprueba si la contraseña en claro coincide con un hash bcrypt almacenado.
func CompararBcrypt(hashAlmacenado, contraseña string) bool {
	if hashAlmacenado == "" || contraseña == "" {
		return false
	}
	err := bcrypt.CompareHashAndPassword([]byte(hashAlmacenado), []byte(contraseña))
	return err == nil
}
