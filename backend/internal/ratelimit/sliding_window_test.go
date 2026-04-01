package ratelimit

import (
	"testing"
	"time"
)

func TestSlidingWindowLoginLimiter_permiteHastaMax(t *testing.T) {
	lim := NewSlidingWindowLogin(3, 500*time.Millisecond)
	for i := 0; i < 3; i++ {
		ok, _ := lim.Allow("192.0.2.1")
		if !ok {
			t.Fatalf("intento %d: esperado permitido", i+1)
		}
	}
	ok, retry := lim.Allow("192.0.2.1")
	if ok {
		t.Fatal("cuarto intento debe rechazarse")
	}
	if retry < 0 || retry > 500*time.Millisecond {
		t.Fatalf("retryAfter fuera de rango: %v", retry)
	}
}

func TestSlidingWindowLoginLimiter_otraClaveIndependiente(t *testing.T) {
	lim := NewSlidingWindowLogin(2, time.Minute)
	if ok, _ := lim.Allow("192.0.2.1"); !ok {
		t.Fatal("a1")
	}
	if ok, _ := lim.Allow("192.0.2.2"); !ok {
		t.Fatal("b1")
	}
	if ok, _ := lim.Allow("192.0.2.2"); !ok {
		t.Fatal("b2")
	}
	if ok, _ := lim.Allow("192.0.2.2"); ok {
		t.Fatal("b3 debe fallar")
	}
}

func TestSlidingWindowLoginLimiter_ventanaDesliza(t *testing.T) {
	lim := NewSlidingWindowLogin(2, 80*time.Millisecond)
	if ok, _ := lim.Allow("ip"); !ok {
		t.Fatal("1")
	}
	if ok, _ := lim.Allow("ip"); !ok {
		t.Fatal("2")
	}
	if ok, _ := lim.Allow("ip"); ok {
		t.Fatal("3 debe fallar")
	}
	time.Sleep(85 * time.Millisecond)
	if ok, _ := lim.Allow("ip"); !ok {
		t.Fatal("tras ventana debe permitirse")
	}
}

func TestNoopLimiter(t *testing.T) {
	var n NoopLimiter
	for i := 0; i < 100; i++ {
		if ok, r := n.Allow("x"); !ok || r != 0 {
			t.Fatal("noop debe permitir siempre")
		}
	}
}
