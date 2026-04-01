// Package netip resuelve la IP del cliente de forma segura respecto a cabeceras de proxy (Fase 4).
package netip

import (
	"net"
	"net/http"
	"strings"
)

// ClientIP devuelve la IP del cliente.
// Si trustProxyHeaders es false, solo se usa la dirección de la conexión (RemoteAddr), ignorando
// X-Forwarded-For / X-Real-IP para evitar falsificación desde Internet.
// Si es true (solo detrás de un proxy de confianza que sobrescribe esas cabeceras), se intenta
// X-Real-IP y luego el primer salto de X-Forwarded-For; si no son válidas, se cae a RemoteAddr.
func ClientIP(r *http.Request, trustProxyHeaders bool) string {
	host := hostDesdeRemoteAddr(r.RemoteAddr)
	if !trustProxyHeaders {
		return host
	}
	if xri := strings.TrimSpace(r.Header.Get("X-Real-IP")); xri != "" {
		if ip := net.ParseIP(xri); ip != nil {
			return ip.String()
		}
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		for _, p := range strings.Split(xff, ",") {
			part := strings.TrimSpace(p)
			if part == "" {
				continue
			}
			if ip := net.ParseIP(part); ip != nil {
				return ip.String()
			}
		}
	}
	return host
}

func hostDesdeRemoteAddr(remoteAddr string) string {
	if remoteAddr == "" {
		return ""
	}
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		return remoteAddr
	}
	return host
}
