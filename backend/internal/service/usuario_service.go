package service

import (
	"context"
	"fmt"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// UsuarioService define la lógica de usuarios (alta, edición, consulta; solo administrador).
// No hay auto-registro; los usuarios se crean vía administrador.
type UsuarioService interface {
	Listar(ctx context.Context) ([]domain.Usuario, error)
	Crear(ctx context.Context, usuario *domain.Usuario) error
	Actualizar(ctx context.Context, usuario *domain.Usuario) error
	ObtenerPorID(ctx context.Context, id string) (*domain.Usuario, error)
	// HashContraseña genera un hash bcrypt de la contraseña en claro (alta/edición de usuario). No va en dominio puro.
	HashContraseña(plain string) (string, error)
}

// UsuarioServiceImpl implementa UsuarioService.
type UsuarioServiceImpl struct {
	usuarioRepo       repository.UsuarioRepository
	departamentoRepo  repository.DepartamentoRepository
	bcryptCost        int
}

// NewUsuarioService crea un UsuarioService con los repositorios y el coste bcrypt (config.Config.BcryptCost).
func NewUsuarioService(
	usuarioRepo repository.UsuarioRepository,
	departamentoRepo repository.DepartamentoRepository,
	bcryptCost int,
) UsuarioService {
	return &UsuarioServiceImpl{
		usuarioRepo:      usuarioRepo,
		departamentoRepo: departamentoRepo,
		bcryptCost:       bcryptCost,
	}
}

// HashContraseña devuelve el string bcrypt para persistir en PasswordHash. Rechaza contraseña vacía.
func (s *UsuarioServiceImpl) HashContraseña(plain string) (string, error) {
	if plain == "" {
		return "", fmt.Errorf("hash contraseña: %w", errores.ErrEntradaInvalida)
	}
	return contrasena.HashearBcrypt(plain, s.bcryptCost)
}

// Listar devuelve todos los usuarios ordenados por nombre.
func (s *UsuarioServiceImpl) Listar(ctx context.Context) ([]domain.Usuario, error) {
	return s.usuarioRepo.Listar(ctx)
}

// Crear inserta un usuario. Valida departamento, email único y rol permitido.
// Exige PasswordHash no vacío (bcrypt); el handler lo rellena tras validar la contraseña en claro.
func (s *UsuarioServiceImpl) Crear(ctx context.Context, usuario *domain.Usuario) error {
	if usuario.PasswordHash == "" {
		return errores.ErrEntradaInvalida
	}
	if err := validarRolPermitido(usuario.Rol); err != nil {
		return err
	}
	if err := s.validarDepartamentoExiste(ctx, usuario.DepartamentoID); err != nil {
		return err
	}
	if err := s.validarEmailUnico(ctx, usuario.Email, ""); err != nil {
		return err
	}
	return s.usuarioRepo.Crear(ctx, usuario)
}

// Actualizar actualiza un usuario. Valida que exista, departamento y email único si cambia.
func (s *UsuarioServiceImpl) Actualizar(ctx context.Context, usuario *domain.Usuario) error {
	existente, err := s.usuarioRepo.ObtenerPorID(ctx, usuario.ID)
	if err != nil {
		return err
	}
	if existente == nil {
		return errores.ErrNoEncontrado
	}
	if err := validarRolPermitido(usuario.Rol); err != nil {
		return err
	}
	if err := s.validarDepartamentoExiste(ctx, usuario.DepartamentoID); err != nil {
		return err
	}
	if usuario.Email != existente.Email {
		if err := s.validarEmailUnico(ctx, usuario.Email, usuario.ID); err != nil {
			return err
		}
	}
	// No pisar password_hash si el caller no envía uno nuevo (p. ej. PUT sin campo contraseña).
	if usuario.PasswordHash == "" {
		usuario.PasswordHash = existente.PasswordHash
	}
	return s.usuarioRepo.Actualizar(ctx, usuario)
}

// validarRolPermitido verifica que el rol sea administrador, solicitante o imagen.
func validarRolPermitido(rol domain.RolUsuario) error {
	switch rol {
	case domain.RolAdministrador, domain.RolSolicitante, domain.RolImagen:
		return nil
	default:
		return errores.ErrEntradaInvalida
	}
}

// validarDepartamentoExiste devuelve ErrViolacionFK si el departamento no existe.
func (s *UsuarioServiceImpl) validarDepartamentoExiste(ctx context.Context, departamentoID string) error {
	dept, err := s.departamentoRepo.ObtenerPorID(ctx, departamentoID)
	if err != nil {
		return err
	}
	if dept == nil {
		return errores.ErrViolacionFK
	}
	return nil
}

// validarEmailUnico devuelve ErrDuplicado si el email ya está en uso.
// excluirUsuarioID: si no está vacío, se permite que ese usuario tenga el email (para Actualizar).
func (s *UsuarioServiceImpl) validarEmailUnico(ctx context.Context, email, excluirUsuarioID string) error {
	otro, err := s.usuarioRepo.ObtenerPorEmail(ctx, email)
	if err != nil {
		return err
	}
	if otro == nil {
		return nil
	}
	if excluirUsuarioID != "" && otro.ID == excluirUsuarioID {
		return nil
	}
	return errores.ErrDuplicado
}

// ObtenerPorID devuelve un usuario por ID.
func (s *UsuarioServiceImpl) ObtenerPorID(ctx context.Context, id string) (*domain.Usuario, error) {
	u, err := s.usuarioRepo.ObtenerPorID(ctx, id)
	if err != nil {
		return nil, err
	}
	if u == nil {
		return nil, errores.ErrNoEncontrado
	}
	return u, nil
}
