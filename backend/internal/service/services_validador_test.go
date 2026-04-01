package service

import (
	"testing"

	"sistema-tickets/backend/internal/config"
)

func TestValidadorContraseñaParaRuntime_bcryptPorDefecto(t *testing.T) {
	cfg := config.Config{AuthDevPlaceholder: false}
	v := validadorContraseñaParaRuntime(cfg)
	if _, ok := v.(ContraseñaBcrypt); !ok {
		t.Fatalf("esperaba ContraseñaBcrypt, obtuvo %T", v)
	}
}

func TestValidadorContraseñaParaRuntime_placeholderConFlag(t *testing.T) {
	cfg := config.Config{AuthDevPlaceholder: true}
	v := validadorContraseñaParaRuntime(cfg)
	if _, ok := v.(ContraseñaPlaceholder); !ok {
		t.Fatalf("esperaba ContraseñaPlaceholder, obtuvo %T", v)
	}
}
