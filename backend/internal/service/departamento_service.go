package service

import (
	"context"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// DepartamentoService define la lógica de departamentos (listar, obtener por ID, Imagen para Round Robin).
type DepartamentoService interface {
	Listar(ctx context.Context) ([]domain.Departamento, error)
	ObtenerPorID(ctx context.Context, id string) (*domain.Departamento, error)
	ObtenerDepartamentoImagen(ctx context.Context) (*domain.Departamento, error)
}

// DepartamentoServiceImpl implementa DepartamentoService.
type DepartamentoServiceImpl struct {
	departamentoRepo repository.DepartamentoRepository
}

// NewDepartamentoService crea un DepartamentoService con el repositorio inyectado.
func NewDepartamentoService(departamentoRepo repository.DepartamentoRepository) DepartamentoService {
	return &DepartamentoServiceImpl{
		departamentoRepo: departamentoRepo,
	}
}

// Listar devuelve todos los departamentos.
func (s *DepartamentoServiceImpl) Listar(ctx context.Context) ([]domain.Departamento, error) {
	return s.departamentoRepo.Listar(ctx)
}

// ObtenerPorID devuelve un departamento por ID.
func (s *DepartamentoServiceImpl) ObtenerPorID(ctx context.Context, id string) (*domain.Departamento, error) {
	return s.departamentoRepo.ObtenerPorID(ctx, id)
}

// ObtenerDepartamentoImagen devuelve el departamento marcado como Imagen.
// Se usa para Round Robin en la asignación de tickets (TicketService al crear).
// Si no existe departamento con es_imagen = true, devuelve ErrNoEncontrado.
func (s *DepartamentoServiceImpl) ObtenerDepartamentoImagen(ctx context.Context) (*domain.Departamento, error) {
	dept, err := s.departamentoRepo.ObtenerDepartamentoImagen(ctx)
	if err != nil {
		return nil, err
	}
	if dept == nil {
		return nil, errores.ErrNoEncontrado
	}
	return dept, nil
}
