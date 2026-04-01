package main

import (
	"context"
	"net"
	"net/http"
	"testing"
	"time"
)

// Paso 5 Fase 2 — endurecimiento: cliente que no completa headers a tiempo debe ser cerrado por ReadHeaderTimeout.
// Usa un timeout corto en el test (no los 10s de producción) para validar el mecanismo de net/http.
func TestReadHeaderTimeout_cierraClienteSinHeadersCompletos(t *testing.T) {
	const readHeaderTimeout = 400 * time.Millisecond
	srv := &http.Server{
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusOK)
		}),
		ReadHeaderTimeout: readHeaderTimeout,
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	go func() {
		if serveErr := srv.Serve(ln); serveErr != nil && serveErr != http.ErrServerClosed {
			t.Logf("Serve: %v", serveErr)
		}
	}()
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	})
	conn, err := net.Dial("tcp", ln.Addr().String())
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.Close()
	if _, err := conn.Write([]byte("G")); err != nil {
		t.Fatalf("write: %v", err)
	}
	time.Sleep(3 * readHeaderTimeout)
	if _, err := conn.Write([]byte("ET / HTTP/1.1\r\nHost: x\r\n\r\n")); err != nil {
		t.Logf("segundo write (esperable fallo si el servidor ya cerró): %v", err)
	}
	_ = conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	buf := make([]byte, 64)
	_, readErr := conn.Read(buf)
	if readErr == nil {
		t.Fatal("se esperaba cierre de conexión o error tras ReadHeaderTimeout, pero Read devolvió nil error")
	}
}
