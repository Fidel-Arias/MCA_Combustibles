"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./jornadas.module.css";
import Swal from 'sweetalert2';
import { Edit, X, Trash2 } from "lucide-react";

export default function JornadasPage() {
    const [user, setUser] = useState(null);

    // Data State
    const [jornadas, setJornadas] = useState([]);
    const [activeJornada, setActiveJornada] = useState(null);
    const [vehicles, setVehicles] = useState([]);
    const [operators, setOperators] = useState([]);

    // Filters
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("TODOS");
    const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);

    // UI State
    const [loading, setLoading] = useState(true);
    const [showStartModal, setShowStartModal] = useState(false);

    // Forms
    const [startForm, setStartForm] = useState({
        vehiculo_id: "",
        operador_id: "",
        combustible_abastecido: 0,
        observaciones: "",
        fecha_inicio: ""
    });

    const [closeForm, setCloseForm] = useState({
        lectura_final: "",
        observaciones: ""
    });

    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    // Edit State
    const [editingJornada, setEditingJornada] = useState<any>(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editForm, setEditForm] = useState({
        operador_id: "",
        combustible_abastecido: 0,
        observaciones: "",
        lectura_final: ""
    });

    // Initial Load (User & Metadata)
    useEffect(() => {
        const init = async () => {
            const u = JSON.parse(localStorage.getItem("user") || "{}");
            setUser(u);

            if (u.role === "ADMIN") {
                await loadMetadata();
                // Fetch all journeys for today
                fetchJornadas("", "TODOS", new Date().toISOString().split('T')[0]);
            } else if (u.role === "OPERADOR") {
                loadOperatorData(u.id);
            }
        };
        init();
    }, []);

    // Search/Filter Effect for Admin
    useEffect(() => {
        if (user?.role === "ADMIN") {
            const timeoutId = setTimeout(() => {
                fetchJornadas(searchTerm, statusFilter, dateFilter);
            }, 500); // 500ms Debounce
            return () => clearTimeout(timeoutId);
        }
    }, [searchTerm, statusFilter, dateFilter]);

    const loadMetadata = async () => {
        try {
            const [vehiclesData, usersData] = await Promise.all([
                apiFetch("/vehicles"),
                apiFetch("/users")
            ]);
            setVehicles(vehiclesData);
            setOperators(usersData.filter((u: any) => u.role === "OPERADOR"));
        } catch (err) {
            console.error("Error loading metadata:", err);
        }
    };

    const fetchJornadas = async (search: string, status: string, date: string) => {
        try {
            setLoading(true);
            const query = new URLSearchParams({
                limit: "0", // 0 means all items in the modified backend
                search: search,
                fecha: date || ""
            });

            if (status !== "TODOS") query.append("estado", status);

            const response = await apiFetch(`/jornadas?${query.toString()}`);

            if (response.items) {
                setJornadas(response.items);
            } else {
                // Fallback (Array Response)
                setJornadas(response);
            }
        } catch (err) {
            console.error(err);
            setError("Error cargando jornadas.");
        } finally {
            setLoading(false);
        }
    };

    const loadOperatorData = async (userId) => {
        try {
            setLoading(true);
            try {
                const active = await apiFetch(`/jornadas/active/${userId}`);
                setActiveJornada(active);
            } catch (e: any) {
                if (e.message.includes("404") || e.message.includes("Sin jornada activa")) {
                    setActiveJornada(null);
                } else {
                    console.error(e);
                }
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleStartChange = (e) => setStartForm({ ...startForm, [e.target.name]: e.target.value });
    const handleCloseChange = (e) => setCloseForm({ ...closeForm, [e.target.name]: e.target.value });
    const handleEditFormChange = (e) => setEditForm({ ...editForm, [e.target.name]: e.target.value });

    const handleEditClick = (jornada: any) => {
        setEditingJornada(jornada);
        setEditForm({
            operador_id: jornada.operador?.id || "",
            combustible_abastecido: jornada.combustible_abastecido || 0,
            observaciones: (jornada.estado === "CERRADA" ? jornada.observaciones_fin : jornada.observaciones_inicio) || "",
            lectura_final: jornada.lectura_final || ""
        });
        setShowEditModal(true);
    };

    const handleUpdateActive = async (e: any) => {
        e.preventDefault();
        setError(null);
        try {
            const payload: any = {
                operador_id: editForm.operador_id,
                combustible_abastecido: parseFloat(String(editForm.combustible_abastecido || 0)),
                observaciones: editForm.observaciones
            };

            if (editingJornada.estado === "CERRADA") {
                payload.lectura_final = parseFloat(String(editForm.lectura_final || 0));
            }

            await apiFetch(`/jornadas/${editingJornada.id}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            setShowEditModal(false);
            setEditingJornada(null);
            fetchJornadas(searchTerm, statusFilter, dateFilter);
            Swal.fire({
                icon: 'success',
                title: 'Jornada Corregida',
                text: 'Los cambios se guardaron y el stock/lectura fue actualizado.',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleDeleteActive = async (id: string) => {
        const result = await Swal.fire({
            title: '¿Eliminar jornada activa?',
            text: "El combustible abastecido será devuelto al almacén.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#3b82f6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (!result.isConfirmed) return;

        try {
            await apiFetch(`/jornadas/${id}`, { method: "DELETE" });
            fetchJornadas(searchTerm, statusFilter, dateFilter);
            Swal.fire({
                icon: 'success',
                title: 'Eliminado',
                text: 'La jornada ha sido eliminada y el stock devuelto.',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (err: any) {
            Swal.fire('Error', err.message, 'error');
        }
    };

    const submitStart = async (e) => {
        e.preventDefault();
        setError(null);
        try {
            const payload: any = {
                ...startForm,
                admin_id: user.id,
                combustible_abastecido: parseFloat(String(startForm.combustible_abastecido || 0))
            };

            if (startForm.fecha_inicio) {
                payload.fecha_inicio = new Date(startForm.fecha_inicio).toISOString();
            } else {
                delete payload.fecha_inicio;
            }

            await apiFetch("/jornadas", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            setShowStartModal(false);
            setStartForm({ vehiculo_id: "", operador_id: "", combustible_abastecido: 0, observaciones: "", fecha_inicio: "" });
            fetchJornadas(searchTerm, statusFilter, dateFilter);
            setSuccess("Jornada iniciada correctamente.");
        } catch (err: any) {
            setError(err.message);
        }
    };

    const [file, setFile] = useState<File | null>(null);

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const finalizeJornada = async () => {
        try {
            if (!activeJornada) return;

            // 1. Upload File if exists
            let evidenciaUrl = null;
            if (file) {
                const formData = new FormData();
                formData.append("file", file);

                try {
                    const uploadRes = await apiFetch("/upload", {
                        method: "POST",
                        body: formData
                    });
                    evidenciaUrl = uploadRes.url;
                } catch (uploadErr: any) {
                    setError("Error subiendo imagen: " + uploadErr.message);
                    return;
                }
            }

            const payload = {
                lectura_final: parseFloat(closeForm.lectura_final),
                observaciones: closeForm.observaciones,
                evidencia_url: evidenciaUrl,
            };

            await apiFetch(`/jornadas/${activeJornada.id}/cerrar`, {
                method: "POST",
                body: JSON.stringify(payload)
            });

            setActiveJornada(null);
            setSuccess("Turno cerrado exitosamente.");
            setFile(null);
            setCloseForm({ lectura_final: "", observaciones: "" });
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleCloseAttempt = async (e) => {
        e.preventDefault();
        setError(null);

        if (!activeJornada) return;

        const finalReading = parseFloat(closeForm.lectura_final);
        const initialReading = activeJornada.lectura_inicial;

        // Validaciones Básicas
        if (isNaN(finalReading)) {
            setError("Ingrese una lectura válida.");
            return;
        }

        if (finalReading < initialReading) {
            setError(`La lectura final no puede ser menor a la inicial (${initialReading}).`);
            return;
        }

        // Validación Foto (DESACTIVADO TEMPORALMENTE)
        /*
        if (!file) {
            setError("📷 Es OBLIGATORIO subir la foto del tablero para finalizar el turno.");
            return;
        }
        */

        // Validaciones HORÓMETRO
        if (activeJornada.vehiculo?.tipo_medicion === "HOROMETRO") {
            const horasUso = finalReading - initialReading;

            if (horasUso > 24) {
                Swal.fire({
                    icon: 'error',
                    title: 'Lectura Inválida',
                    text: 'No es posible registrar más de 24 horas continuas. Verifique los datos.',
                    confirmButtonColor: '#ef4444'
                });
                return;
            }

            if (horasUso > 12) {
                const result = await Swal.fire({
                    title: '⚠️ ¿Jornada Extensa?',
                    html: `Estás registrando <strong>${horasUso.toFixed(2)} horas</strong> de trabajo.<br/>¿Es correcto este valor?`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#f59e0b',
                    cancelButtonColor: '#6b7280',
                    confirmButtonText: 'Sí, confirmar',
                    cancelButtonText: 'Revisar',
                    backdrop: `rgba(0,0,0,0.4)`
                });

                if (!result.isConfirmed) return;
            }
        }

        // Si pasa todas las validaciones
        await finalizeJornada();
    };

    if (loading && !jornadas.length) return <div className={styles.loading}>Cargando...</div>;

    // --- ADMIN VIEW ---
    if (user?.role === "ADMIN") {
        return (
            <div className={styles.container}>
                <div className={styles.header}>
                    <h1>Gestión de Jornadas</h1>
                    <button className={styles.primaryBtn} onClick={() => setShowStartModal(true)}>
                        + Iniciar Jornada
                    </button>
                </div>

                {error && <div className={styles.error}>{error}</div>}
                {success && <div className={styles.success}>{success}</div>}

                {/* Filters Bar */}
                <div className={styles.filtersBar}>
                    <div className={styles.searchWrapper}>
                        <input
                            type="text"
                            placeholder="Buscar por placa, vehículo, operador..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); }}
                            className={styles.searchInput}
                        />
                    </div>

                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => { setDateFilter(e.target.value); }}
                        className={styles.dateInput}
                        title="Filtrar por fecha"
                    />

                    <select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); }}
                        className={styles.statusSelect}
                    >
                        <option value="TODOS">Todos los Estados</option>
                        <option value="ABIERTA">Abierta</option>
                        <option value="CERRADA">Cerrada</option>
                    </select>
                </div>

                {showStartModal && (
                    <div className={styles.modalOverlay}>
                        <div className={styles.modal}>
                            <h3>Asignar Vehículo y Operador</h3>
                            <form onSubmit={submitStart} className={styles.form}>
                                <div className={styles.inputGroup}>
                                    <label>Fecha Inicio (Opcional - Para Regularizar)</label>
                                    <input
                                        type="datetime-local"
                                        name="fecha_inicio"
                                        value={startForm.fecha_inicio}
                                        onChange={handleStartChange}
                                    />
                                    <small style={{ fontSize: '0.75rem', color: '#6b7280' }}>Dejar vacío para usar la hora actual.</small>
                                </div>

                                <div className={styles.inputGroup}>
                                    <label>Vehículo</label>
                                    <select name="vehiculo_id" value={startForm.vehiculo_id} onChange={handleStartChange} required>
                                        <option value="">-- Seleccionar --</option>
                                        {vehicles.map((v: any) => (
                                            <option key={v.id} value={v.id}>{v.placa} - {v.nombre}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Alerta de Vehículo Ocupado - requires local filter on current page OR separate endpoint check. For now checking loaded page. */}
                                {(() => {
                                    if (!startForm.vehiculo_id) return null;
                                    const selectedVehicle: any = vehicles.find((v: any) => v.id === startForm.vehiculo_id);

                                    // Skip check for NINGUNO vehicles as they close immediately
                                    if (selectedVehicle?.tipo_medicion === "NINGUNO") return null;

                                    // WARNING: Only checks current page. Ideal would be a backend check endpoint.
                                    const activeJornadaForVehicle = jornadas.find((j: any) =>
                                        j.vehiculo?.id === startForm.vehiculo_id && j.estado === "ABIERTA"
                                    );

                                    if (activeJornadaForVehicle) {
                                        return (
                                            <div style={{ marginBottom: '1rem', marginTop: '-0.5rem', padding: '0.75rem', backgroundColor: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '6px', color: '#b91c1c', fontSize: '0.85rem' }}>
                                                <strong>⛔ Error:</strong> Este vehículo tiene una jornada activa con:
                                                <div style={{ paddingLeft: '0.5rem', marginTop: '0.25rem' }}>
                                                    Operador: {activeJornadaForVehicle.operador?.nombre} <br />
                                                    Inicio: {new Date(activeJornadaForVehicle.fecha_inicio).toLocaleString()}
                                                </div>
                                            </div>
                                        );
                                    }
                                    return null;
                                })()}

                                {/* Indicador Dinámico de Combustible */}
                                {(() => {
                                    const selectedVehicle: any = vehicles.find((v: any) => v.id === startForm.vehiculo_id);
                                    if (selectedVehicle && selectedVehicle.tipo_medicion !== "NINGUNO") {
                                        const current = selectedVehicle.combustible_actual || 0;
                                        const max = selectedVehicle.capacidad_tanque || 100;
                                        const added = parseFloat(String(startForm.combustible_abastecido || 0));
                                        const total = Math.min(current + added, max);

                                        const currentPercent = Math.min((current / max) * 100, 100);
                                        const addedPercent = Math.min((added / max) * 100, 100 - currentPercent);

                                        return (
                                            <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#f3f4f6', borderRadius: '8px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>
                                                    <span>Nivel de Combustible</span>
                                                    <span>{total.toFixed(2)} / {max} Gal</span>
                                                </div>

                                                <div style={{ height: '12px', width: '100%', backgroundColor: '#e5e7eb', borderRadius: '6px', overflow: 'hidden', display: 'flex' }}>
                                                    <div style={{ width: `${currentPercent}%`, backgroundColor: '#3b82f6', transition: 'width 0.3s' }} title={`Actual: ${current.toFixed(2)} Gal`} />
                                                    {added > 0 && (
                                                        <div style={{ width: `${addedPercent}%`, backgroundColor: '#10b981', transition: 'width 0.3s', backgroundImage: 'linear-gradient(45deg,rgba(255,255,255,.15) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.15) 50%,rgba(255,255,255,.15) 75%,transparent 75%,transparent)', backgroundSize: '1rem 1rem' }} title={`Agregado: ${added.toFixed(2)} Gal`}></div>
                                                    )}
                                                </div>

                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.75rem', color: '#6b7280' }}>
                                                    <span>Actual: {current.toFixed(2)}</span>
                                                    {added > 0 && <span style={{ color: '#10b981', fontWeight: 600 }}>+{added.toFixed(2)} Nuevo</span>}
                                                </div>
                                            </div>
                                        );
                                    }
                                    return null;
                                })()}

                                <div className={styles.inputGroup}>
                                    <label>Operador</label>
                                    <select name="operador_id" value={startForm.operador_id} onChange={handleStartChange} required>
                                        <option value="">-- Seleccionar --</option>
                                        {operators.map((op: any) => (
                                            <option key={op.id} value={op.id}>{op.nombre} (DNI: {op.dni})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className={styles.inputGroup}>
                                    <label>Abastecimiento (Galones)</label>
                                    <input type="number" step="0.01" name="combustible_abastecido" value={startForm.combustible_abastecido} onChange={handleStartChange} placeholder="0 si no abastece" />
                                </div>
                                <div className={styles.inputGroup}>
                                    <label>Observaciones</label>
                                    <input name="observaciones" value={startForm.observaciones} onChange={handleStartChange} />
                                </div>
                                <div className={styles.modalActions}>
                                    <button type="button" onClick={() => setShowStartModal(false)} className={styles.cancelBtn}>Cancelar</button>
                                    <button type="submit" className={styles.submitBtn}>
                                        {(() => {
                                            const v: any = vehicles.find((veh: any) => veh.id === startForm.vehiculo_id);
                                            return v?.tipo_medicion === "NINGUNO" ? "Registrar Entrega Inmediata" : "Iniciar Turno";
                                        })()}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* History Table */}
                <div className={styles.tableCard}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Estado</th>
                                <th>Fecha Inicio</th>
                                <th>Vehículo</th>
                                <th>Operador</th>
                                <th>Abastecimiento</th>
                                <th>Lectura Inicio</th>
                                <th>Lectura Fin</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {jornadas.map((j: any) => (
                                <tr key={j.id}>
                                    <td>
                                        <span
                                            style={{
                                                background: j.estado === "ABIERTA" ? "#dbeafe" : "#dcfce7",
                                                color: j.estado === "ABIERTA" ? "#1e40af" : "#166534",
                                                padding: "0.35rem 0.85rem",
                                                borderRadius: "99px",
                                                fontSize: "0.75rem",
                                                fontWeight: 700,
                                                letterSpacing: "0.025em",
                                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                            }}
                                        >
                                            {j.estado}
                                        </span>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 600 }}>{new Date(j.fecha_inicio).toLocaleDateString()}</div>
                                        <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>{new Date(j.fecha_inicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 700, color: "#111827" }}>{j.vehiculo?.nombre || "Vehículo Eliminado"}</div>
                                        <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>{j.vehiculo?.placa || "N/A"}</div>
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 500, color: "#374151" }}>{j.operador?.nombre || "Desconocido"}</div>
                                        {j.operador?.dni && <div style={{ fontSize: "0.8rem", color: "#9ca3af" }}>DNI: {j.operador.dni}</div>}
                                    </td>
                                    <td>
                                        {j.combustible_abastecido > 0 ? (
                                            <span style={{ color: '#059669', fontWeight: 600, background: '#ecfdf5', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>+{Number(j.combustible_abastecido).toFixed(2)} Gal</span>
                                        ) : (
                                            <span style={{ color: '#9ca3af' }}>0 Gal</span>
                                        )}
                                    </td>
                                    <td style={{ fontWeight: 500 }}>
                                        {j.vehiculo?.tipo_medicion === "NINGUNO" ? (
                                            <span style={{ fontStyle: 'italic', color: '#9ca3af', fontSize: '0.85rem' }}>Sin medición</span>
                                        ) : (
                                            j.lectura_inicial
                                        )}
                                    </td>
                                    <td style={{ fontWeight: 500 }}>
                                        {j.vehiculo?.tipo_medicion === "NINGUNO" ? (
                                            <span style={{ fontStyle: 'italic', color: '#9ca3af', fontSize: '0.85rem' }}>Sin medición</span>
                                        ) : (
                                            j.lectura_final || <span style={{ color: '#9ca3af' }}>-</span>
                                        )}
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button
                                                onClick={() => handleEditClick(j)}
                                                style={{ color: '#3b82f6', background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
                                                title="Corregir Jornada"
                                            >
                                                <Edit size={18} />
                                            </button>
                                            {j.estado === "ABIERTA" && (
                                                <button
                                                    onClick={() => handleDeleteActive(j.id)}
                                                    style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
                                                    title="Eliminar Jornada"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Mobile Cards View */}
                    <div className={styles.mobileCardsContainer}>
                        {jornadas.map((j: any) => (
                            <div key={j.id} className={styles.mobileCard}>
                                <div className={styles.cardHeader}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                        <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem' }}>{j.vehiculo?.nombre || "Vehículo Eliminado"}</div>
                                        <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>Placa: {j.vehiculo?.placa || "N/A"}</div>
                                    </div>
                                    <span
                                        style={{
                                            background: j.estado === "ABIERTA" ? "#dbeafe" : "#dcfce7",
                                            color: j.estado === "ABIERTA" ? "#1e40af" : "#166534",
                                            padding: "0.35rem 0.75rem",
                                            borderRadius: "99px",
                                            fontSize: "0.75rem",
                                            fontWeight: 700,
                                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                        }}
                                    >
                                        {j.estado}
                                    </span>
                                </div>

                                <div className={styles.cardBody}>
                                    <div className={styles.cardField}>
                                        <span className={styles.fieldLabel}>Inicio</span>
                                        <span className={styles.fieldValue}>{new Date(j.fecha_inicio).toLocaleDateString()}</span>
                                        <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{new Date(j.fecha_inicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                    <div className={styles.cardField}>
                                        <span className={styles.fieldLabel}>Operador</span>
                                        <span className={styles.fieldValue} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {j.operador?.nombre?.split(' ')[0] || "Desconocido"}
                                        </span>
                                    </div>
                                    <div className={styles.cardField}>
                                        <span className={styles.fieldLabel}>Combustible</span>
                                        <span className={styles.fieldValue}>
                                            {j.combustible_abastecido > 0 ? (
                                                <span style={{ color: '#059669', fontWeight: 600 }}>+{Number(j.combustible_abastecido).toFixed(1)} Gal</span>
                                            ) : "0 Gal"}
                                        </span>
                                    </div>
                                    <div className={styles.cardField}>
                                        <span className={styles.fieldLabel}>Lectura</span>
                                        <span className={styles.fieldValue}>
                                            {j.vehiculo?.tipo_medicion === "NINGUNO" ? "N/A" : (j.lectura_final || j.lectura_inicial)}
                                        </span>
                                    </div>
                                </div>

                                <div className={styles.cardActions}>
                                    <button
                                        onClick={() => handleEditClick(j)}
                                        style={{ color: '#3b82f6', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.95rem', fontWeight: 600, padding: '0.5rem' }}
                                    >
                                        <Edit size={18} /> Editar
                                    </button>
                                    {j.estado === "ABIERTA" && (
                                        <button
                                            onClick={() => handleDeleteActive(j.id)}
                                            style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.95rem', fontWeight: 600, padding: '0.5rem' }}
                                        >
                                            <Trash2 size={18} /> Borrar
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {jornadas.length === 0 && <p className={styles.empty} style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>No se encontraron registros.</p>}

                    {/* Pagination Removed */}
                </div>

                {/* EDIT MODAL (CORRECCIÓN) */}
                {showEditModal && editingJornada && (
                    <div className={styles.modalOverlay}>
                        <div className={styles.modal}>
                            <div className={styles.modalHeader}>
                                <h3>Corregir Jornada</h3>
                                <button onClick={() => setShowEditModal(false)} className={styles.closeButton}>
                                    <X size={24} />
                                </button>
                            </div>
                            <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '1rem' }}>
                                Estás editando la jornada del vehículo <strong>{editingJornada.vehiculo?.placa}</strong>.
                                Los cambios en abastecimiento actualizarán automáticamente el stock del almacén y el tanque del vehículo.
                            </p>
                            <form onSubmit={handleUpdateActive} className={styles.form}>

                                {editingJornada.estado === "CERRADA" && (
                                    <div className={styles.inputGroup} style={{ background: '#fffbeb', padding: '0.5rem', borderRadius: '6px', border: '1px solid #fcd34d' }}>
                                        <label style={{ color: '#b45309', fontWeight: 700 }}>Lectura Final (Corrección)</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            name="lectura_final"
                                            value={editForm.lectura_final}
                                            onChange={handleEditFormChange}
                                            required
                                            style={{ borderColor: '#f59e0b' }}
                                        />
                                        <small style={{ color: '#b45309' }}>
                                            ⚠️ Modificar esto reajustará el consumo y la lectura actual del vehículo.
                                        </small>
                                    </div>
                                )}

                                <div className={styles.inputGroup}>
                                    <label>Operador</label>
                                    <select name="operador_id" value={editForm.operador_id} onChange={handleEditFormChange} required>
                                        <option value="">-- Seleccionar --</option>
                                        {operators.map((op: any) => (
                                            <option key={op.id} value={op.id}>{op.nombre} (DNI: {op.dni})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className={styles.inputGroup}>
                                    <label>Abastecimiento (Galones)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        name="combustible_abastecido"
                                        value={editForm.combustible_abastecido}
                                        onChange={handleEditFormChange}
                                        required
                                    />
                                    <small style={{ color: '#6b7280' }}>Valor anterior: {editingJornada.combustible_abastecido} Gal</small>
                                </div>
                                <div className={styles.inputGroup}>
                                    <label>Observaciones</label>
                                    <textarea
                                        name="observaciones"
                                        value={editForm.observaciones}
                                        onChange={handleEditFormChange}
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #d1d5db', minHeight: '80px' }}
                                    />
                                </div>
                                <div className={styles.modalActions}>
                                    <button type="button" onClick={() => setShowEditModal(false)} className={styles.cancelBtn}>Cancelar</button>
                                    <button type="submit" className={styles.submitBtn}>Guardar Corrección</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // --- OPERATOR VIEW ---
    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Mi Jornada</h1>
            </div>

            {error && <div className={styles.error}>{error}</div>}
            {success && <div className={styles.success}>{success}</div>}

            {activeJornada ? (
                <div className={styles.activeCard}>
                    <div className={styles.statusHeader}>
                        <span className={styles.pulse}>●</span>
                        <h2>Turno Activo</h2>
                    </div>

                    <div className={styles.infoGrid}>
                        <div className={styles.infoItem}>
                            <label>Vehículo</label>
                            <span>{activeJornada.vehiculo?.placa} - {activeJornada.vehiculo?.nombre}</span>
                        </div>
                        <div className={styles.infoItem}>
                            <label>Hora Inicio</label>
                            <span>{new Date(activeJornada.fecha_inicio).toLocaleTimeString()}</span>
                        </div>
                        <div className={styles.infoItem}>
                            <label>Lectura Inicial</label>
                            <span>{activeJornada.lectura_inicial}</span>
                        </div>
                    </div>

                    <div className={styles.closeFormContainer}>
                        <h3>Finalizar Turno</h3>
                        <form onSubmit={handleCloseAttempt} className={styles.form}>
                            <div className={styles.inputGroup}>
                                <label>Lectura Final (Odómetro/Horómetro)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    name="lectura_final"
                                    value={closeForm.lectura_final}
                                    onChange={handleCloseChange}
                                    required
                                    placeholder={`Mayor a ${activeJornada.lectura_inicial}`}
                                />
                            </div>
                            <div className={styles.inputGroup}>
                                <label>Observaciones</label>
                                <textarea name="observaciones" value={closeForm.observaciones} onChange={handleCloseChange} />
                            </div>
                            {/* Subida de Foto (DESACTIVADO TEMPORALMENTE) */}
                            {/* 
                            <div className={styles.inputGroup}>
                                <label>Evidencia (Foto de Tablero) <span style={{ color: 'red' }}>*</span></label>
                                <input type="file" accept="image/*" onChange={handleFileChange} required />
                            </div>
                            */}
                            <button type="submit" className={styles.closeBtn}>Terminar Jornada</button>
                        </form>
                    </div>
                </div>
            ) : (
                <div className={styles.waitingCard}>
                    <div className={styles.waitingIcon}>⏳</div>
                    <h2>Esperando Asignación</h2>
                    <p>No tienes ninguna jornada activa en este momento. Por favor contacta al administrador.</p>
                    <button onClick={() => loadOperatorData(user.id)} className={styles.refreshBtn}>Actualizar</button>
                </div>
            )}

        </div>
    );
}
