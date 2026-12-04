import { useEffect, useMemo, useState } from "react";
import { createEmployee, deleteEmployee, listEmployees, updateEmployee } from "../../services/employeeService";
import { listDepartments } from "../../services/departmentService";
import { fetchServiceCategories } from "../../services/serviceService";
import { useAuth } from "../../context/AuthContext";

const emptyForm = {
  usuarioId: "",
  nombre: "",
  rol: "",
  email: "",
  sueldo: "",
  estado: "ACTIVO",
  departamento: "",
  fechaContratacion: "",
  habilidadesServicios: [],
  habilidadesProductos: [],
};

const AdminEmployees = () => {
  const { logout } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ search: "", rol: "", estado: "", soloIncompletos: false });
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [highlightMissing, setHighlightMissing] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listEmployees();
      setEmployees(data);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        logout();
        window.location.href = "/login";
      } else {
        setError("No se pudieron cargar los empleados.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadDepartments();
    loadCategories();
  }, []);

  const loadDepartments = async () => {
    try {
      const data = await listDepartments();
      setDepartments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("No se pudieron cargar departamentos", err);
    }
  };

  const loadCategories = async () => {
    setCategoriesError("");
    try {
      const data = await fetchServiceCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("No se pudieron cargar categorías de servicios/productos", err);
      setCategoriesError("No se pudieron cargar categorías, usa agregar manual.");
      setCategories([]);
    }
  };

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      const s = filters.search
        ? `${e.nombre || ""} ${e.email || ""}`.toLowerCase().includes(filters.search.toLowerCase())
        : true;
      const r = filters.rol ? (e.cargo || "").toLowerCase() === filters.rol.toLowerCase() : true;
      const estadoValue = e.estadoLaboral || e.estado || "";
      const st = filters.estado ? estadoValue.toUpperCase() === filters.estado.toUpperCase() : true;
      const inc = filters.soloIncompletos ? e.incompleto : true;
      return s && r && st && inc;
    });
  }, [employees, filters]);

  const handleEdit = (emp) => {
    setEditingId(emp.id || null);
    const servicios = (emp.habilidades || []).filter((h) => (h.tipo || "").toUpperCase() === "SERVICIO").map((h) => h.categoria);
    const productos = (emp.habilidades || []).filter((h) => (h.tipo || "").toUpperCase() === "PRODUCTO").map((h) => h.categoria);
    setForm({
      usuarioId: emp.usuarioId || "",
      nombre: emp.nombre,
      rol: emp.cargo,
      email: emp.email,
      sueldo: emp.sueldoBase,
      estado: emp.estadoLaboral || emp.estado || "ACTIVO",
      departamento: emp.departamentoId ? String(emp.departamentoId) : emp.departamento || "NONE",
      fechaContratacion: emp.fechaContratacion ? emp.fechaContratacion.slice(0, 10) : "",
      habilidadesServicios: servicios,
      habilidadesProductos: productos,
    });
  };

  const handleReset = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const toggleHabilidad = (categoria, tipo) => {
    const key = tipo === "PRODUCTO" ? "habilidadesProductos" : "habilidadesServicios";
    setForm((prev) => {
      const current = new Set(prev[key]);
      if (current.has(categoria)) {
        current.delete(categoria);
      } else {
        current.add(categoria);
      }
      return { ...prev, [key]: Array.from(current) };
    });
  };

  const handleAddCategoria = () => {
    setNewCategoryName("");
    setAddingCategory(true);
  };

  const handleConfirmAddCategoria = () => {
    const normalized = (newCategoryName || "").trim().toUpperCase();
    if (!normalized) return;
    setCategories((prev) => {
      const set = new Set(prev || []);
      set.add(normalized);
      return Array.from(set);
    });
    setNewCategoryName("");
    setAddingCategory(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const habilidades = [
        ...form.habilidadesServicios.map((c) => ({ categoria: c, tipo: "SERVICIO" })),
        ...form.habilidadesProductos.map((c) => ({ categoria: c, tipo: "PRODUCTO" })),
      ];
      const payload = {
        usuarioId: Number(form.usuarioId),
        cargo: form.rol,
        sueldoBase: form.sueldo === "" ? null : Number(form.sueldo),
        fechaContratacion: form.fechaContratacion || new Date().toISOString().slice(0, 10),
        departamentoId: form.departamento && form.departamento !== "NONE" ? Number(form.departamento) : null,
        estadoLaboral: form.estado,
        habilidades,
      };
      if (editingId) {
        await updateEmployee(editingId, payload);
      } else {
        await createEmployee(payload);
      }
      await load();
      handleReset();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        logout();
        window.location.href = "/login";
      } else {
        setError(err?.response?.data?.message || "No se pudo guardar el empleado.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await deleteEmployee(id);
      setConfirmDeleteId(null);
      await load();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        logout();
        window.location.href = "/login";
      } else {
        setError(err?.response?.data?.message || "No se pudo eliminar.");
      }
    }
  };

  return (
    <div className="container-xxl py-4">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4">
        <div>
          <p className="text-uppercase text-muted small mb-1">Admin · Empleados</p>
          <h1 className="h4 mb-1">Equipo y accesos</h1>
          <p className="text-muted small mb-0">Solo ADMIN gestiona altas/bajas de empleados.</p>
        </div>
        {loading && <span className="badge bg-warning-subtle text-warning border">Cargando…</span>}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 g-xl-4 align-items-start">
        <div className="col-lg-5 col-xl-4">
          <div className="card shadow-sm h-100">
            <div className="card-body p-4 p-xl-5">
              <h2 className="h6 mb-4">{editingId ? "Editar empleado" : "Nuevo empleado"}</h2>
              <form className="row g-3" onSubmit={handleSubmit}>
                <div className="col-12">
                  <label className="form-label">Usuario ID</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    value={form.usuarioId}
                    onChange={(e) => setForm((p) => ({ ...p, usuarioId: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Nombre completo</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.nombre}
                    onChange={(e) => setForm((p) => ({ ...p, nombre: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Rol/área</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.rol}
                    onChange={(e) => setForm((p) => ({ ...p, rol: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Sueldo base</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={form.sueldo}
                    onChange={(e) => setForm((p) => ({ ...p, sueldo: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Departamento</label>
                  <select
                    className="form-select"
                    value={form.departamento}
                    onChange={(e) => setForm((p) => ({ ...p, departamento: e.target.value }))}
                  >
                    <option value="NONE">Sin departamento</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Fecha de contratación</label>
                  <input
                    type="date"
                    className="form-control"
                    value={form.fechaContratacion}
                    onChange={(e) => setForm((p) => ({ ...p, fechaContratacion: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Estado</label>
                  <select
                    className="form-select"
                    value={form.estado}
                    onChange={(e) => setForm((p) => ({ ...p, estado: e.target.value }))}
                  >
                    <option value="ACTIVO">Activo</option>
                    <option value="INACTIVO">Inactivo</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label">Habilidades por tipo</label>
                  <div className="d-flex gap-2 flex-wrap align-items-center mb-2">
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleAddCategoria}>
                      Agregar categoría
                    </button>
                    {categoriesError && <span className="text-danger small">{categoriesError}</span>}
                  </div>
                  {addingCategory && (
                    <div className="input-group input-group-sm mb-2">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Categoría (MAYÚSCULAS)"
                        value={newCategoryName}
                        onChange={(ev) => setNewCategoryName(ev.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleConfirmAddCategoria}
                      >
                        Agregar
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => {
                          setAddingCategory(false);
                          setNewCategoryName("");
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                  <div className="row g-2">
                    <div className="col-md-6">
                      <div className="border rounded p-2 h-100">
                        <div className="fw-semibold small mb-2">Servicios</div>
                        {categories.length === 0 && <div className="text-muted small">Sin categorías cargadas.</div>}
                        {categories.map((c) => {
                          const checked = form.habilidadesServicios.includes(c);
                          return (
                            <div className="form-check" key={`svc-${c}`}>
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`svc-${c}`}
                                checked={checked}
                                onChange={() => toggleHabilidad(c, "SERVICIO")}
                              />
                              <label className="form-check-label small" htmlFor={`svc-${c}`}>
                                {c}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div className="border rounded p-2 h-100">
                        <div className="fw-semibold small mb-2">Productos</div>
                        {categories.length === 0 && <div className="text-muted small">Sin categorías cargadas.</div>}
                        {categories.map((c) => {
                          const checked = form.habilidadesProductos.includes(c);
                          return (
                            <div className="form-check" key={`prod-${c}`}>
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`prod-${c}`}
                                checked={checked}
                                onChange={() => toggleHabilidad(c, "PRODUCTO")}
                              />
                              <label className="form-check-label small" htmlFor={`prod-${c}`}>
                                {c}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="form-text">Selecciona qué categorías de servicios y productos puede gestionar.</div>
                </div>
                <div className="col-12 d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={loading}>
                    Guardar
                  </button>
                  {editingId && (
                    <button type="button" className="btn btn-outline-secondary" onClick={handleReset}>
                      Cancelar edición
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-7 col-xl-8">
          <div className="card shadow-sm h-100">
            <div className="card-body p-4 p-xl-5">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-3">
                <div>
                  <h2 className="h6 mb-1">Listado</h2>
                  <p className="text-muted small mb-0">Filtra por rol, estado o nombre.</p>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                  <button
                    className="btn btn-sm btn-outline-secondary px-3"
                    type="button"
                    onClick={() => setFilters({ search: "", rol: "", estado: "" })}
                  >
                    Limpiar filtros
                  </button>
                </div>
              </div>

              <div className="row g-3 mb-4 align-items-end">
                <div className="col-12 col-lg-4">
                  <label className="form-label small text-muted mb-1">Buscar</label>
                  <input
                    type="search"
                    className="form-control"
                    placeholder="Nombre o email"
                    value={filters.search}
                    onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                  />
                </div>
                <div className="col-6 col-lg-4">
                  <label className="form-label small text-muted mb-1">Rol/área</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Recepción"
                    value={filters.rol}
                    onChange={(e) => setFilters((p) => ({ ...p, rol: e.target.value }))}
                  />
                </div>
                <div className="col-6 col-lg-2">
                  <label className="form-label small text-muted mb-1">Estado</label>
                  <select
                    className="form-select"
                    value={filters.estado}
                    onChange={(e) => setFilters((p) => ({ ...p, estado: e.target.value }))}
                  >
                    <option value="">Todos</option>
                    <option value="ACTIVO">Activo</option>
                    <option value="INACTIVO">Inactivo</option>
                  </select>
                </div>
                <div className="col-6 col-lg-2">
                  <label className="form-label small text-muted mb-1">Validación</label>
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="filtroIncompletos"
                      checked={filters.soloIncompletos}
                      onChange={(e) => setFilters((p) => ({ ...p, soloIncompletos: e.target.checked }))}
                    />
                    <label className="form-check-label small text-muted" htmlFor="filtroIncompletos">
                      Solo incompletos
                    </label>
                  </div>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th style={{ width: "24%" }}>Nombre · Email</th>
                      <th style={{ width: "20%" }}>Rol/área · Dept</th>
                      <th style={{ width: "26%" }}>Habilidades</th>
                      <th className="text-end" style={{ width: "12%" }}>Sueldo base</th>
                      <th className="text-center" style={{ width: "10%" }}>Estado</th>
                      <th className="text-end" style={{ width: "8%" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && (
                      <tr>
                        <td colSpan={8} className="py-3 text-muted">
                          Cargando...
                        </td>
                      </tr>
                    )}
                    {!loading &&
                      filtered.map((e) => (
                        <tr
                          key={`${e.id || "usr"}-${e.usuarioId}`}
                          className={highlightMissing && e.incompleto ? "table-warning" : ""}
                        >
                          <td className="py-3">{e.id || "—"}</td>
                          <td className="py-3">
                            <div className="fw-semibold">{e.nombre}</div>
                            <div className="text-muted small">{e.email}</div>
                          </td>
                          <td className="py-3">
                            <div className="d-flex flex-column gap-1">
                              <span className="badge bg-light text-secondary border align-self-start">
                                {e.cargo || e.rol || "Sin rol"}
                              </span>
                              <span className="badge bg-primary-subtle text-primary border align-self-start">
                                {e.departamento || "Sin depto"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3">
                            <div className="d-flex flex-wrap gap-1">
                              {(e.habilidades || []).map((h, idx) => (
                                <span
                                  key={`${h.tipo}-${h.categoria}-${idx}`}
                                  className={h.tipo === "PRODUCTO" ? "badge bg-warning-subtle text-warning border" : "badge bg-info-subtle text-info border"}
                                >
                                  {h.tipo === "PRODUCTO" ? "Prod" : "Serv"} · {h.categoria}
                                </span>
                              ))}
                              {(e.habilidades || []).length === 0 && <span className="text-muted small">—</span>}
                            </div>
                          </td>
                          <td className="py-3 text-end">
                            {e.sueldoBase || e.sueldo
                              ? `$ ${Number(e.sueldoBase || e.sueldo || 0).toLocaleString()}`
                              : "—"}
                          </td>
                          <td className="py-3 text-center">
                            <span
                              className={
                                (e.estadoLaboral || e.estado || "ACTIVO").toUpperCase() === "ACTIVO"
                                  ? "badge bg-success-subtle text-success border"
                                  : "badge bg-secondary-subtle text-secondary border"
                              }
                            >
                              {e.estadoLaboral || e.estado || "ACTIVO"}
                            </span>
                          </td>
                          <td className="text-end py-3">
                            <div className="btn-group btn-group-sm">
                              <button className="btn btn-outline-primary" type="button" onClick={() => handleEdit(e)}>
                                {e.id ? "Editar" : "Completar"}
                              </button>
                              {confirmDeleteId === e.id && e.id ? (
                                <>
                                  <button
                                    className="btn btn-danger"
                                    type="button"
                                    onClick={() => handleDelete(e.id)}
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    className="btn btn-outline-secondary"
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    No
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="btn btn-outline-danger"
                                  type="button"
                                  disabled={!e.id}
                                  onClick={() => setConfirmDeleteId(e.id)}
                                >
                                  Eliminar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    {!loading && filtered.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-3 text-muted small">
                          Sin resultados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminEmployees;
