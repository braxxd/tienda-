// Package ratelimit implementa límites en memoria (Fase 4). En varias réplicas hace falta store compartido.
package ratelimit

import (
	"sync"
	"time"
)

// Limiter limita eventos por clave (p. ej. IP del cliente).
type Limiter interface {
	// Allow indica si se permite un intento más. Si no, retryAfter es el tiempo sugerido hasta el siguiente hueco.
	Allow(key string) (allowed bool, retryAfter time.Duration)
}

// NoopLimiter no limita (p. ej. LOGIN_RATE_LIMIT_MAX=0).
type NoopLimiter struct{}

// Allow siempre permite.
func (NoopLimiter) Allow(string) (bool, time.Duration) {
	return true, 0
}

// SlidingWindowLoginLimiter aplica ventana deslizante: como máximo `max` marcas de tiempo por clave
// en el intervalo `window`. Cada Allow añade un intento en "ahora" si hay cupo.
type SlidingWindowLoginLimiter struct {
	mu     sync.Mutex
	max    int
	window time.Duration
	times  map[string][]time.Time
}

// NewSlidingWindowLogin crea un limitador. max y window deben ser > 0.
func NewSlidingWindowLogin(max int, window time.Duration) *SlidingWindowLoginLimiter {
	return &SlidingWindowLoginLimiter{
		max:    max,
		window: window,
		times:  make(map[string][]time.Time),
	}
}

// Allow recorta marcas anteriores a (ahora - window), comprueba el cupo y registra este intento si cabe.
func (l *SlidingWindowLoginLimiter) Allow(key string) (bool, time.Duration) {
	if key == "" {
		key = "unknown"
	}
	now := time.Now()
	cutoff := now.Add(-l.window)
	l.mu.Lock()
	defer l.mu.Unlock()
	ts := l.times[key]
	// Recorte in-place: solo tiempos dentro de la ventana.
	n := 0
	for _, t := range ts {
		if !t.Before(cutoff) {
			ts[n] = t
			n++
		}
	}
	ts = ts[:n]
	if len(ts) >= l.max {
		retry := time.Until(ts[0].Add(l.window))
		if retry < 0 {
			retry = 0
		}
		if len(ts) == 0 {
			delete(l.times, key)
		} else {
			l.times[key] = ts
		}
		return false, retry
	}
	ts = append(ts, now)
	l.times[key] = ts
	return true, 0
}
