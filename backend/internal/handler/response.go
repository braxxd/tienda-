// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define el formato de respuesta de error (6.1.1) y helpers (6.1.2, 6.1.3, 6.1.4).

package handler

import (
	"encoding/json"
	"io"
	"log"
	"net/http"

	"sistema-tickets/backend/internal/errores"
)

const maxBodySize = 1 << 20 // 1 MiB para prevenir payloads excesivos

// ResponderJSON escribe Content-Type: application/json, status code y body en la respuesta (6.1.2).
// Si statusCode es 204 No Content, no escribe body. body puede ser nil (se serializa como "null").
func ResponderJSON(w http.ResponseWriter, statusCode int, body interface{}) error {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(statusCode)
	if statusCode == http.StatusNoContent {
		return nil
	}
	return json.NewEncoder(w).Encode(body)
}

// ResponderError responde con ErrorResponse en JSON usando errores.CodigoHTTP y MensajeParaCliente (6.1.3, Fase 9).
// Traduce errores de BD internamente. Para errores 500, registra el error original en logs sin exponerlo al cliente.
func ResponderError(w http.ResponseWriter, err error) error {
	if err == nil {
		return nil
	}
	traducido := errores.TraducirErrorBD(err)
	codigo := errores.CodigoHTTP(traducido)
	if codigo == http.StatusInternalServerError {
		log.Printf("error interno: %v", err)
	}
	mensaje := errores.MensajeParaCliente(traducido)
	return ResponderJSON(w, codigo, ErrorResponse{Error: mensaje, Codigo: codigo})
}

// ParsearJSON decodifica el body de la petición en v (6.1.4).
// v debe ser un puntero al struct destino. Devuelve ErrEntradaInvalida si el JSON es inválido
// (no incluye el fragmento del body en el error, para no filtrar contraseñas u otros secretos en logs).
func ParsearJSON(r *http.Request, v interface{}) error {
	if v == nil {
		return errores.ErrEntradaInvalida
	}
	decoder := json.NewDecoder(io.LimitReader(r.Body, maxBodySize))
	if err := decoder.Decode(v); err != nil {
		return errores.ErrEntradaInvalida
	}
	return nil
}

// ErrorResponse es el formato JSON para errores HTTP (6.1.1).
// Ejemplo: {"error": "mensaje descriptivo", "codigo": 400}
type ErrorResponse struct {
	Error   string `json:"error"`
	Codigo  int    `json:"codigo"`
}
