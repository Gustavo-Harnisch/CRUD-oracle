// src/components/BookingDetailCard.jsx
import { useEffect, useState } from "react";

const statusBadge = (status = "") => {
  const normalized = status.toLowerCase();
  if (normalized === "confirmada") return "badge bg-success-subtle text-success border";
  if (normalized.includes("checkout") && normalized.includes("solic"))
    return "badge bg-info-subtle text-info border";
  if (normalized === "finalizada") return "badge bg-primary-subtle text-primary border";
  if (normalized === "cancelada") return "badge bg-danger-subtle text-danger border";
  return "badge bg-warning-subtle text-warning border";
};

const BookingDetailCard = ({
  booking,
  events = [],
  onClose,
  onCancel,
  canCancel = false,
  canceling = false,
  onRequestCheckout,
  canRequestCheckout = false,
  requestingCheckout = false,
}) => {
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    setConfirmAction(null);
  }, [booking?.id, booking?.status]);

  if (!booking) return null;

  const totalHabitacion = booking.totalHabitacion ?? booking.total_habitacion;
  const totalServicios = booking.totalServicios ?? booking.total_servicios;
  const formatDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString();
  };
  const formatRange = (start, end) => {
    const s = formatDate(start);
    const e = formatDate(end);
    if (s && e) return `${s} - ${e}`;
    return s || e || "";
  };

  return (
    <div className="card shadow-sm mt-3">
      <div className="card-body">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-2">
          <div>
            <p className="text-uppercase text-muted small mb-1">Detalle de reserva</p>
            <h2 className="h6 mb-0">Reserva #{booking.id}</h2>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className={statusBadge(booking.status)}>{booking.status}</span>
            {canRequestCheckout && onRequestCheckout && confirmAction !== "checkout" && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => setConfirmAction("checkout")}
                disabled={requestingCheckout || canceling}
              >
                {requestingCheckout ? "Solicitando..." : "Solicitar check-out"}
              </button>
            )}
            {canCancel && onCancel && confirmAction !== "cancel" && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => setConfirmAction("cancel")}
                disabled={canceling || requestingCheckout}
              >
                {canceling ? "Cancelando..." : "Cancelar reserva"}
              </button>
            )}
            {onClose && (
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                Cerrar
              </button>
            )}
          </div>
        </div>

        {confirmAction === "cancel" && (
          <div className="alert alert-warning d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 py-2 my-2">
            <span className="small fw-semibold">¿Confirmas que deseas cancelar la reserva #{booking.id}?</span>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={canceling}
                onClick={async () => {
                  await onCancel();
                  setConfirmAction(null);
                }}
              >
                {canceling ? "Cancelando..." : "Sí, cancelar"}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={canceling}
                onClick={() => setConfirmAction(null)}
              >
                No, volver
              </button>
            </div>
          </div>
        )}

        {confirmAction === "checkout" && (
          <div className="alert alert-info d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 py-2 my-2">
            <span className="small fw-semibold">¿Confirmas solicitar el check-out para la reserva #{booking.id}?</span>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={requestingCheckout}
                onClick={async () => {
                  await onRequestCheckout();
                  setConfirmAction(null);
                }}
              >
                {requestingCheckout ? "Solicitando..." : "Sí, solicitar check-out"}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={requestingCheckout}
                onClick={() => setConfirmAction(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="row g-2 mb-3">
          <div className="col-md-3">
            <p className="text-muted small mb-1">Habitación</p>
            <p className="mb-0 fw-semibold">{booking.roomType}</p>
          </div>
          <div className="col-md-3">
            <p className="text-muted small mb-1">Fechas</p>
            <p className="mb-0 fw-semibold">{formatRange(booking.start, booking.end)}</p>
          </div>
          <div className="col-md-2">
            <p className="text-muted small mb-1">Huéspedes</p>
            <p className="mb-0 fw-semibold">{booking.guests}</p>
          </div>
          <div className="col-md-2">
            <p className="text-muted small mb-1">Total hab.</p>
            <p className="mb-0 fw-semibold">$ {Number(totalHabitacion || booking.total || 0).toLocaleString()}</p>
          </div>
          <div className="col-md-2">
            <p className="text-muted small mb-1">Total servicios</p>
            <p className="mb-0 fw-semibold">$ {Number(totalServicios || 0).toLocaleString()}</p>
          </div>
          <div className="col-md-3">
            <p className="text-muted small mb-1">Total</p>
            <p className="mb-0 fw-bold">$ {Number(booking.total || 0).toLocaleString()}</p>
          </div>
        </div>
        <h3 className="h6 mb-2">Eventos asociados</h3>
        {events.length > 0 ? (
          <ul className="list-unstyled mb-0">
            {events.map((ev) => (
              <li key={ev.id} className="py-2 border-bottom">
                <p className="mb-1 fw-semibold">{ev.tipo || ev.type}</p>
                <small className="text-muted d-block">Fecha: {formatDate(ev.fecha || ev.date)}</small>
                <small className="text-muted d-block">Notas: {ev.notas || ev.notes || "Sin notas"}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted small mb-0">Sin eventos asociados.</p>
        )}
      </div>
    </div>
  );
};

export default BookingDetailCard;
