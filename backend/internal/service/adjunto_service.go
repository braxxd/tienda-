package service

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// AdjuntoService define la lógica de adjuntos (subir, descargar).
type AdjuntoService interface {
	Subir(ctx context.Context, ticketID string, mensajeID *string, usuarioID string, nombreArchivo string, contenido io.Reader, tipoMime string, tamanoBytes int64) (*domain.Adjunto, error)
	ObtenerParaDescarga(ctx context.Context, adjuntoID string, usuarioID string) (*domain.Adjunto, string, error)
}

// AdjuntoServiceImpl implementa AdjuntoService.
type AdjuntoServiceImpl struct {
	repos     *repository.Repositories
	uploadDir string
}

// NewAdjuntoService crea un AdjuntoService con repositorios y directorio de almacenamiento.
func NewAdjuntoService(repos *repository.Repositories, uploadDir string) AdjuntoService {
	if uploadDir == "" {
		uploadDir = "./data/adjuntos"
	}
	return &AdjuntoServiceImpl{
		repos:     repos,
		uploadDir: uploadDir,
	}
}

// Subir guarda un archivo y crea el registro de adjunto. Pueden subir: creador, responsable, administrador
// o miembro del equipo Imagen (misma regla que MensajeService.Crear, Fase 12).
// Normaliza tipoMime (trim, minúsculas, sin parámetros), rechaza tipos fuera de la lista blanca (400 con mensaje claro)
// y aplica límite de tamaño por tipo; la lectura del cuerpo usa LimitReader para no exceder ese límite.
// No permite subir si el ticket está finalizado o cancelado (Fase 10).
func (s *AdjuntoServiceImpl) Subir(ctx context.Context, ticketID string, mensajeID *string, usuarioID string, nombreArchivo string, contenido io.Reader, tipoMime string, tamanoBytes int64) (*domain.Adjunto, error) {
	ticket, err := s.repos.Ticket.ObtenerPorID(ctx, ticketID)
	if err != nil {
		return nil, err
	}
	if ticket == nil {
		return nil, errores.ErrNoEncontrado
	}
	usuario, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	if usuario == nil || !usuario.Activo {
		return nil, errores.ErrNoEncontrado
	}
	_, _, _, autorizado, err := permisoParticipacionTicket(ctx, s.repos, ticket, usuario, true)
	if err != nil {
		return nil, err
	}
	if !autorizado {
		return nil, errores.ErrNoAutorizado
	}
	tipoMimeNormalizado := domain.NormalizarTipoMime(tipoMime)
	if !domain.EsTipoMimeAdjuntoPermitido(tipoMimeNormalizado) {
		return nil, errores.ErrorTipoMimeAdjuntoNoPermitido()
	}
	cabeza := make([]byte, domain.MaximoSniffAdjuntoBytes)
	nCabeza, err := io.ReadFull(contenido, cabeza)
	cabeza = cabeza[:nCabeza]
	if nCabeza == 0 {
		if err != nil && !errors.Is(err, io.EOF) {
			return nil, fmt.Errorf("leer archivo: %w", err)
		}
		return nil, errores.ErrorAdjuntoArchivoVacio()
	}
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) {
		return nil, fmt.Errorf("leer archivo: %w", err)
	}
	mimeFinal, err := domain.ResolverMimeAdjuntoConContenido(tipoMimeNormalizado, cabeza)
	if err != nil {
		if errors.Is(err, domain.ErrAdjuntoArchivoVacio) {
			return nil, errores.ErrorAdjuntoArchivoVacio()
		}
		if errors.Is(err, domain.ErrAdjuntoMimeVsContenido) {
			return nil, errores.ErrorAdjuntoContenidoNoCoincideTipo()
		}
		return nil, err
	}
	limiteBytes := domain.LimiteMaximoBytesAdjuntoPorTipo(mimeFinal)
	if tamanoBytes >= 0 && tamanoBytes > limiteBytes {
		return nil, errores.ErrorAdjuntoTamanoExcedeLimite(limiteBytes)
	}
	if domain.EsTicketCerrado(ticket.Estado) {
		return nil, errores.ErrorTicketCerradoAdjuntos()
	}
	if mensajeID != nil && *mensajeID != "" {
		mensaje, err := s.repos.Mensaje.ListarPorTicket(ctx, ticketID)
		if err != nil {
			return nil, err
		}
		encontrado := false
		for _, m := range mensaje {
			if m.ID == *mensajeID {
				encontrado = true
				break
			}
		}
		if !encontrado {
			return nil, errores.ErrNoEncontrado
		}
	}
	ext := filepath.Ext(nombreArchivo)
	if ext == "" {
		ext = ".bin"
	}
	nombreSeguro := sanitizarNombreArchivo(nombreArchivo)
	if nombreSeguro == "" {
		nombreSeguro = "archivo"
	}
	nombreUnico := generarNombreUnico()
	rutaRelativa := filepath.Join(ticketID, nombreUnico+ext)
	rutaCompleta := filepath.Join(s.uploadDir, rutaRelativa)
	if err := os.MkdirAll(filepath.Dir(rutaCompleta), 0755); err != nil {
		return nil, fmt.Errorf("crear directorio: %w", err)
	}
	f, err := os.Create(rutaCompleta)
	if err != nil {
		return nil, fmt.Errorf("crear archivo: %w", err)
	}
	defer f.Close()
	contenidoRestante := io.MultiReader(bytes.NewReader(cabeza), contenido)
	lectorLimitado := io.LimitReader(contenidoRestante, limiteBytes+1)
	n, err := io.Copy(f, lectorLimitado)
	if err != nil {
		os.Remove(rutaCompleta)
		return nil, fmt.Errorf("escribir archivo: %w", err)
	}
	if n > limiteBytes {
		os.Remove(rutaCompleta)
		return nil, errores.ErrorAdjuntoTamanoExcedeLimite(limiteBytes)
	}
	adjunto := &domain.Adjunto{
		TicketID:           ticketID,
		MensajeID:          mensajeID,
		NombreArchivo:      nombreSeguro,
		RutaAlmacenamiento: rutaRelativa,
		TipoMime:           mimeFinal,
		TamanoBytes:        n,
		SubidoPorID:        usuarioID,
	}
	if err := s.repos.Adjunto.Crear(ctx, adjunto); err != nil {
		os.Remove(rutaCompleta)
		return nil, err
	}
	return adjunto, nil
}

func generarNombreUnico() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func sanitizarNombreArchivo(n string) string {
	n = filepath.Base(n)
	n = strings.TrimSpace(n)
	if len(n) > 200 {
		n = n[:200]
	}
	return n
}

// ObtenerParaDescarga devuelve el adjunto y la ruta completa del archivo si el usuario tiene acceso al ticket
// (misma regla de participación que Subir: creador, responsable, admin o colega Imagen).
func (s *AdjuntoServiceImpl) ObtenerParaDescarga(ctx context.Context, adjuntoID string, usuarioID string) (*domain.Adjunto, string, error) {
	adjunto, err := s.repos.Adjunto.ObtenerPorID(ctx, adjuntoID)
	if err != nil {
		return nil, "", err
	}
	if adjunto == nil {
		return nil, "", errores.ErrNoEncontrado
	}
	ticket, err := s.repos.Ticket.ObtenerPorID(ctx, adjunto.TicketID)
	if err != nil {
		return nil, "", err
	}
	if ticket == nil {
		return nil, "", errores.ErrNoEncontrado
	}
	usuario, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return nil, "", err
	}
	if usuario == nil || !usuario.Activo {
		return nil, "", errores.ErrNoEncontrado
	}
	_, _, _, autorizado, err := permisoParticipacionTicket(ctx, s.repos, ticket, usuario, true)
	if err != nil {
		return nil, "", err
	}
	if !autorizado {
		return nil, "", errores.ErrNoAutorizado
	}
	rutaCompleta := filepath.Join(s.uploadDir, adjunto.RutaAlmacenamiento)
	return adjunto, rutaCompleta, nil
}
