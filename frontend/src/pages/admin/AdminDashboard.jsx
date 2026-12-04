import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PAGE_STATUS, getStatusClasses, resolvePageStatus } from "../../utils/pageStatus";
import { fetchRooms } from "../../services/roomService";
import { fetchReservations } from "../../services/bookingService";
import { fetchBalanceReport, fetchExpenseReport, fetchIncomeReport } from "../../services/reportService";
import { listProducts } from "../../services/productService";
import { listServices } from "../../services/serviceService";
import { getUsers } from "../../services/userService";
import { listEmployees } from "../../services/employeeService";
import { listDepartments } from "../../services/departmentService";
import { listPurchases } from "../../services/purchaseService";
import { listContacts } from "../../services/contactService";

const adminPages = [
  { id: "home", title: "Inicio admin", description: "Hero y accesos protegidos.", path: "/admin/home" },
  { id: "dashboard", title: "Dashboard", description: "Estadísticas y resumen general.", path: "/admin" },
  { id: "reservations", title: "Reservas", description: "Gestión de estadías, check-in y estados.", path: "/admin/reservations" },
  { id: "reports", title: "Reportes", description: "Ingresos, egresos y balance financiero.", path: "/admin/reports" },
  { id: "inventory", title: "Inventario", description: "Productos, stock y umbrales.", path: "/admin/inventory" },
  { id: "rooms", title: "Habitaciones", description: "Catálogo, estado y precios base.", path: "/admin/rooms" },
  { id: "services", title: "Servicios", description: "Servicios, paquetes y horarios.", path: "/admin/services" },
  { id: "users", title: "Usuarios", description: "Altas/bajas, roles y filtros.", path: "/admin/users" },
  { id: "employees", title: "Empleados", description: "Equipo interno y accesos.", path: "/admin/employees" },
  { id: "departments", title: "Departamentos", description: "Áreas, nómina y responsables.", path: "/admin/departments" },
  { id: "distributors", title: "Proveedores", description: "Distribuidores y solicitudes de compra.", path: "/admin/distributors" },
];

const toNumber = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
};

const formatCurrency = (val) => `$ ${Math.round(toNumber(val)).toLocaleString()}`;

const formatDateShort = (val) => {
  if (!val) return "—";
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? String(val) : dt.toLocaleDateString();
};

const getReservationBadgeClass = (estado = "") => {
  const upper = String(estado).toUpperCase();
  if (upper.includes("CANCEL")) return "bg-danger-subtle text-danger border";
  if (upper.includes("FINALIZ")) return "bg-secondary-subtle text-secondary border";
  if (upper.includes("CHECKOUT")) return "bg-warning-subtle text-warning border";
  if (upper.includes("PROCESO") || upper.includes("CHECKIN")) return "bg-info-subtle text-info border";
  return "bg-success-subtle text-success border";
};

const extractRowsAmount = (rows = []) =>
  (Array.isArray(rows) ? rows : []).reduce(
    (acc, row) => acc + toNumber(row?.total ?? row?.monto ?? row?.valor ?? row?.importe ?? 0),
    0,
  );

const fetchDashboardSnapshot = async (range) => {
  const params = {
    ...(range.desde ? { desde: range.desde } : {}),
    ...(range.hasta ? { hasta: range.hasta } : {}),
  };

  const results = await Promise.allSettled([
    fetchRooms(),
    fetchReservations({ all: "1" }),
    fetchIncomeReport(params),
    fetchExpenseReport(params),
    fetchBalanceReport(params),
    listProducts(),
    listServices(),
    getUsers(),
    listEmployees(),
    listDepartments(),
    listPurchases(),
    listContacts(),
  ]);

  const valueOr = (idx, fallback) => (results[idx]?.status === "fulfilled" ? results[idx].value : fallback);
  const rejectedCount = results.filter((r) => r.status === "rejected").length;

  const usersResp = valueOr(7, { data: [] });
  const contactsResp = valueOr(11, { data: [] });

  return {
    rooms: Array.isArray(valueOr(0, [])) ? valueOr(0, []) : [],
    reservations: Array.isArray(valueOr(1, [])) ? valueOr(1, []) : [],
    income: valueOr(2, { reservas: [], ventas: [] }) || { reservas: [], ventas: [] },
    expense: valueOr(3, { compras: [] }) || { compras: [] },
    balance: valueOr(4, {}) || {},
    products: Array.isArray(valueOr(5, [])) ? valueOr(5, []) : [],
    services: Array.isArray(valueOr(6, [])) ? valueOr(6, []) : [],
    users: Array.isArray(usersResp?.data) ? usersResp.data : Array.isArray(usersResp) ? usersResp : [],
    employees: Array.isArray(valueOr(8, [])) ? valueOr(8, []) : [],
    departments: Array.isArray(valueOr(9, [])) ? valueOr(9, []) : [],
    purchases: Array.isArray(valueOr(10, [])) ? valueOr(10, []) : [],
    contacts: Array.isArray(contactsResp?.data) ? contactsResp.data : Array.isArray(contactsResp) ? contactsResp : [],
    partialError:
      rejectedCount === results.length
        ? "No se pudieron cargar las estadísticas del panel."
        : rejectedCount > 0
          ? "Algunas métricas no pudieron cargarse por completo."
          : "",
  };
};

const EMPTY_DATA = {
  rooms: [],
  reservations: [],
  income: { reservas: [], ventas: [] },
  expense: { compras: [] },
  balance: {},
  products: [],
  services: [],
  users: [],
  employees: [],
  departments: [],
  purchases: [],
  contacts: [],
};

const AdminDashboard = () => {
  const { pathname } = useLocation();
  const [filters, setFilters] = useState({ desde: "", hasta: "" });
  const [appliedRange, setAppliedRange] = useState({ desde: "", hasta: "" });
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const applySnapshot = useCallback((snapshot) => {
    setData({
      rooms: snapshot.rooms,
      reservations: snapshot.reservations,
      income: snapshot.income,
      expense: snapshot.expense,
      balance: snapshot.balance,
      products: snapshot.products,
      services: snapshot.services,
      users: snapshot.users,
      employees: snapshot.employees,
      departments: snapshot.departments,
      purchases: snapshot.purchases,
      contacts: snapshot.contacts,
    });
    setError(snapshot.partialError);
    setLastUpdated(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchDashboardSnapshot(appliedRange).then((snapshot) => {
      if (!active) return;
      applySnapshot(snapshot);
    });
    return () => {
      active = false;
    };
  }, [appliedRange, applySnapshot]);

  const handleRefresh = async (nextRange = appliedRange) => {
    setLoading(true);
    setError("");
    const snapshot = await fetchDashboardSnapshot(nextRange);
    applySnapshot(snapshot);
  };

  const handleApplyRange = (e) => {
    e.preventDefault();
    const nextRange = { desde: filters.desde, hasta: filters.hasta };
    setAppliedRange(nextRange);
    handleRefresh(nextRange);
  };

  const handleClearRange = () => {
    const emptyRange = { desde: "", hasta: "" };
    setFilters(emptyRange);
    setAppliedRange(emptyRange);
    handleRefresh(emptyRange);
  };

  const pagesWithStatus = useMemo(
    () =>
      adminPages.map((page) => ({
        ...page,
        status: resolvePageStatus(page.path),
        active: pathname === page.path,
      })),
    [pathname],
  );

  const stats = useMemo(() => {
    // Finanzas
    const ingresosReservas =
      data.balance.ingresosReservas !== undefined
        ? toNumber(data.balance.ingresosReservas)
        : extractRowsAmount(data.income?.reservas);
    const ingresosVentas =
      data.balance.ingresosVentas !== undefined
        ? toNumber(data.balance.ingresosVentas)
        : extractRowsAmount(data.income?.ventas);
    const egresosCompras =
      data.balance.egresosCompras !== undefined
        ? toNumber(data.balance.egresosCompras)
        : extractRowsAmount(data.expense?.compras);
    const ingresosTotales = ingresosReservas + ingresosVentas;
    const utilidad =
      data.balance.utilidad !== undefined ? toNumber(data.balance.utilidad) : ingresosTotales - egresosCompras;
    const maxFinancialBar = Math.max(ingresosTotales, ingresosReservas, ingresosVentas, egresosCompras, Math.abs(utilidad), 1);

    // Habitaciones
    const totalRooms = data.rooms.length;
    const roomsLibres = data.rooms.filter((r) => String(r.estado || "").toUpperCase() === "LIBRE").length;
    const roomsOcupadas = data.rooms.filter((r) => String(r.estado || "").toUpperCase() === "OCUPADA").length;
    const roomsMantencion = data.rooms.filter((r) => String(r.estado || "").toUpperCase() === "MANTENCION").length;
    const occupancyRate = totalRooms > 0 ? Math.round((roomsOcupadas / totalRooms) * 100) : 0;

    const roomTypesMap = new Map();
    data.rooms.forEach((r) => {
      const type = String(r.tipo || "SIN TIPO").toUpperCase();
      const entry = roomTypesMap.get(type) || { tipo: type, total: 0, ocupadas: 0, libres: 0 };
      entry.total += 1;
      const st = String(r.estado || "").toUpperCase();
      if (st === "OCUPADA") entry.ocupadas += 1;
      if (st === "LIBRE") entry.libres += 1;
      roomTypesMap.set(type, entry);
    });
    const roomByType = Array.from(roomTypesMap.values()).sort((a, b) => b.total - a.total);

    // Reservas
    const resCounts = {
      activas: 0,
      enCurso: 0,
      checkout: 0,
      finalizadas: 0,
      canceladas: 0,
    };
    let totalGuestsInActive = 0;
    let totalReservationValue = 0;
    data.reservations.forEach((r) => {
      const st = String(r.estado || "").toUpperCase();
      if (st.includes("CANCEL")) {
        resCounts.canceladas += 1;
      } else if (st.includes("FINALIZ")) {
        resCounts.finalizadas += 1;
        totalReservationValue += toNumber(r.total ?? r.totalHabitacion);
      } else if (st.includes("CHECKOUT")) {
        resCounts.checkout += 1;
        resCounts.activas += 1;
        totalGuestsInActive += toNumber(r.huespedes);
        totalReservationValue += toNumber(r.total ?? r.totalHabitacion);
      } else if (st.includes("PROCESO") || st.includes("CHECKIN")) {
        resCounts.enCurso += 1;
        resCounts.activas += 1;
        totalGuestsInActive += toNumber(r.huespedes);
        totalReservationValue += toNumber(r.total ?? r.totalHabitacion);
      } else {
        resCounts.activas += 1;
        totalGuestsInActive += toNumber(r.huespedes);
        totalReservationValue += toNumber(r.total ?? r.totalHabitacion);
      }
    });
    const avgReservationTicket =
      data.reservations.length - resCounts.canceladas > 0
        ? totalReservationValue / (data.reservations.length - resCounts.canceladas)
        : 0;
    const recentReservations = data.reservations.slice(0, 5);

    // Inventario & Servicios
    const totalProducts = data.products.length;
    const totalUnits = data.products.reduce((acc, p) => acc + toNumber(p.stock), 0);
    const inventoryValue = data.products.reduce(
      (acc, p) => acc + toNumber(p.stock) * toNumber(p.precio),
      0,
    );
    const lowStockProducts = data.products
      .filter((p) => p.alertaActiva || toNumber(p.stock) <= toNumber(p.umbralAlerta ?? 5))
      .sort((a, b) => toNumber(a.stock) - toNumber(b.stock));
    const totalServices = data.services.length;
    const activeServices = data.services.filter((s) => String(s.estado || "ACTIVO").toUpperCase() === "ACTIVO").length;

    // Usuarios & Equipo
    let adminUsers = 0;
    let employeeUsers = 0;
    let clientUsers = 0;
    data.users.forEach((u) => {
      const roleList = Array.isArray(u.roles)
        ? u.roles.map((r) => String(r).toUpperCase())
        : u.role
          ? [String(u.role).toUpperCase()]
          : [];
      if (roleList.includes("ADMIN")) adminUsers += 1;
      if (roleList.includes("EMPLOYEE")) employeeUsers += 1;
      if (roleList.includes("USER") || roleList.includes("CLIENTE")) clientUsers += 1;
    });
    const activeEmployees = data.employees.filter(
      (e) => String(e.estadoLaboral || e.estado || "ACTIVO").toUpperCase() === "ACTIVO",
    ).length;
    const incompleteEmployees = data.employees.filter((e) => e.incompleto).length;
    const totalPayroll = data.employees.reduce(
      (acc, e) => acc + toNumber(e.sueldoBase ?? e.sueldo),
      0,
    );

    // Compras & Contactos
    const totalPurchasesAmount = data.purchases.reduce((acc, p) => acc + toNumber(p.total), 0);
    const pendingContacts = data.contacts.filter(
      (c) => String(c.estado || "").toUpperCase() !== "RESPONDIDO" && String(c.estado || "").toUpperCase() !== "CERRADO",
    ).length;

    return {
      ingresosReservas,
      ingresosVentas,
      egresosCompras,
      ingresosTotales,
      utilidad,
      maxFinancialBar,
      totalRooms,
      roomsLibres,
      roomsOcupadas,
      roomsMantencion,
      occupancyRate,
      roomByType,
      totalReservations: data.reservations.length,
      resCounts,
      totalGuestsInActive,
      avgReservationTicket,
      recentReservations,
      totalProducts,
      totalUnits,
      inventoryValue,
      lowStockProducts,
      totalServices,
      activeServices,
      totalUsers: data.users.length,
      adminUsers,
      employeeUsers,
      clientUsers,
      totalEmployees: data.employees.length,
      activeEmployees,
      incompleteEmployees,
      totalPayroll,
      totalDepartments: data.departments.length,
      totalPurchases: data.purchases.length,
      totalPurchasesAmount,
      totalContacts: data.contacts.length,
      pendingContacts,
    };
  }, [data]);

  const pct = (value, max) => `${Math.min(100, Math.max(value > 0 ? 4 : 0, Math.round((value / (max || 1)) * 100)))}%`;

  return (
    <div className="container-xxl py-4">
      <div className="bg-white border rounded-4 shadow-sm p-4 p-lg-5 mb-4">
        <div className="d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3 mb-4">
          <div>
            <p className="text-uppercase text-muted mb-1 small">Administración · Estadísticas</p>
            <h1 className="h3 mb-1">Panel de administración</h1>
            <p className="text-muted mb-0 small">
              Resumen financiero, ocupación, inventario, equipo y accesos del sistema.
              {lastUpdated && (
                <span className="ms-2">· Actualizado {lastUpdated.toLocaleTimeString()}</span>
              )}
            </p>
          </div>

          <form className="d-flex flex-wrap align-items-end gap-2" onSubmit={handleApplyRange}>
            <div>
              <label className="form-label small text-muted mb-1">Desde</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={filters.desde}
                onChange={(e) => setFilters((p) => ({ ...p, desde: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label small text-muted mb-1">Hasta</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={filters.hasta}
                onChange={(e) => setFilters((p) => ({ ...p, hasta: e.target.value }))}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              {loading ? "Cargando..." : "Filtrar balance"}
            </button>
            {(filters.desde || filters.hasta || appliedRange.desde || appliedRange.hasta) && (
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleClearRange} disabled={loading}>
                Limpiar
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => handleRefresh()}
              disabled={loading}
            >
              Actualizar
            </button>
          </form>
        </div>

        {error && <div className="alert alert-warning py-2 small">{error}</div>}

        {/* KPI principales */}
        <div className="row g-3 mb-4">
          <div className="col-12 col-sm-6 col-xl-3">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <span className="text-uppercase text-muted small">Ingresos totales</span>
                  <span className="badge bg-primary-subtle text-primary border">Finanzas</span>
                </div>
                <div className="fs-4 fw-bold text-primary mb-1">
                  {loading ? "…" : formatCurrency(stats.ingresosTotales)}
                </div>
                <div className="text-muted small">
                  Reservas: {formatCurrency(stats.ingresosReservas)} · Servicios: {formatCurrency(stats.ingresosVentas)}
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <span className="text-uppercase text-muted small">Utilidad neta</span>
                  <span
                    className={`badge border ${
                      stats.utilidad >= 0 ? "bg-success-subtle text-success" : "bg-danger-subtle text-danger"
                    }`}
                  >
                    Balance
                  </span>
                </div>
                <div className={`fs-4 fw-bold mb-1 ${stats.utilidad >= 0 ? "text-success" : "text-danger"}`}>
                  {loading ? "…" : formatCurrency(stats.utilidad)}
                </div>
                <div className="text-muted small">
                  Egresos por compras: {formatCurrency(stats.egresosCompras)} ({stats.totalPurchases} pedidos)
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <span className="text-uppercase text-muted small">Ocupación actual</span>
                  <span className="badge bg-info-subtle text-info border">{stats.totalRooms} hab.</span>
                </div>
                <div className="fs-4 fw-bold mb-1">
                  {loading ? "…" : `${stats.occupancyRate}%`}
                </div>
                <div className="text-muted small">
                  {stats.roomsOcupadas} ocupadas · {stats.roomsLibres} libres · {stats.roomsMantencion} mantención
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-xl-3">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-1">
                  <span className="text-uppercase text-muted small">Reservas totales</span>
                  <span className="badge bg-warning-subtle text-warning border">
                    {stats.resCounts.activas} activas
                  </span>
                </div>
                <div className="fs-4 fw-bold mb-1">
                  {loading ? "…" : stats.totalReservations}
                </div>
                <div className="text-muted small">
                  Ticket promedio: {formatCurrency(stats.avgReservationTicket)} · {stats.totalGuestsInActive} huéspedes activos
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Gráficos / desgloses principales */}
        <div className="row g-3 mb-4">
          <div className="col-lg-6">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h2 className="h6 mb-0">Desglose financiero</h2>
                    <p className="text-muted small mb-0">Comparativa de ingresos, compras y utilidad</p>
                  </div>
                  <Link to="/admin/reports" className="btn btn-outline-primary btn-sm">
                    Ver reportes
                  </Link>
                </div>

                <div className="d-flex flex-column gap-3">
                  <div>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Ingresos por habitaciones (reservas)</span>
                      <strong>{formatCurrency(stats.ingresosReservas)}</strong>
                    </div>
                    <div className="progress" style={{ height: "10px" }}>
                      <div
                        className="progress-bar bg-primary"
                        role="progressbar"
                        style={{ width: pct(stats.ingresosReservas, stats.maxFinancialBar) }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Ingresos por servicios / extras</span>
                      <strong>{formatCurrency(stats.ingresosVentas)}</strong>
                    </div>
                    <div className="progress" style={{ height: "10px" }}>
                      <div
                        className="progress-bar bg-info"
                        role="progressbar"
                        style={{ width: pct(stats.ingresosVentas, stats.maxFinancialBar) }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Egresos por compras a proveedores</span>
                      <strong>{formatCurrency(stats.egresosCompras)}</strong>
                    </div>
                    <div className="progress" style={{ height: "10px" }}>
                      <div
                        className="progress-bar bg-danger"
                        role="progressbar"
                        style={{ width: pct(stats.egresosCompras, stats.maxFinancialBar) }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Utilidad neta del período</span>
                      <strong className={stats.utilidad >= 0 ? "text-success" : "text-danger"}>
                        {formatCurrency(stats.utilidad)}
                      </strong>
                    </div>
                    <div className="progress" style={{ height: "10px" }}>
                      <div
                        className={`progress-bar ${stats.utilidad >= 0 ? "bg-success" : "bg-danger"}`}
                        role="progressbar"
                        style={{ width: pct(Math.abs(stats.utilidad), stats.maxFinancialBar) }}
                      />
                    </div>
                  </div>
                </div>

                <div className="row g-2 mt-3 pt-3 border-top text-center">
                  <div className="col-4">
                    <div className="small text-muted">Valor inventario</div>
                    <div className="fw-semibold">{formatCurrency(stats.inventoryValue)}</div>
                  </div>
                  <div className="col-4">
                    <div className="small text-muted">Nómina mensual</div>
                    <div className="fw-semibold">{formatCurrency(stats.totalPayroll)}</div>
                  </div>
                  <div className="col-4">
                    <div className="small text-muted">Compras hist.</div>
                    <div className="fw-semibold">{formatCurrency(stats.totalPurchasesAmount)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="card h-100 border shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h2 className="h6 mb-0">Ocupación y estado de reservas</h2>
                    <p className="text-muted small mb-0">Distribución por estado y tipo de habitación</p>
                  </div>
                  <Link to="/admin/rooms" className="btn btn-outline-primary btn-sm">
                    Habitaciones
                  </Link>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Capacidad hotelera ({stats.totalRooms} habitaciones)</span>
                    <span className="text-muted">
                      {stats.roomsLibres} libres · {stats.roomsOcupadas} ocupadas · {stats.roomsMantencion} mantención
                    </span>
                  </div>
                  <div className="progress" style={{ height: "14px" }}>
                    <div
                      className="progress-bar bg-success"
                      style={{ width: `${stats.totalRooms ? (stats.roomsLibres / stats.totalRooms) * 100 : 0}%` }}
                      title={`Libres: ${stats.roomsLibres}`}
                    />
                    <div
                      className="progress-bar bg-danger"
                      style={{ width: `${stats.totalRooms ? (stats.roomsOcupadas / stats.totalRooms) * 100 : 0}%` }}
                      title={`Ocupadas: ${stats.roomsOcupadas}`}
                    />
                    <div
                      className="progress-bar bg-warning"
                      style={{ width: `${stats.totalRooms ? (stats.roomsMantencion / stats.totalRooms) * 100 : 0}%` }}
                      title={`Mantención: ${stats.roomsMantencion}`}
                    />
                  </div>
                </div>

                <div className="row g-2 mb-3">
                  {stats.roomByType.length > 0 ? (
                    stats.roomByType.slice(0, 4).map((item) => (
                      <div className="col-6" key={item.tipo}>
                        <div className="border rounded-3 px-3 py-2 bg-light d-flex justify-content-between align-items-center">
                          <div>
                            <div className="small fw-semibold">{item.tipo}</div>
                            <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                              {item.libres} libres / {item.total} total
                            </div>
                          </div>
                          <span className="badge bg-white text-dark border">{item.ocupadas} oc.</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-12 text-muted small">Sin habitaciones registradas.</div>
                  )}
                </div>

                <div className="pt-2 border-top">
                  <div className="small text-muted mb-2">Estados de reservas</div>
                  <div className="d-flex flex-wrap gap-2">
                    <span className="badge bg-primary-subtle text-primary border">
                      Activas: {stats.resCounts.activas}
                    </span>
                    <span className="badge bg-info-subtle text-info border">
                      En curso (Check-in): {stats.resCounts.enCurso}
                    </span>
                    <span className="badge bg-warning-subtle text-warning border">
                      Checkout pendiente: {stats.resCounts.checkout}
                    </span>
                    <span className="badge bg-secondary-subtle text-secondary border">
                      Finalizadas: {stats.resCounts.finalizadas}
                    </span>
                    <span className="badge bg-danger-subtle text-danger border">
                      Canceladas: {stats.resCounts.canceladas}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Métricas operativas: Inventario, Equipo/Usuarios, Reservas recientes */}
        <div className="row g-3 mb-4">
          <div className="col-lg-4">
            <div className="card h-100 border shadow-sm">
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h6 mb-0">Inventario y servicios</h2>
                  <Link to="/admin/inventory" className="btn btn-outline-secondary btn-sm">
                    Inventario
                  </Link>
                </div>

                <div className="row g-2 mb-3 text-center">
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.totalProducts}</div>
                      <div className="text-muted small">Productos</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.totalUnits}</div>
                      <div className="text-muted small">Unidades</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.activeServices}/{stats.totalServices}</div>
                      <div className="text-muted small">Servicios act.</div>
                    </div>
                  </div>
                </div>

                <div className="flex-grow-1">
                  <div className="d-flex justify-content-between align-items-center small mb-2">
                    <span className="text-muted">Alertas de stock bajo</span>
                    <span
                      className={`badge border ${
                        stats.lowStockProducts.length > 0
                          ? "bg-danger-subtle text-danger"
                          : "bg-success-subtle text-success"
                      }`}
                    >
                      {stats.lowStockProducts.length}
                    </span>
                  </div>
                  {stats.lowStockProducts.length > 0 ? (
                    <ul className="list-group list-group-flush small">
                      {stats.lowStockProducts.slice(0, 4).map((p) => (
                        <li key={p.id} className="list-group-item px-0 d-flex justify-content-between align-items-center">
                          <span className="text-truncate me-2">{p.nombre}</span>
                          <span className="badge bg-danger-subtle text-danger border">
                            Stock: {toNumber(p.stock)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted small mb-0">Todos los productos sobre el umbral mínimo.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card h-100 border shadow-sm">
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h6 mb-0">Usuarios y equipo</h2>
                  <Link to="/admin/users" className="btn btn-outline-secondary btn-sm">
                    Usuarios
                  </Link>
                </div>

                <div className="row g-2 mb-3 text-center">
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.totalUsers}</div>
                      <div className="text-muted small">Usuarios</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.activeEmployees}</div>
                      <div className="text-muted small">Emp. activos</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-2 bg-light">
                      <div className="fs-5 fw-bold">{stats.totalDepartments}</div>
                      <div className="text-muted small">Deptos.</div>
                    </div>
                  </div>
                </div>

                <div className="d-flex flex-column gap-2 small flex-grow-1">
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">Clientes registrados</span>
                    <strong>{stats.clientUsers}</strong>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">Personal (Empleados)</span>
                    <strong>{stats.employeeUsers}</strong>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">Administradores</span>
                    <strong>{stats.adminUsers}</strong>
                  </div>
                  <div className="d-flex justify-content-between pt-2 border-top">
                    <span className="text-muted">Fichas de empleado incompletas</span>
                    <span
                      className={`badge border ${
                        stats.incompleteEmployees > 0
                          ? "bg-warning-subtle text-warning"
                          : "bg-success-subtle text-success"
                      }`}
                    >
                      {stats.incompleteEmployees}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span className="text-muted">Consultas / contactos pendientes</span>
                    <span className="badge bg-info-subtle text-info border">
                      {stats.pendingContacts} / {stats.totalContacts}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card h-100 border shadow-sm">
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h6 mb-0">Reservas recientes</h2>
                  <Link to="/admin/reservations" className="btn btn-outline-secondary btn-sm">
                    Ver todas
                  </Link>
                </div>

                <div className="flex-grow-1">
                  {stats.recentReservations.length > 0 ? (
                    <div className="list-group list-group-flush small">
                      {stats.recentReservations.map((r) => (
                        <div key={r.id} className="list-group-item px-0 py-2">
                          <div className="d-flex justify-content-between align-items-center">
                            <span className="fw-semibold text-truncate me-2">
                              #{r.id} · Hab. {r.numero || r.habitacionId}
                            </span>
                            <span className={`badge ${getReservationBadgeClass(r.estado)}`}>
                              {r.estado || "RESERVADA"}
                            </span>
                          </div>
                          <div className="d-flex justify-content-between text-muted mt-1">
                            <span className="text-truncate me-2">
                              {[r.nombre, r.apellido1].filter(Boolean).join(" ") || r.email || `Cliente #${r.clienteId}`}
                            </span>
                            <span className="text-nowrap fw-semibold text-dark">
                              {formatCurrency(r.total ?? r.totalHabitacion)}
                            </span>
                          </div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {formatDateShort(r.fechaInicio)} → {formatDateShort(r.fechaFin)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted small mb-0">Aún no hay reservas registradas.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Accesos directos a los módulos */}
        <div className="pt-3 border-top">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h6 mb-0">Módulos de administración</h2>
            <span className="text-muted small">
              {pagesWithStatus.filter((p) => p.status === PAGE_STATUS.LIVE).length} activos en vivo
            </span>
          </div>
          <div className="row g-3">
            {pagesWithStatus.map((page) => (
              <div className="col-md-4 col-lg-3" key={page.id}>
                <div className={`card h-100 shadow-sm ${page.active ? "border-primary" : ""}`}>
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h5 className="card-title h6 mb-0">{page.title}</h5>
                      <span className={`badge ${getStatusClasses(page.status)}`}>{page.status}</span>
                    </div>
                    <p className="card-text text-muted small flex-grow-1">{page.description}</p>
                    <Link
                      to={page.path}
                      className={`btn btn-sm ${page.active ? "btn-primary" : "btn-outline-primary"} align-self-start`}
                    >
                      Ir
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
