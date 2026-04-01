// Helpers de contraseña para alta y actualización de usuario (admin). No exponer en logs ni en JSON.

package handler

import (
	"strings"
	"unicode"
	"unicode/utf8"

	"sistema-tickets/backend/internal/domain"
)

// Largo mínimo de contraseña (caracteres Unicode). Máximo razonable por límite bcrypt (72 bytes).
const (
	largoMinimoContraseñaUsuario = 8
	largoMaximoBytesContraseña   = 72
)

// ValidarPoliticaContraseñaUsuario exige longitud mínima, al menos una letra y un dígito, y tope de bytes para bcrypt.
func ValidarPoliticaContraseñaUsuario(plain string) error {
	if utf8.RuneCountInString(plain) < largoMinimoContraseñaUsuario {
		return ErrEntrada("la contraseña debe tener al menos 8 caracteres")
	}
	if len(plain) > largoMaximoBytesContraseña {
		return ErrEntrada("la contraseña no puede superar 72 bytes (límite técnico)")
	}
	var tieneLetra, tieneDigito bool
	for _, r := range plain {
		if unicode.IsLetter(r) {
			tieneLetra = true
		}
		if unicode.IsDigit(r) {
			tieneDigito = true
		}
	}
	if !tieneLetra || !tieneDigito {
		return ErrEntrada("la contraseña debe incluir al menos una letra y un número")
	}
	return nil
}

// contraseñaCreaciónDesdeCampos unifica "contraseña" y "password" del body de creación (uno obligatorio).
func contraseñaCreaciónDesdeCampos(contraseña, password string) (string, error) {
	if contraseña != "" && password != "" && contraseña != password {
		return "", ErrEntrada(`los campos "contraseña" y "password" deben coincidir si se envían ambos`)
	}
	if contraseña != "" {
		return contraseña, nil
	}
	if password != "" {
		return password, nil
	}
	return "", ErrEntrada("contraseña es obligatoria")
}

// nuevaContraseñaActualizaciónOpcional interpreta nuevaContraseña / password opcionales en PUT.
// Si ambos punteros son nil (omitidos en JSON), no hay cambio de hash.
func nuevaContraseñaActualizaciónOpcional(nuevaContraseña, password *string) (plain string, cambiar bool, err error) {
	if nuevaContraseña == nil && password == nil {
		return "", false, nil
	}
	var a, b string
	if nuevaContraseña != nil {
		a = *nuevaContraseña
	}
	if password != nil {
		b = *password
	}
	if nuevaContraseña != nil && password != nil && a != b {
		return "", false, ErrEntrada(`"nuevaContraseña" y "password" deben coincidir si se envían ambos`)
	}
	chosen := a
	if nuevaContraseña == nil {
		chosen = b
	}
	if strings.TrimSpace(chosen) == "" {
		return "", false, ErrEntrada("la nueva contraseña no puede estar vacía")
	}
	if err := ValidarPoliticaContraseñaUsuario(chosen); err != nil {
		return "", false, err
	}
	return chosen, true, nil
}

// usuarioRespuestaSinHash devuelve una copia del usuario apta para JSON (sin password_hash en memoria por si el encoder cambia).
func usuarioRespuestaSinHash(u *domain.Usuario) domain.Usuario {
	if u == nil {
		return domain.Usuario{}
	}
	out := *u
	out.PasswordHash = ""
	return out
}
