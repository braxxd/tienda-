package service

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"time"

	"sistema-tickets/backend/internal/config"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// AuthService define la lógica de autenticación (login, refresh, logout).
type AuthService interface {
	Login(ctx context.Context, email, contraseña string) (accessToken, refreshToken, usuarioID string, err error)
	Refrescar(ctx context.Context, token string) (accessToken, refreshToken string, err error)
	Logout(ctx context.Context, refreshToken string) (usuarioID *string, err error)
	LogoutTodos(ctx context.Context, usuarioID string) error
	LimpiarTokensExpirados(ctx context.Context) (int64, error)
}

// AuthConfig agrupa la configuración JWT necesaria para AuthService.
type AuthConfig struct {
	Secret          string
	AccessDuration  time.Duration
	RefreshDuration time.Duration
}

// ContraseñaValidator define la estrategia para validar contraseñas.
type ContraseñaValidator interface {
	Validar(usuario *domain.Usuario, contraseña string) bool
}

// AuthServiceImpl implementa AuthService.
type AuthServiceImpl struct {
	usuarioRepo        repository.UsuarioRepository
	tokenRefreshRepo   repository.TokenRefreshRepository
	authCfg            AuthConfig
	contraseñaValidator ContraseñaValidator
}

// NewAuthService crea un AuthService con los repositorios y la config JWT inyectados.
// Si contraseñaValidator es nil, se usa ContraseñaPlaceholder (útil en tests unitarios).
// En producción NewServices pasa ContraseñaBcrypt o ContraseñaPlaceholder vía AUTH_DEV_PLACEHOLDER.
func NewAuthService(
	usuarioRepo repository.UsuarioRepository,
	tokenRefreshRepo repository.TokenRefreshRepository,
	authCfg AuthConfig,
	contraseñaValidator ContraseñaValidator,
) AuthService {
	v := contraseñaValidator
	if v == nil {
		v = ContraseñaPlaceholder{}
	}
	return &AuthServiceImpl{
		usuarioRepo:        usuarioRepo,
		tokenRefreshRepo:   tokenRefreshRepo,
		authCfg:            authCfg,
		contraseñaValidator: v,
	}
}

// AuthConfigFromConfig convierte config.Config a AuthConfig para el AuthService.
func AuthConfigFromConfig(cfg config.Config) AuthConfig {
	return AuthConfig{
		Secret:          cfg.JWTSecret,
		AccessDuration:  cfg.JWTAccessDuration,
		RefreshDuration: cfg.JWTRefreshDuration,
	}
}

// ValidarCredenciales verifica email/contraseña y devuelve el usuario si son correctas.
// Seguridad (flujo login):
//   - Tras ObtenerPorEmail, usuario nil o inactivo → ErrCredencialesInvalidas (mismo mensaje HTTP que contraseña mala).
//   - Fallo del validador (contraseña incorrecta, sin hash en BD, etc.) → ErrCredencialesInvalidas.
//   - No registrar en logs contraseñas ni hashes; los errores devueltos aquí no deben incluir secretos.
//   - Errores del repositorio (distintos de “no fila”) se propagan; suelen mapear a 500 sin exponer el cuerpo del login.
func (s *AuthServiceImpl) ValidarCredenciales(ctx context.Context, email, contraseña string) (*domain.Usuario, error) {
	u, err := s.usuarioRepo.ObtenerPorEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	if u == nil {
		return nil, errores.ErrCredencialesInvalidas
	}
	if !u.Activo {
		return nil, errores.ErrCredencialesInvalidas
	}
	if !s.contraseñaValidator.Validar(u, contraseña) {
		return nil, errores.ErrCredencialesInvalidas
	}
	return u, nil
}

var _ ContraseñaValidator = ContraseñaPlaceholder{}

type ContraseñaPlaceholder struct{}

func (ContraseñaPlaceholder) Validar(_ *domain.Usuario, contraseña string) bool {
	return contraseña != ""
}

var _ ContraseñaValidator = ContraseñaDesarrollo{}

type ContraseñaDesarrollo struct {
	ContraseñaFija string
}

func (c ContraseñaDesarrollo) Validar(_ *domain.Usuario, contraseña string) bool {
	if c.ContraseñaFija == "" {
		return contraseña != ""
	}
	return contraseña == c.ContraseñaFija
}

var _ ContraseñaValidator = ContraseñaBcrypt{}

// ContraseñaBcrypt valida la contraseña contra u.PasswordHash (bcrypt).
// Si PasswordHash está vacío (usuario sin contraseña local en BD), devuelve false;
// la capa superior trata igual que contraseña incorrecta (ErrCredencialesInvalidas).
type ContraseñaBcrypt struct{}

func (ContraseñaBcrypt) Validar(u *domain.Usuario, contraseña string) bool {
	if u == nil || u.PasswordHash == "" {
		return false
	}
	if contraseña == "" {
		return false
	}
	err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(contraseña))
	// No registrar err ni el hash: puede filtrar información; el caller solo necesita true/false.
	return err == nil
}

type claimsJWT struct {
	UsuarioID string `json:"uid"`
	Rol       string `json:"rol"`
	jwt.RegisteredClaims
}

func (s *AuthServiceImpl) generarAccessToken(u *domain.Usuario) (string, error) {
	ahora := time.Now()
	claims := claimsJWT{
		UsuarioID: u.ID,
		Rol:       string(u.Rol),
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(ahora.Add(s.authCfg.AccessDuration)),
			IssuedAt:  jwt.NewNumericDate(ahora),
			Subject:   u.ID,
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(s.authCfg.Secret))
}

func generarRefreshToken(duracion time.Duration) (token, hash string, expiraEn time.Time, err error) {
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return "", "", time.Time{}, err
	}
	token = hex.EncodeToString(b)
	h := sha256.Sum256([]byte(token))
	hash = hex.EncodeToString(h[:])
	expiraEn = time.Now().Add(duracion)
	return token, hash, expiraEn, nil
}

// Login valida credenciales, genera access + refresh token, guarda el hash en BD y devuelve ambos.
// usuarioID se usa para auditoría en el handler. Fallos de credenciales: solo ErrCredencialesInvalidas (401), sin filtrar enumeración.
func (s *AuthServiceImpl) Login(ctx context.Context, email, contraseña string) (string, string, string, error) {
	u, err := s.ValidarCredenciales(ctx, email, contraseña)
	if err != nil {
		return "", "", "", err
	}
	accessToken, err := s.generarAccessToken(u)
	if err != nil {
		return "", "", "", err
	}
	refreshToken, hash, expiraEn, err := generarRefreshToken(s.authCfg.RefreshDuration)
	if err != nil {
		return "", "", "", err
	}
	t := &domain.TokenRefresh{
		UsuarioID:  u.ID,
		TokenHash:  hash,
		ExpiraEn:   expiraEn,
		Revocado:   false,
	}
	if err := s.tokenRefreshRepo.Crear(ctx, t); err != nil {
		return "", "", "", err
	}
	return accessToken, refreshToken, u.ID, nil
}

// Refrescar valida el refresh token, genera nuevo par, revoca el antiguo y devuelve ambos tokens.
func (s *AuthServiceImpl) Refrescar(ctx context.Context, token string) (string, string, error) {
	tokenHash := hashearToken(token)
	tr, err := s.tokenRefreshRepo.ObtenerPorTokenHash(ctx, tokenHash)
	if err != nil {
		return "", "", err
	}
	if tr == nil || tr.Revocado {
		return "", "", errores.ErrRefreshTokenInvalido
	}
	if time.Now().After(tr.ExpiraEn) {
		return "", "", errores.ErrRefreshTokenExpirado
	}
	u, err := s.usuarioRepo.ObtenerPorID(ctx, tr.UsuarioID)
	if err != nil {
		return "", "", err
	}
	if u == nil || !u.Activo {
		return "", "", errores.ErrRefreshTokenInvalido
	}
	accessToken, err := s.generarAccessToken(u)
	if err != nil {
		return "", "", err
	}
	refreshTokenNuevo, hashNuevo, expiraEnNuevo, err := generarRefreshToken(s.authCfg.RefreshDuration)
	if err != nil {
		return "", "", err
	}
	tNuevo := &domain.TokenRefresh{
		UsuarioID: u.ID,
		TokenHash: hashNuevo,
		ExpiraEn:  expiraEnNuevo,
		Revocado:  false,
	}
	if err := s.tokenRefreshRepo.Crear(ctx, tNuevo); err != nil {
		return "", "", err
	}
	if err := s.tokenRefreshRepo.RevocarPorID(ctx, tr.ID); err != nil {
		return "", "", err
	}
	return accessToken, refreshTokenNuevo, nil
}

func hashearToken(token string) string {
	h := sha256.Sum256([]byte(token))
	return hex.EncodeToString(h[:])
}

// Logout revoca el refresh token. Devuelve usuarioID cuando se revocó un token (para auditoría).
func (s *AuthServiceImpl) Logout(ctx context.Context, token string) (*string, error) {
	tokenHash := hashearToken(token)
	tr, err := s.tokenRefreshRepo.ObtenerPorTokenHash(ctx, tokenHash)
	if err != nil {
		return nil, err
	}
	if tr == nil {
		return nil, nil
	}
	if err := s.tokenRefreshRepo.RevocarPorID(ctx, tr.ID); err != nil {
		return nil, err
	}
	return &tr.UsuarioID, nil
}

// LogoutTodos revoca todos los refresh tokens del usuario.
func (s *AuthServiceImpl) LogoutTodos(ctx context.Context, usuarioID string) error {
	return s.tokenRefreshRepo.RevocarTodosDelUsuario(ctx, usuarioID)
}

// LimpiarTokensExpirados borra los refresh tokens ya vencidos.
func (s *AuthServiceImpl) LimpiarTokensExpirados(ctx context.Context) (int64, error) {
	return s.tokenRefreshRepo.EliminarExpirados(ctx)
}
