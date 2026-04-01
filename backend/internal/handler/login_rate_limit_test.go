package handler

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/ratelimit"

	"github.com/go-chi/chi/v5"
)

func TestLoginRateLimit_middleware429(t *testing.T) {
	lim := ratelimit.NewSlidingWindowLogin(2, time.Minute)
	r := chi.NewRouter()
	r.Route("/api/auth", func(r chi.Router) {
		r.With(LoginRateLimit(lim, false)).Post("/login", http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusOK)
		}))
	})
	do := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/api/auth/login", nil)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w
	}
	if do().Code != http.StatusOK {
		t.Fatal("1")
	}
	if do().Code != http.StatusOK {
		t.Fatal("2")
	}
	w := do()
	if w.Code != http.StatusTooManyRequests {
		t.Fatalf("3 esperado 429, got %d", w.Code)
	}
	if w.Header().Get("Retry-After") == "" {
		t.Fatal("Retry-After debe estar presente")
	}
}

func TestLoginRateLimit_respuesta429JSONyRetryAfter(t *testing.T) {
	lim := ratelimit.NewSlidingWindowLogin(1, time.Minute)
	r := chi.NewRouter()
	r.Route("/api/auth", func(r chi.Router) {
		r.With(LoginRateLimit(lim, false)).Post("/login", http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusOK)
		}))
	})
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", nil)
	r.ServeHTTP(httptest.NewRecorder(), req)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusTooManyRequests {
		t.Fatalf("status %d", w.Code)
	}
	ct := w.Header().Get("Content-Type")
	if !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("Content-Type: %q", ct)
	}
	ra := w.Header().Get("Retry-After")
	n, err := strconv.Atoi(ra)
	if err != nil || n < 1 {
		t.Fatalf("Retry-After entero >= 1: %q", ra)
	}
	var body ErrorResponse
	if err := json.NewDecoder(w.Body).Decode(&body); err != nil {
		t.Fatalf("JSON: %v", err)
	}
	if body.Codigo != http.StatusTooManyRequests {
		t.Fatalf("codigo %d", body.Codigo)
	}
	if body.Error != errores.MensajeParaCliente(errores.ErrDemasiadosIntentos) {
		t.Fatalf("error %q", body.Error)
	}
	if strings.Contains(strings.ToLower(body.Error), "email") || strings.Contains(strings.ToLower(body.Error), "contraseña") {
		t.Fatalf("mensaje no debe filtrar credenciales: %q", body.Error)
	}
}

// Comprueba que, al rechazar, no se llama al siguiente handler (no hay lectura de body ni lógica de login).
func TestLoginRateLimit_noEjecutaHandlerSi429(t *testing.T) {
	lim := ratelimit.NewSlidingWindowLogin(1, time.Minute)
	var invocations int
	chain := LoginRateLimit(lim, false)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		invocations++
		w.WriteHeader(http.StatusOK)
	}))
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", nil)
	w1 := httptest.NewRecorder()
	chain.ServeHTTP(w1, req)
	if w1.Code != http.StatusOK {
		t.Fatalf("primera petición: %d", w1.Code)
	}
	if invocations != 1 {
		t.Fatalf("invocations=%d", invocations)
	}
	w2 := httptest.NewRecorder()
	chain.ServeHTTP(w2, req)
	if w2.Code != http.StatusTooManyRequests {
		t.Fatalf("segunda petición: %d", w2.Code)
	}
	if invocations != 1 {
		t.Fatalf("con 429 el handler no debe ejecutarse, invocations=%d", invocations)
	}
}
