package domain

import (
	"errors"
	"testing"
)

func TestResolverMimeAdjuntoConContenido_imagenYpdf(t *testing.T) {
	t.Parallel()
	jpeg := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00}
	actual, err := ResolverMimeAdjuntoConContenido(TipoMimeImageJPEG, jpeg)
	if err != nil || actual != TipoMimeImageJPEG {
		t.Fatalf("JPEG válido: got %q %v", actual, err)
	}
	_, err = ResolverMimeAdjuntoConContenido(TipoMimeImagePNG, jpeg)
	if !errors.Is(err, ErrAdjuntoMimeVsContenido) {
		t.Fatalf("JPEG declarado como PNG debe fallar: %v", err)
	}
	pdf := []byte("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
	actual, err = ResolverMimeAdjuntoConContenido(TipoMimePDF, pdf)
	if err != nil || actual != TipoMimePDF {
		t.Fatalf("PDF válido: got %q %v", actual, err)
	}
}

func TestResolverMimeAdjuntoConContenido_ooxmlYOle(t *testing.T) {
	t.Parallel()
	zipLocal := []byte{0x50, 0x4B, 0x03, 0x04, 0x00, 0x00}
	actual, err := ResolverMimeAdjuntoConContenido(TipoMimeWordOpenXML, zipLocal)
	if err != nil || actual != TipoMimeWordOpenXML {
		t.Fatalf("OOXML zip: got %q %v", actual, err)
	}
	_, err = ResolverMimeAdjuntoConContenido(TipoMimeImageJPEG, zipLocal)
	if !errors.Is(err, ErrAdjuntoMimeVsContenido) {
		t.Fatalf("ZIP declarado JPEG debe fallar: %v", err)
	}
	ole := []byte{0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0x00, 0x00}
	actual, err = ResolverMimeAdjuntoConContenido(TipoMimeMSWord, ole)
	if err != nil || actual != TipoMimeMSWord {
		t.Fatalf("OLE Word: got %q %v", actual, err)
	}
}

func TestResolverMimeAdjuntoConContenido_texto(t *testing.T) {
	t.Parallel()
	txt := []byte("hola mundo en utf-8\n")
	actual, err := ResolverMimeAdjuntoConContenido(TipoMimeTextPlain, txt)
	if err != nil || actual != TipoMimeTextPlain {
		t.Fatalf("texto plano: got %q %v", actual, err)
	}
	actual, err = ResolverMimeAdjuntoConContenido(TipoMimeTextCSV, []byte("a,b,c\n1,2,3\n"))
	if err != nil || actual != TipoMimeTextCSV {
		t.Fatalf("csv: got %q %v", actual, err)
	}
	_, err = ResolverMimeAdjuntoConContenido(TipoMimeTextPlain, []byte{0xFF, 0xD8, 0xFF})
	if !errors.Is(err, ErrAdjuntoMimeVsContenido) {
		t.Fatalf("binario declarado texto debe fallar: %v", err)
	}
}

func TestResolverMimeAdjuntoConContenido_vacio(t *testing.T) {
	t.Parallel()
	_, err := ResolverMimeAdjuntoConContenido(TipoMimeTextPlain, nil)
	if !errors.Is(err, ErrAdjuntoArchivoVacio) {
		t.Fatalf("nil cabeza: %v", err)
	}
	_, err = ResolverMimeAdjuntoConContenido(TipoMimeTextPlain, []byte{})
	if !errors.Is(err, ErrAdjuntoArchivoVacio) {
		t.Fatalf("cabeza vacía: %v", err)
	}
}
