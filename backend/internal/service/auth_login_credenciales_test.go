package service

import (
	"context"
	"errors"
	"testing"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// loginUsuarioStub implementa repository.UsuarioRepository solo para pruebas de ValidarCredenciales.
type loginUsuarioStub struct {
	porEmail *domain.Usuario
	errEmail error
}

func (s *loginUsuarioStub) Crear(context.Context, *domain.Usuario) error         { return nil }
func (s *loginUsuarioStub) ObtenerPorID(context.Context, string) (*domain.Usuario, error) {
	return nil, nil
}
func (s *loginUsuarioStub) ObtenerPorEmail(context.Context, string) (*domain.Usuario, error) {
	return s.porEmail, s.errEmail
}
func (s *loginUsuarioStub) Listar(context.Context) ([]domain.Usuario, error) { return nil, nil }
func (s *loginUsuarioStub) ListarPorDepartamento(context.Context, string) ([]domain.Usuario, error) {
	return nil, nil
}
func (s *loginUsuarioStub) ListarActivosPorRol(context.Context, domain.RolUsuario) ([]domain.Usuario, error) {
	return nil, nil
}
func (s *loginUsuarioStub) ListarActivosPorRolEnDepartamento(context.Context, domain.RolUsuario, string) ([]domain.Usuario, error) {
	return nil, nil
}
func (s *loginUsuarioStub) Actualizar(context.Context, *domain.Usuario) error { return nil }

var _ repository.UsuarioRepository = (*loginUsuarioStub)(nil)

type noopTokenRefreshRepo struct{}

func (noopTokenRefreshRepo) Crear(context.Context, *domain.TokenRefresh) error { return nil }
func (noopTokenRefreshRepo) ObtenerPorTokenHash(context.Context, string) (*domain.TokenRefresh, error) {
	return nil, nil
}
func (noopTokenRefreshRepo) RevocarPorID(context.Context, string) error { return nil }
func (noopTokenRefreshRepo) RevocarTodosDelUsuario(context.Context, string) error {
	return nil
}
func (noopTokenRefreshRepo) EliminarExpirados(context.Context) (int64, error) { return 0, nil }

var _ repository.TokenRefreshRepository = noopTokenRefreshRepo{}

func TestValidarCredenciales_mismoError_usuarioInexistente_inactivo_contraseñaMala(t *testing.T) {
	ctx := context.Background()
	hash, err := contrasena.HashearBcrypt("buena", 10)
	if err != nil {
		t.Fatal(err)
	}
	authCfg := AuthConfig{Secret: "x", AccessDuration: 0, RefreshDuration: 0}
	casos := []struct {
		nombre string
		stub   *loginUsuarioStub
		pass   string
	}{
		{"sin usuario", &loginUsuarioStub{porEmail: nil, errEmail: nil}, "cualquiera"},
		{"inactivo", &loginUsuarioStub{porEmail: &domain.Usuario{Activo: false, PasswordHash: hash}, errEmail: nil}, "buena"},
		{"hash mal", &loginUsuarioStub{porEmail: &domain.Usuario{Activo: true, PasswordHash: hash}, errEmail: nil}, "mala"},
		{"sin password_hash", &loginUsuarioStub{porEmail: &domain.Usuario{Activo: true, PasswordHash: ""}, errEmail: nil}, "x"},
	}
	for _, tc := range casos {
		t.Run(tc.nombre, func(t *testing.T) {
			svc := NewAuthService(tc.stub, noopTokenRefreshRepo{}, authCfg, ContraseñaBcrypt{}).(*AuthServiceImpl)
			_, err := svc.ValidarCredenciales(ctx, "correo@ejemplo.com", tc.pass)
			if err == nil {
				t.Fatal("esperaba error")
			}
			if !errors.Is(err, errores.ErrCredencialesInvalidas) {
				t.Fatalf("esperaba ErrCredencialesInvalidas, obtuvo %v", err)
			}
		})
	}
}

func TestValidarCredenciales_ok(t *testing.T) {
	ctx := context.Background()
	hash, err := contrasena.HashearBcrypt("secreto", 10)
	if err != nil {
		t.Fatal(err)
	}
	u := &domain.Usuario{ID: "1", Activo: true, PasswordHash: hash, Email: "a@b.c"}
	stub := &loginUsuarioStub{porEmail: u, errEmail: nil}
	svc := NewAuthService(stub, noopTokenRefreshRepo{}, AuthConfig{Secret: "x"}, ContraseñaBcrypt{}).(*AuthServiceImpl)
	out, err := svc.ValidarCredenciales(ctx, "a@b.c", "secreto")
	if err != nil {
		t.Fatalf("ValidarCredenciales: %v", err)
	}
	if out == nil || out.ID != "1" {
		t.Fatalf("usuario inesperado: %+v", out)
	}
}

func TestValidarCredenciales_propagaErrorRepositorio(t *testing.T) {
	ctx := context.Background()
	dbErr := errors.New("fallo red/BD")
	stub := &loginUsuarioStub{porEmail: nil, errEmail: dbErr}
	svc := NewAuthService(stub, noopTokenRefreshRepo{}, AuthConfig{Secret: "x"}, ContraseñaBcrypt{}).(*AuthServiceImpl)
	_, err := svc.ValidarCredenciales(ctx, "x@y.z", "pass")
	if !errors.Is(err, dbErr) {
		t.Fatalf("esperaba propagar error de repo, obtuvo %v", err)
	}
}
