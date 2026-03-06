"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./abastecimientos.module.css";

export default function AbastecimientosPage() {
    const [history, setHistory] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);

    const [form, setForm] = useState({
        vehiculo_id: "",
        cantidad_galones: "",
        observaciones: ""
    });

    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    // Pagination & Search
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 8;

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [abastData, vehiclesData] = await Promise.all([
                apiFetch("/abastecimientos"),
                apiFetch("/vehicles")
            ]);
            setHistory(abastData);
            setVehicles(vehiclesData);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        // Get Current User ID
        const userStr = localStorage.getItem("user");
        if (!userStr) {
            setError("No se ha identificado el usuario. Reloguee por favor.");
            return;
        }
        const user = JSON.parse(userStr);

        try {
            if (!form.vehiculo_id) throw new Error("Seleccione un vehículo");

            await apiFetch("/abastecimientos", {
                method: "POST",
                body: JSON.stringify({
                    vehiculo_id: form.vehiculo_id,
                    cantidad_galones: parseFloat(form.cantidad_galones),
                    observaciones: form.observaciones,
                    abastecedor_id: user.id
                })
            });

            setSuccess("Abastecimiento registrado correctamente.");
            setForm({ vehiculo_id: "", cantidad_galones: "", observaciones: "" });

            // Refresh list
            const newData = await apiFetch("/abastecimientos");
            setHistory(newData);
        } catch (err) {
            setError(err.message);
        }
    };

    // Filter & Pagination Logic
    const filteredHistory = history.filter((item: any) => {
        const term = searchTerm.toLowerCase();
        return item.vehiculo_placa?.toLowerCase().includes(term);
    });

    const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);
    const paginatedHistory = filteredHistory.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Registro de Abastecimiento</h1>
            </div>

            <div className={styles.contentGrid}>
                {/* FORM LEFT */}
                <div className={styles.formCard}>
                    <h3>Nueva Recarga</h3>
                    {error && <div className={styles.error}>{error}</div>}
                    {success && <div className={styles.success}>{success}</div>}

                    <form onSubmit={handleSubmit} className={styles.form}>
                        <div className={styles.inputGroup}>
                            <label>Vehículo</label>
                            <select name="vehiculo_id" value={form.vehiculo_id} onChange={handleChange} required>
                                <option value="">-- Seleccionar --</option>
                                {vehicles.map(v => (
                                    <option key={v.id} value={v.id}>
                                        {v.placa} - {v.nombre} ({v.tipo_combustible})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className={styles.inputGroup}>
                            <label>Cantidad (Galones)</label>
                            <input
                                type="number"
                                step="0.01"
                                name="cantidad_galones"
                                value={form.cantidad_galones}
                                onChange={handleChange}
                                required
                                placeholder="0.00"
                            />
                        </div>

                        <div className={styles.inputGroup}>
                            <label>Observaciones (Opcional)</label>
                            <textarea
                                name="observaciones"
                                value={form.observaciones}
                                onChange={handleChange}
                                rows={3}
                            />
                        </div>

                        <button type="submit" className={styles.submitBtn}>Registrar Salida</button>
                    </form>
                </div>

                {/* LIST RIGHT */}
                <div className={styles.historyCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3>Historial Reciente</h3>
                        <input
                            type="text"
                            placeholder="Buscar placa..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', fontSize: '0.85rem' }}
                        />
                    </div>

                    <div className={styles.tableWrapper}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Vehículo</th>
                                    <th>Cantidad</th>
                                    <th>Almacén</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td colSpan={4}>Cargando...</td></tr>
                                ) : paginatedHistory.map((item: any) => (
                                    <tr key={item.id}>
                                        <td>{new Date(item.fecha_hora).toLocaleDateString()} {new Date(item.fecha_hora).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                        <td className={styles.bold}>{item.vehiculo_placa}</td>
                                        <td className={styles.highlight}>{item.cantidad_galones.toFixed(2)} Gal</td>
                                        <td>{item.almacen_origen}</td>
                                    </tr>
                                ))}
                                {!loading && paginatedHistory.length === 0 && (
                                    <tr><td colSpan={4} className={styles.empty}>No hay registros recientes</td></tr>
                                )}
                            </tbody>
                        </table>

                        {/* Pagination Controls */}
                        {!loading && totalPages > 1 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #eee' }}>
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    style={{ padding: '0.4rem 0.8rem', border: '1px solid #ddd', borderRadius: '4px', background: currentPage === 1 ? '#f9f9f9' : 'white', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', fontSize: '0.85rem' }}
                                >
                                    Anterior
                                </button>
                                <span style={{ color: '#888', fontSize: '0.8rem' }}>
                                    {currentPage} / {totalPages}
                                </span>
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    disabled={currentPage === totalPages}
                                    style={{ padding: '0.4rem 0.8rem', border: '1px solid #ddd', borderRadius: '4px', background: currentPage === totalPages ? '#f9f9f9' : 'white', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', fontSize: '0.85rem' }}
                                >
                                    Siguiente
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
