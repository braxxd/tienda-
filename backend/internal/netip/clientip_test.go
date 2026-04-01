package netip

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func reqConRemote(addr string) *http.Request {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = addr
	return req
}

func TestClientIP_sinProxySoloRemoteAddr(t *testing.T) {
	req := reqConRemote("192.0.2.1:5555")
	req.Header.Set("X-Forwarded-For", "203.0.113.5")
	got := ClientIP(req, false)
	if got != "192.0.2.1" {
		t.Fatalf("got %q, want 192.0.2.1 (debe ignorar XFF)", got)
	}
}

func TestClientIP_conProxyUsaXRealIP(t *testing.T) {
	req := reqConRemote("10.0.0.1:8080")
	req.Header.Set("X-Real-IP", "203.0.113.10")
	got := ClientIP(req, true)
	if got != "203.0.113.10" {
		t.Fatalf("got %q", got)
	}
}

func TestClientIP_conProxyUsaPrimeraXFF(t *testing.T) {
	req := reqConRemote("10.0.0.1:8080")
	req.Header.Set("X-Forwarded-For", "198.51.100.2, 10.0.0.1")
	got := ClientIP(req, true)
	if got != "198.51.100.2" {
		t.Fatalf("got %q", got)
	}
}

func TestClientIP_XFFInvalidaCaeARemote(t *testing.T) {
	req := reqConRemote("192.0.2.3:1234")
	req.Header.Set("X-Forwarded-For", "no-es-una-ip")
	got := ClientIP(req, true)
	if got != "192.0.2.3" {
		t.Fatalf("got %q", got)
	}
}
