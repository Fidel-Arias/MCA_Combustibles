"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./warehouses.module.css";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function WarehousesPage() {
    const [warehouses, setWarehouses] = useState([]);
    const [stats, setStats] = useState([]); // [ { day: 1, 'Tanque A': 50 }, ... ]
    const [loading, setLoading] = useState(true);

    // Week Navigation
    const [weekStart, setWeekStart] = useState<Date>(() => {
        const d = new Date();
        const day = d.getDay();
        // Adjust to Monday (1) - if Sunday (0) go back 6 days
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        return new Date(d.setDate(diff));
    });
    const [showRefill, setShowRefill] = useState(null); // ID of warehouse to refill
    const [error, setError] = useState(null);

    // Forms
    const [refillForm, setRefillForm] = useState({
        cantidad: "",
        referencia: ""
    });

    // Pagination & Search
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 4;

    useEffect(() => {
        fetchData();
    }, [weekStart]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const data = await apiFetch("/warehouses");
            setWarehouses(data);

            // Calc Week End (Sunday)
            const start = new Date(weekStart);
            const end = new Date(start);
            end.setDate(end.getDate() + 6);

            const startStr = start.toISOString().split('T')[0];
            const endStr = end.toISOString().split('T')[0];

            // Cargar stats por rango
            const statsData = await apiFetch(`/warehouses/stats/outflow?start_date=${startStr}&end_date=${endStr}`);

            // Opcional: llenar huecos para mostrar línea plana en días sin movimiento
            // (Para simplicidad, mostramos solo lo que retorna la API por ahora)
            setStats(statsData);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const changeWeek = (direction: 'next' | 'prev') => {
        const newStart = new Date(weekStart);
        newStart.setDate(newStart.getDate() + (direction === 'next' ? 7 : -7));
        setWeekStart(newStart);
    };

    const handleRefillChange = (e: any) => setRefillForm({ ...refillForm, [e.target.name]: e.target.value });

    const submitRefill = async (e: any) => {
        e.preventDefault();
        setError(null);
        try {
            await apiFetch(`/warehouses/${showRefill}/refill`, {
                method: "POST",
                body: JSON.stringify({
                    cantidad: parseFloat(refillForm.cantidad),
                    referencia: refillForm.referencia || "Recarga Manual"
                })
            });
            setShowRefill(null);
            setRefillForm({ cantidad: "", referencia: "" });
            fetchData();
        } catch (err: any) {
            setError(err.message);
        }
    };

    // Filter & Pagination Logic
    const filteredWarehouses = warehouses.filter((w: any) => {
        return w.nombre?.toLowerCase().includes(searchTerm.toLowerCase());
    });
    const totalPages = Math.ceil(filteredWarehouses.length / itemsPerPage);
    const paginatedWarehouses = filteredWarehouses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Tanques y Almacenes</h1>
            </div>

            {/* REFILL MODAL */}
            {showRefill && (
                <div className={styles.modalOverlay}>
                    <div className={styles.modal}>
                        <h3>Recargar Tanque</h3>
                        {error && <div className={styles.error}>{error}</div>}
                        <form onSubmit={submitRefill} className={styles.form}>
                            <div className={styles.inputGroup}>
                                <label>Cantidad a Ingresar (Gal)</label>
                                <input type="number" step="0.01" name="cantidad" value={refillForm.cantidad} onChange={handleRefillChange} required autoFocus />
                            </div>
                            <div className={styles.inputGroup}>
                                <label>Referencia / Nota</label>
                                <input name="referencia" value={refillForm.referencia} onChange={handleRefillChange} placeholder="Ej. Factura F001-230" />
                            </div>
                            <div className={styles.modalActions}>
                                <button type="button" onClick={() => setShowRefill(null)} className={styles.cancelBtn}>Cancelar</button>
                                <button type="submit" className={styles.submitBtn}>Recargar</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Filter Bar */}
            {/* <div style={{ marginBottom: '1.5rem', background: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <input
                    type="text"
                    placeholder="🔍 Buscar almacén..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '0.95rem' }}
                />
            </div> */}

            {/* CHART SECTION */}
            <div className={styles.chartCard}>
                <div className={styles.chartHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3>Evolución de Stock (Inventario)</h3>
                    <div className={styles.weekNav} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f3f4f6', borderRadius: '8px', padding: '0.25rem' }}>
                        <button onClick={() => changeWeek('prev')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.25rem' }}><ChevronLeft size={20} /></button>
                        <span className={styles.weekRange} style={{ fontSize: '0.9rem', fontWeight: 600, minWidth: '150px', textAlign: 'center' }}>
                            {weekStart.toLocaleDateString()} - {new Date(new Date(weekStart).setDate(weekStart.getDate() + 6)).toLocaleDateString()}
                        </span>
                        <button onClick={() => changeWeek('next')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.25rem' }}><ChevronRight size={20} /></button>
                    </div>
                </div>

                <div style={{ height: 300, width: "100%", marginTop: '1rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={stats}
                            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                        >
                            <defs>
                                <linearGradient id="colorDiesel" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#8884d8" stopOpacity={0.1} />
                                    <stop offset="95%" stopColor="#8884d8" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorGasolina" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#82ca9d" stopOpacity={0.1} />
                                    <stop offset="95%" stopColor="#82ca9d" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                            <XAxis
                                dataKey="date"
                                tickFormatter={(val) => {
                                    // Val is YYYY-MM-DD
                                    const d = new Date(val + "T00:00:00"); // Force local
                                    // Retornar nombre dia (Lun, Mar...)
                                    return d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
                                }}
                                minTickGap={10}
                            />
                            <YAxis label={{ value: 'Galones', angle: -90, position: 'insideLeft' }} />
                            <Tooltip
                                labelFormatter={(val) => new Date(val).toLocaleDateString()}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            />
                            <Legend />
                            {/* Generar Áreas Dinámicamente según Almacenes */}
                            {warehouses.map((w: any, idx) => (
                                <Area
                                    key={w.id}
                                    type="monotone"
                                    dataKey={w.nombre}
                                    stroke={idx === 0 ? "#8884d8" : "#82ca9d"}
                                    fillOpacity={1}
                                    fill={idx === 0 ? "url(#colorDiesel)" : "url(#colorGasolina)"}
                                    strokeWidth={3}
                                    activeDot={{ r: 8 }}
                                    dot={(props: any) => {
                                        const { cx, cy, payload } = props;
                                        // Si hubo recarga en este tanque, pintar un punto destacado
                                        if (payload[`refill_${w.nombre}`]) {
                                            const qty = payload[`refill_qty_${w.nombre}`] || 0;
                                            return (
                                                <g key={`dot-${w.id}-${payload.date}`}>
                                                    <circle cx={cx} cy={cy} r={6} fill="white" stroke={idx === 0 ? "#8884d8" : "#82ca9d"} strokeWidth={3} />
                                                    <circle cx={cx} cy={cy} r={2} fill={idx === 0 ? "#8884d8" : "#82ca9d"} />
                                                    <text x={cx} y={cy - 22} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#10b981">
                                                        COMPRA
                                                    </text>
                                                    <text x={cx} y={cy - 10} textAnchor="middle" fontSize="10" fontWeight="600" fill="#374151">
                                                        +{qty.toLocaleString()} gal
                                                    </text>
                                                </g>
                                            );
                                        }
                                        return null;
                                    }}
                                />
                            ))}
                        </AreaChart>
                    </ResponsiveContainer>
                    {!loading && stats.length === 0 && (
                        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#999' }}>
                            Sin datos para este periodo
                        </div>
                    )}
                </div>
            </div>

            {/* LIST */}
            <div className={styles.gridList}>
                {loading ? <p>Cargando...</p> : paginatedWarehouses.map((w: any) => {
                    const isLow = w.stock_actual < 200;
                    return (
                        <div key={w.id} className={styles.card}>
                            <div className={styles.cardHeader}>
                                <div>
                                    <div className={styles.iconWrapper}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                                    </div>
                                    <div className={styles.titleSection}>
                                        <h4>{w.nombre}</h4>
                                        <span>{w.tipo_combustible}</span>
                                    </div>
                                </div>

                                {isLow ? (
                                    <span className={`${styles.statusBadge} ${styles.statusError}`}>
                                        ⚠️ Stock Bajo
                                    </span>
                                ) : (
                                    <span className={`${styles.statusBadge} ${styles.statusOk}`}>
                                        ✓ Normal
                                    </span>
                                )}
                            </div>

                            <div className={styles.stats}>
                                <div style={{ fontSize: '0.9rem', color: '#6B7280', marginBottom: '0.5rem' }}>Stock Actual</div>
                                <div className={styles.stockValue} style={{
                                    fontSize: '2.5rem',
                                    fontWeight: '700',
                                    color: isLow ? 'var(--error)' : 'var(--foreground)',
                                    lineHeight: '1'
                                }}>
                                    {w.stock_actual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    <span style={{ fontSize: '1rem', color: '#6B7280', marginLeft: '0.5rem', fontWeight: '500' }}>Gal</span>
                                </div>
                            </div>

                            <button className={styles.primaryBtn} style={{ width: '100%' }} onClick={() => setShowRefill(w.id)}>
                                + Recargar Tanque
                            </button>
                        </div>
                    );
                })}
            </div>

            {!loading && paginatedWarehouses.length === 0 && (
                <p style={{ textAlign: 'center', color: '#666', marginTop: '2rem' }}>No se encontraron almacenes.</p>
            )}

            {/* Pagination Controls */}
            {!loading && totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', padding: '1rem', background: 'white', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                    <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        style={{ padding: '0.5rem 1rem', border: '1px solid #d1d5db', borderRadius: '6px', background: currentPage === 1 ? '#f3f4f6' : 'white', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                    >
                        Anterior
                    </button>
                    <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                        Página {currentPage} de {totalPages}
                    </span>
                    <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        style={{ padding: '0.5rem 1rem', border: '1px solid #d1d5db', borderRadius: '6px', background: currentPage === totalPages ? '#f3f4f6' : 'white', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                    >
                        Siguiente
                    </button>
                </div>
            )}
        </div>
    );
}
