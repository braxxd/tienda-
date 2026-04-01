package domain

import "strings"

// Tipos MIME permitidos para adjuntos (lista blanca de negocio). Ampliar solo con decisión explícita.
const (
	TipoMimeImageJPEG = "image/jpeg"
	TipoMimeImagePNG  = "image/png"
	TipoMimeImageGIF  = "image/gif"
	TipoMimeImageWebP = "image/webp"
	TipoMimePDF       = "application/pdf"
	// Word (.doc / .docx)
	TipoMimeMSWord            = "application/msword"
	TipoMimeWordOpenXML       = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	TipoMimeExcelLegacy       = "application/vnd.ms-excel"
	TipoMimeExcelOpenXML      = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	TipoMimePowerPointLegacy  = "application/vnd.ms-powerpoint"
	TipoMimePowerPointOpenXML = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
	TipoMimeTextPlain         = "text/plain"
	TipoMimeTextCSV           = "text/csv"
)

// Límites de tamaño por categoría de adjunto (bytes). El handler usa AdjuntoLimiteMaximoAbsolutoBytes
// como tope duro del multipart; el servicio aplica el límite por tipo y LimitReader.
// Los timeouts HTTP de subida/descarga del servidor se acotan a estos máximos en docs/fase2-limites-producto-timeouts.md.
const (
	AdjuntoLimiteTextoBytes          int64 = 256 << 10 // 256 KiB: texto/CSV
	AdjuntoLimiteImagenBytes         int64 = 5 << 20   // 5 MiB
	AdjuntoLimiteDocumentoBytes      int64 = 10 << 20  // 10 MiB: PDF y Office
	AdjuntoLimiteMaximoAbsolutoBytes int64 = AdjuntoLimiteDocumentoBytes
)

// tiposMimeAdjuntoPermitidos es la lista blanca efectiva (clave en minúsculas, sin parámetros).
var tiposMimeAdjuntoPermitidos = map[string]struct{}{
	TipoMimeImageJPEG:         {},
	TipoMimeImagePNG:          {},
	TipoMimeImageGIF:          {},
	TipoMimeImageWebP:         {},
	TipoMimePDF:               {},
	TipoMimeMSWord:            {},
	TipoMimeWordOpenXML:       {},
	TipoMimeExcelLegacy:       {},
	TipoMimeExcelOpenXML:      {},
	TipoMimePowerPointLegacy:  {},
	TipoMimePowerPointOpenXML: {},
	TipoMimeTextPlain:         {},
	TipoMimeTextCSV:           {},
}

// NormalizarTipoMime devuelve el tipo MIME en minúsculas sin parámetros (p. ej. charset) ni espacios sobrantes.
func NormalizarTipoMime(raw string) string {
	s := strings.TrimSpace(raw)
	if s == "" {
		return ""
	}
	parte, _, _ := strings.Cut(s, ";")
	return strings.ToLower(strings.TrimSpace(parte))
}

// EsTipoMimeAdjuntoPermitido indica si el tipo (raw o normalizado) está en la lista blanca de adjuntos.
func EsTipoMimeAdjuntoPermitido(tipo string) bool {
	n := NormalizarTipoMime(tipo)
	if n == "" {
		return false
	}
	_, ok := tiposMimeAdjuntoPermitidos[n]
	return ok
}

// LimiteMaximoBytesAdjuntoPorTipo devuelve el tamaño máximo permitido para un tipo MIME ya normalizado
// y presente en la lista blanca. PDF y Office comparten el límite de documento.
func LimiteMaximoBytesAdjuntoPorTipo(tipoMimeNormalizado string) int64 {
	switch tipoMimeNormalizado {
	case TipoMimeTextPlain, TipoMimeTextCSV:
		return AdjuntoLimiteTextoBytes
	case TipoMimeImageJPEG, TipoMimeImagePNG, TipoMimeImageGIF, TipoMimeImageWebP:
		return AdjuntoLimiteImagenBytes
	default:
		return AdjuntoLimiteDocumentoBytes
	}
}
