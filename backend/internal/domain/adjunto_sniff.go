package domain

import (
	"bytes"
	"errors"
	"net/http"
	"unicode/utf8"
)

// MaximoSniffAdjuntoBytes es el máximo de bytes leídos del inicio del archivo para sniffing
// (alineado con net/http.DetectContentType y la especificación WHATWG MIME sniffing).
const MaximoSniffAdjuntoBytes = 512

var (
	// ErrAdjuntoArchivoVacio indica que no se pudo leer ningún byte del contenido.
	ErrAdjuntoArchivoVacio = errors.New("archivo vacío")
	// ErrAdjuntoMimeVsContenido indica que las firmas del archivo no coinciden con el MIME declarado.
	ErrAdjuntoMimeVsContenido = errors.New("contenido no coincide con tipo mime declarado")
)

// tipoMimeFirmaOLE se usa solo internamente cuando la cabecera es OLE/compound (Office binario).
const tipoMimeFirmaOLE = "application/x-ms-compound"

// detectarTipoMimePorFirma devuelve un MIME de la lista blanca o valores internos zip/OLE, o cadena vacía.
func detectarTipoMimePorFirma(b []byte) string {
	if len(b) < 4 {
		return ""
	}
	if len(b) >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF {
		return TipoMimeImageJPEG
	}
	if len(b) >= 8 && bytes.Equal(b[0:8], []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}) {
		return TipoMimeImagePNG
	}
	if len(b) >= 6 && (bytes.HasPrefix(b, []byte("GIF87a")) || bytes.HasPrefix(b, []byte("GIF89a"))) {
		return TipoMimeImageGIF
	}
	if len(b) >= 12 && bytes.Equal(b[0:4], []byte("RIFF")) && bytes.Equal(b[8:12], []byte("WEBP")) {
		return TipoMimeImageWebP
	}
	if bytes.HasPrefix(b, []byte("%PDF")) {
		return TipoMimePDF
	}
	if esCabeceraZip(b) {
		return "application/zip"
	}
	if esCabeceraOLE(b) {
		return tipoMimeFirmaOLE
	}
	return ""
}

func esCabeceraZip(b []byte) bool {
	if len(b) < 4 {
		return false
	}
	if b[0] != 'P' || b[1] != 'K' {
		return false
	}
	switch b[2] {
	case 0x03:
		return b[3] == 0x04
	case 0x05:
		return b[3] == 0x06
	case 0x07:
		return b[3] == 0x08
	default:
		return false
	}
}

func esCabeceraOLE(b []byte) bool {
	if len(b) < 8 {
		return false
	}
	return b[0] == 0xD0 && b[1] == 0xCF && b[2] == 0x11 && b[3] == 0xE0 &&
		b[4] == 0xA1 && b[5] == 0xB1 && b[6] == 0x1A && b[7] == 0xE1
}

func esProbableTextoPlano(b []byte) bool {
	if len(b) == 0 {
		return false
	}
	if bytes.IndexByte(b, 0) >= 0 {
		return false
	}
	s := string(b)
	if !utf8.ValidString(s) {
		return false
	}
	for _, r := range s {
		if r < 0x20 && r != '\n' && r != '\r' && r != '\t' {
			return false
		}
	}
	return true
}

// ResolverMimeAdjuntoConContenido valida el contenido frente al MIME declarado (ya normalizado y permitido).
// Devuelve el MIME a persistir: para imágenes y PDF coincide con la firma detectada; para OOXML/OLE y texto
// se conserva el declarado cuando el contenido es coherente; reduce spoofing de Content-Type.
func ResolverMimeAdjuntoConContenido(declarado string, cabeza []byte) (string, error) {
	if len(cabeza) == 0 {
		return "", ErrAdjuntoArchivoVacio
	}
	firma := detectarTipoMimePorFirma(cabeza)
	httpSniff := NormalizarTipoMime(http.DetectContentType(cabeza))
	switch declarado {
	case TipoMimeImageJPEG, TipoMimeImagePNG, TipoMimeImageGIF, TipoMimeImageWebP, TipoMimePDF:
		resuelto := firma
		if resuelto == "" {
			resuelto = httpSniff
		}
		if resuelto != declarado {
			return "", ErrAdjuntoMimeVsContenido
		}
		return resuelto, nil
	case TipoMimeWordOpenXML, TipoMimeExcelOpenXML, TipoMimePowerPointOpenXML:
		if firma != "application/zip" {
			return "", ErrAdjuntoMimeVsContenido
		}
		return declarado, nil
	case TipoMimeMSWord, TipoMimeExcelLegacy, TipoMimePowerPointLegacy:
		if firma != tipoMimeFirmaOLE {
			return "", ErrAdjuntoMimeVsContenido
		}
		return declarado, nil
	case TipoMimeTextPlain, TipoMimeTextCSV:
		if firma != "" {
			return "", ErrAdjuntoMimeVsContenido
		}
		if httpSniff == TipoMimeTextPlain || httpSniff == TipoMimeTextCSV {
			return declarado, nil
		}
		if len(httpSniff) >= 5 && httpSniff[:5] == "text/" {
			return declarado, nil
		}
		if httpSniff == "application/octet-stream" && esProbableTextoPlano(cabeza) {
			return declarado, nil
		}
		return "", ErrAdjuntoMimeVsContenido
	default:
		return declarado, nil
	}
}
