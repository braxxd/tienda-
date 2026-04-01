package domain

import "testing"

func TestNormalizarTipoMime(t *testing.T) {
	t.Parallel()
	casos := []struct {
		raw      string
		esperado string
	}{
		{"", ""},
		{"  ", ""},
		{"IMAGE/JPEG", TipoMimeImageJPEG},
		{"image/png; charset=binary", TipoMimeImagePNG},
		{"application/pdf ; charset=UTF-8", TipoMimePDF},
	}
	for _, c := range casos {
		actual := NormalizarTipoMime(c.raw)
		if actual != c.esperado {
			t.Errorf("NormalizarTipoMime(%q) = %q, want %q", c.raw, actual, c.esperado)
		}
	}
}

func TestEsTipoMimeAdjuntoPermitido(t *testing.T) {
	t.Parallel()
	if !EsTipoMimeAdjuntoPermitido(TipoMimeImageJPEG) {
		t.Error("JPEG debe estar permitido")
	}
	if !EsTipoMimeAdjuntoPermitido("Image/WEBP") {
		t.Error("WebP debe estar permitido (normalización)")
	}
	if EsTipoMimeAdjuntoPermitido("application/octet-stream") {
		t.Error("octet-stream no debe estar permitido")
	}
	if EsTipoMimeAdjuntoPermitido("") {
		t.Error("vacío no permitido")
	}
	if EsTipoMimeAdjuntoPermitido("application/x-executable") {
		t.Error("ejecutable no permitido")
	}
}

func TestLimiteMaximoBytesAdjuntoPorTipo(t *testing.T) {
	t.Parallel()
	casos := []struct {
		tipo     string
		esperado int64
	}{
		{TipoMimeTextPlain, AdjuntoLimiteTextoBytes},
		{TipoMimeTextCSV, AdjuntoLimiteTextoBytes},
		{TipoMimeImageJPEG, AdjuntoLimiteImagenBytes},
		{TipoMimePDF, AdjuntoLimiteDocumentoBytes},
		{TipoMimeWordOpenXML, AdjuntoLimiteDocumentoBytes},
	}
	for _, c := range casos {
		actual := LimiteMaximoBytesAdjuntoPorTipo(c.tipo)
		if actual != c.esperado {
			t.Errorf("LimiteMaximoBytesAdjuntoPorTipo(%q) = %d, want %d", c.tipo, actual, c.esperado)
		}
	}
}
