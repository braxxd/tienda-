package domain

import "testing"

func TestPuedeActuarComoEquipoImagen(t *testing.T) {
	deptImagen := "dept-imagen-1"
	deptOtro := "dept-otro"
	respID := "uuid-responsable"
	ticketConResp := &Ticket{ResponsableID: &respID}
	responsableOK := &Usuario{ID: respID, DepartamentoID: deptImagen, Rol: RolImagen}
	usuarioImagenMismoDept := &Usuario{ID: "uuid-colega", DepartamentoID: deptImagen, Rol: RolImagen}

	t.Run("nil_usuario", func(t *testing.T) {
		if PuedeActuarComoEquipoImagen(nil, ticketConResp, responsableOK, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("nil_ticket", func(t *testing.T) {
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, nil, responsableOK, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("departamento_imagen_vacio", func(t *testing.T) {
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, ticketConResp, responsableOK, "") {
			t.Fatal("esperado false")
		}
	})
	t.Run("rol_no_imagen", func(t *testing.T) {
		u := &Usuario{ID: "x", DepartamentoID: deptImagen, Rol: RolSolicitante}
		if PuedeActuarComoEquipoImagen(u, ticketConResp, responsableOK, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("usuario_otro_departamento", func(t *testing.T) {
		u := &Usuario{ID: "x", DepartamentoID: deptOtro, Rol: RolImagen}
		if PuedeActuarComoEquipoImagen(u, ticketConResp, responsableOK, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("sin_responsable_en_ticket", func(t *testing.T) {
		tick := &Ticket{ResponsableID: nil}
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, tick, responsableOK, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("responsable_nil", func(t *testing.T) {
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, ticketConResp, nil, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("responsable_id_no_coincide", func(t *testing.T) {
		otro := &Usuario{ID: "otro-uuid", DepartamentoID: deptImagen, Rol: RolImagen}
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, ticketConResp, otro, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("responsable_otro_departamento", func(t *testing.T) {
		respMal := &Usuario{ID: respID, DepartamentoID: deptOtro, Rol: RolImagen}
		if PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, ticketConResp, respMal, deptImagen) {
			t.Fatal("esperado false")
		}
	})
	t.Run("colega_imagen_ok", func(t *testing.T) {
		if !PuedeActuarComoEquipoImagen(usuarioImagenMismoDept, ticketConResp, responsableOK, deptImagen) {
			t.Fatal("esperado true")
		}
	})
	t.Run("mismo_usuario_es_responsable", func(t *testing.T) {
		self := &Usuario{ID: respID, DepartamentoID: deptImagen, Rol: RolImagen}
		if !PuedeActuarComoEquipoImagen(self, ticketConResp, responsableOK, deptImagen) {
			t.Fatal("esperado true")
		}
	})
}
