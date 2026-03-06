"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./reportes.module.css";
import { Eye, X, FileText, TrendingUp, Droplet, Clock, Activity, Users } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function ReportesPage() {
    const [activeTab, setActiveTab] = useState("consumo");
    const [jornadasData, setJornadasData] = useState([]);
    const [warehouseMovements, setWarehouseMovements] = useState([]);
    const [kardexStats, setKardexStats] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedItem, setSelectedItem] = useState<any>(null);

    // Machine Report State
    const [machineReport, setMachineReport] = useState<any>(null);
    const [vehicles, setVehicles] = useState<any[]>([]);
    const [selectedVehicleId, setSelectedVehicleId] = useState("");

    // Operator Report State
    const [operatorReport, setOperatorReport] = useState<any>(null);
    const [operators, setOperators] = useState<any[]>([]);
    const [selectedOperatorId, setSelectedOperatorId] = useState("");

    useEffect(() => {
        apiFetch("/vehicles").then(data => setVehicles(data)).catch(console.error);
        apiFetch("/users").then((data: any[]) => {
            setOperators(data.filter(u => u.role === 'OPERADOR'));
        }).catch(console.error);
    }, []);

    useEffect(() => {
        if (activeTab === "maquina" && selectedVehicleId) {
            setLoading(true);
            apiFetch(`/reportes/maquina/${selectedVehicleId}`)
                .then(data => setMachineReport(data))
                .catch(console.error)
                .finally(() => setLoading(false));
        }
    }, [activeTab, selectedVehicleId]);

    useEffect(() => {
        if (activeTab === "operario" && selectedOperatorId) {
            setLoading(true);
            apiFetch(`/reportes/operador/${selectedOperatorId}`)
                .then(data => setOperatorReport(data))
                .catch(console.error)
                .finally(() => setLoading(false));
        }
    }, [activeTab, selectedOperatorId]);

    // Pagination & Filter
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        if (activeTab === "consumo") {
            const timeoutId = setTimeout(() => {
                fetchJornadas(currentPage, searchTerm);
            }, 500);
            return () => clearTimeout(timeoutId);
        } else if (activeTab === "stock") {
            fetchWarehouseMovements(currentPage);
            fetchKardexStats();
        }
    }, [activeTab, currentPage, searchTerm]);

    const fetchJornadas = async (page: number, search: string) => {
        try {
            setLoading(true);
            const query = new URLSearchParams({
                page: page.toString(),
                limit: itemsPerPage.toString(),
                search: search
            });
            const data = await apiFetch(`/jornadas?${query.toString()}`);

            if (data.items) {
                setJornadasData(data.items);
                setTotalPages(data.total_pages);
            } else {
                setJornadasData(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchWarehouseMovements = async (page: number = 1) => {
        try {
            setLoading(true);
            const query = new URLSearchParams({
                page: page.toString(),
                limit: itemsPerPage.toString()
            });
            const data = await apiFetch(`/reportes/almacen/movimientos?${query.toString()}`);

            if (data.items) {
                setWarehouseMovements(data.items);
                setTotalPages(data.total_pages);
            } else {
                setWarehouseMovements(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchKardexStats = async () => {
        try {
            const data = await apiFetch("/reportes/almacen/stats");
            setKardexStats(data);
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Reportes y Métricas</h1>
            </div>

            <div className={styles.tabs}>
                <button
                    className={`${styles.tab} ${activeTab === "consumo" ? styles.activeTab : ""}`}
                    onClick={() => { setActiveTab("consumo"); setCurrentPage(1); }}
                >
                    Detalle Maquinaria
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "stock" ? styles.activeTab : ""}`}
                    onClick={() => { setActiveTab("stock"); setCurrentPage(1); }}
                >
                    Inventario Tanques
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "maquina" ? styles.activeTab : ""}`}
                    onClick={() => setActiveTab("maquina")}
                >
                    Reporte por Máquina
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "operario" ? styles.activeTab : ""}`}
                    onClick={() => setActiveTab("operario")}
                >
                    Reporte por Operario
                </button>
            </div>

            <div className={styles.content}>
                {loading && <p>Cargando datos...</p>}

                {!loading && activeTab === "consumo" && (
                    <div className={styles.tableCard}>
                        {/* Filter Bar */}
                        <div className={styles.filterBar}>
                            <input
                                type="text"
                                placeholder="🔍 Buscar por vehículo, placa u operador..."
                                value={searchTerm}
                                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                className={styles.filterInput}
                            />
                        </div>

                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Tipo Maquina</th>
                                    <th>Operador</th>
                                    <th>Fecha Registro</th>
                                    <th>Horas/Km</th>
                                    <th>Reabastecimiento</th>
                                    <th>Saldo Anterior</th>
                                    <th>Consumo Real</th>
                                    <th>Stock Final</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {jornadasData.map((row: any, idx) => {
                                    let consumoDisplay = "-";
                                    let saldoAnteriorDisplay = row.stock_inicial !== undefined ? `${row.stock_inicial.toFixed(2)} Gal` : "-";
                                    let stockFinalDisplay = row.stock_final !== undefined && row.estado === "CERRADA" ? `${row.stock_final.toFixed(2)} Gal` : "-";

                                    if (row.estado === "CERRADA") {
                                        if (row.stock_inicial !== undefined && row.stock_final !== undefined) {
                                            const consumo = (row.stock_inicial + (row.combustible_abastecido || 0)) - row.stock_final;
                                            consumoDisplay = `${Math.max(0, consumo).toFixed(2)} Gal`;
                                        } else {
                                            if (row.recorrido_o_horas > 0 && row.vehiculo?.factor_consumo) {
                                                let teorico = 0;
                                                if (row.vehiculo.tipo_medicion === 'ODOMETRO') {
                                                    teorico = row.recorrido_o_horas / row.vehiculo.factor_consumo;
                                                } else {
                                                    teorico = row.recorrido_o_horas * row.vehiculo.factor_consumo;
                                                }
                                                consumoDisplay = `~${(teorico * 1.05).toFixed(2)} Gal`;
                                            }
                                        }
                                    } else {
                                        consumoDisplay = "En curso...";
                                        stockFinalDisplay = "En curso...";
                                    }

                                    const vehiName = row.vehiculo?.nombre || row.vehicle_placa || "N/A";
                                    const vehiPlaca = row.vehiculo?.placa || "";

                                    return (
                                        <tr key={row.id || idx}>
                                            <td>
                                                <div className={styles.bold}>{vehiName}</div>
                                                {vehiPlaca && <div style={{ fontSize: '0.8rem', color: '#666' }}>{vehiPlaca}</div>}
                                            </td>
                                            <td>{row.operador?.nombre || row.operador_nombre || "N/A"}</td>
                                            <td>{new Date(row.fecha_inicio).toLocaleDateString()} {new Date(row.fecha_inicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                            <td>{row.recorrido_o_horas !== undefined ? `${row.recorrido_o_horas.toFixed(2)} ${row.vehiculo?.tipo_medicion === 'HOROMETRO' ? 'h' : 'Km'}` : "-"}</td>
                                            <td>{row.combustible_abastecido ? `${row.combustible_abastecido} Gal` : "0 Gal"}</td>
                                            <td>{saldoAnteriorDisplay}</td>
                                            <td>{consumoDisplay}</td>
                                            <td>{stockFinalDisplay}</td>
                                            <td>
                                                <button
                                                    onClick={() => setSelectedItem(row)}
                                                    className={styles.actionBtn}
                                                    title="Ver Detalles Completos"
                                                >
                                                    <Eye size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {/* Mobile Cards View */}
                        <div className={styles.mobileCardsContainer}>
                            {jornadasData.map((row: any, idx) => {
                                let consumoDisplay = "-";
                                if (row.estado === "CERRADA") {
                                    if (row.stock_inicial !== undefined && row.stock_final !== undefined) {
                                        const consumo = (row.stock_inicial + (row.combustible_abastecido || 0)) - row.stock_final;
                                        consumoDisplay = `${Math.max(0, consumo).toFixed(2)} Gal`;
                                    }
                                }
                                return (
                                    <div key={row.id || idx} className={styles.mobileCard} onClick={() => setSelectedItem(row)}>
                                        <div className={styles.cardHeader}>
                                            <div style={{ flex: 1 }}>
                                                <div className={styles.bold}>{row.vehiculo?.nombre || row.vehicle_placa}</div>
                                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.vehiculo?.placa}</div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <div className={styles.tag} style={{ fontSize: '0.7rem' }}>{new Date(row.fecha_inicio).toLocaleDateString()}</div>
                                                <Eye size={16} color="#94a3b8" />
                                            </div>
                                        </div>
                                        <div className={styles.cardBody}>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Operador</span>
                                                <span className={styles.fieldValue}>{row.operador?.nombre?.split(' ')[0]}</span>
                                            </div>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Recorrido</span>
                                                <span className={styles.fieldValue}>{row.recorrido_o_horas?.toFixed(2)} {row.vehiculo?.tipo_medicion === 'HOROMETRO' ? 'h' : 'Km'}</span>
                                            </div>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Consumo</span>
                                                <span className={styles.fieldValue} style={{ color: 'var(--brand-primary)' }}>{consumoDisplay}</span>
                                            </div>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Abastecido</span>
                                                <span className={styles.fieldValue}>{row.combustible_abastecido || 0} Gal</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {jornadasData.length === 0 && <p className={styles.empty} style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>No hay registros que coincidan.</p>}

                        {/* Pagination Controls */}
                        {totalPages > 1 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderTop: '1px solid #e5e7eb' }}>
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
                )}

                {!loading && activeTab === "stock" && (
                    <div className={styles.fadeIn}>
                        {/* KARDEX CHART SECTION */}
                        <div className={styles.tableCard} style={{ marginBottom: '2rem', padding: '1.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>Balance de Movimientos Diarios</h3>
                                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Comparativa de Ingresos vs Egresos del almacén (Últimos 30 días)</p>
                                </div>
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem' }}>
                                        <div style={{ width: 12, height: 12, background: '#10b981', borderRadius: '2px' }}></div>
                                        <span>Entradas</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem' }}>
                                        <div style={{ width: 12, height: 12, background: '#ef4444', borderRadius: '2px' }}></div>
                                        <span>Salidas</span>
                                    </div>
                                </div>
                            </div>

                            <div style={{ height: 350, width: "100%" }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={kardexStats}
                                        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            dataKey="date"
                                            tickFormatter={(val) => new Date(val + "T00:00:00").toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                            fontSize={12}
                                            tick={{ fill: '#64748b' }}
                                        />
                                        <YAxis fontSize={12} tick={{ fill: '#64748b' }} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                            labelFormatter={(val) => new Date(val + "T00:00:00").toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
                                        />
                                        <Legend verticalAlign="top" height={36} />
                                        <Bar dataKey="ingresos" name="Entradas (Gal)" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                                        <Bar dataKey="egresos" name="Salidas (Gal)" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} />
                                    </BarChart>
                                </ResponsiveContainer>
                                {kardexStats.length === 0 && (
                                    <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
                                        No hay datos estadísticos para el periodo actual.
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className={styles.tableCard}>
                            <div style={{ padding: '1rem', borderBottom: '1px solid #eee', background: '#f8fafc' }}>
                                <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>Kardex de Combustible (Movimientos de Almacén)</h3>
                            </div>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>Fecha</th>
                                        <th>Tipo</th>
                                        <th>Tanque</th>
                                        <th>Cant. (Gal)</th>
                                        <th>Saldo Antes</th>
                                        <th>Saldo Después</th>
                                        <th>Referencia / Motivo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {warehouseMovements.map((tx: any) => {
                                        const getTipoBadge = (tipo: string) => {
                                            let bg = '#eee', color = '#666';
                                            if (tipo === 'INGRESO') { bg = '#dcfce7'; color = '#166534'; }
                                            if (tipo === 'SALIDA') { bg = '#fee2e2'; color = '#991b1b'; }
                                            if (tipo === 'AJUSTE') { bg = '#fef3c7'; color = '#92400e'; }
                                            if (tipo === 'DEVOLUCION') { bg = '#dbeafe'; color = '#1e40af'; }

                                            return (
                                                <span key={tipo} style={{
                                                    padding: '0.25rem 0.6rem',
                                                    borderRadius: '4px',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                    background: bg,
                                                    color: color
                                                }}>
                                                    {tipo}
                                                </span>
                                            );
                                        };

                                        return (
                                            <tr key={tx.id}>
                                                <td>
                                                    <div style={{ fontWeight: 500 }}>{new Date(tx.fecha).toLocaleDateString()}</div>
                                                    <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                                                        {new Date(tx.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </td>
                                                <td>{getTipoBadge(tx.tipo_movimiento)}</td>
                                                <td style={{ fontWeight: 600 }}>{tx.warehouse?.nombre || "Tanque"}</td>
                                                <td style={{
                                                    fontWeight: 700,
                                                    color: tx.tipo_movimiento === 'INGRESO' || tx.tipo_movimiento === 'DEVOLUCION' ? '#059669' : '#dc2626'
                                                }}>
                                                    {tx.tipo_movimiento === 'INGRESO' || tx.tipo_movimiento === 'DEVOLUCION' ? '+' : '-'}{tx.cantidad_galones.toFixed(2)}
                                                </td>
                                                <td>{tx.stock_antes.toFixed(2)}</td>
                                                <td style={{ fontWeight: 600 }}>{tx.stock_despues.toFixed(2)}</td>
                                                <td style={{ fontSize: '0.85rem', color: '#4b5563', maxWidth: '300px' }}>{tx.referencia}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {/* Mobile Cards View */}
                            <div className={styles.mobileCardsContainer}>
                                {warehouseMovements.map((tx: any) => (
                                    <div key={tx.id} className={styles.mobileCard}>
                                        <div className={styles.cardHeader}>
                                            <div>
                                                <div className={styles.bold}>{tx.warehouse?.nombre || "Tanque"}</div>
                                                <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                                                    {new Date(tx.fecha).toLocaleDateString()} {new Date(tx.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </div>
                                            <span style={{
                                                padding: '0.25rem 0.6rem',
                                                borderRadius: '4px',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                background: tx.tipo_movimiento === 'INGRESO' ? '#dcfce7' : '#fee2e2',
                                                color: tx.tipo_movimiento === 'INGRESO' ? '#166534' : '#991b1b'
                                            }}>
                                                {tx.tipo_movimiento}
                                            </span>
                                        </div>
                                        <div className={styles.cardBody}>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Cantidad</span>
                                                <span className={styles.fieldValue} style={{ color: tx.tipo_movimiento === 'INGRESO' ? '#059669' : '#dc2626', fontWeight: 700 }}>
                                                    {tx.tipo_movimiento === 'INGRESO' ? '+' : '-'}{tx.cantidad_galones.toFixed(2)} Gal
                                                </span>
                                            </div>
                                            <div className={styles.cardField}>
                                                <span className={styles.fieldLabel}>Saldo Desp.</span>
                                                <span className={styles.fieldValue}>{tx.stock_despues.toFixed(2)} Gal</span>
                                            </div>
                                            <div className={styles.cardField} style={{ gridColumn: 'span 2' }}>
                                                <span className={styles.fieldLabel}>Referencia</span>
                                                <span className={styles.fieldValue} style={{ fontSize: '0.8rem' }}>{tx.referencia}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {warehouseMovements.length === 0 && (
                                <p className={styles.empty} style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>
                                    No hay movimientos registrados.
                                </p>
                            )}

                            {/* Pagination Controls Stock */}
                            {totalPages > 1 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderTop: '1px solid #e5e7eb' }}>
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
                    </div>
                )}

                {!loading && activeTab === "maquina" && (
                    <div>
                        {/* Selector de Vehículo */}
                        <div className={styles.tableCard} style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600, color: '#374151' }}>Seleccionar Vehículo / Maquinaria</label>
                            <select
                                value={selectedVehicleId}
                                onChange={(e) => setSelectedVehicleId(e.target.value)}
                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '1rem' }}
                            >
                                <option value="">-- Seleccionar --</option>
                                {vehicles.map((v: any) => (
                                    <option key={v.id} value={v.id}>{v.placa} - {v.nombre}</option>
                                ))}
                            </select>
                        </div>

                        {machineReport ? (
                            <div className={styles.fadeIn}>
                                {/* KPI Cards */}
                                <div className={styles.kpiContainer} style={{ marginBottom: '2rem' }}>
                                    <div className={styles.card} style={{ borderLeft: '4px solid #3b82f6', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <TrendingUp size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Total Recorrido</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {machineReport.total_horas_km} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>{machineReport.tipo_medicion === 'HOROMETRO' ? 'Hrs' : 'Km'}</span>
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #10b981', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <Droplet size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Total Combustible</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {machineReport.total_combustible} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>Gal</span>
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #f59e0b', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <Activity size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Promedio Consumo</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {machineReport.promedio_consumo} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>{machineReport.tipo_medicion === 'HOROMETRO' ? 'Gal/Hr' : 'Km/Gal'}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* History Table */}
                                <div className={styles.tableCard}>
                                    <div style={{ padding: '1.25rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>Historial Detallado de Operaciones</h3>
                                    </div>
                                    <table className={styles.table}>
                                        <thead>
                                            <tr>
                                                <th>Fecha</th>
                                                <th>Operador</th>
                                                <th>Lectura Inicial</th>
                                                <th>Lectura Final</th>
                                                <th>Recorrido/Horas</th>
                                                <th>Abastecimiento</th>
                                                <th>Obs.</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {machineReport.historial.map((item: any, idx: number) => (
                                                <tr key={idx}>
                                                    <td style={{ fontWeight: 500 }}>
                                                        {item.fecha.split(' ')[0]}
                                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{item.fecha.split(' ')[1]}</div>
                                                    </td>
                                                    <td>{item.operador}</td>
                                                    <td style={{ color: '#64748b' }}>{item.lectura_inicio}</td>
                                                    <td style={{ color: '#64748b' }}>{item.lectura_fin || '-'}</td>
                                                    <td style={{ fontWeight: 600 }}>
                                                        {item.recorrido > 0 ? `+${item.recorrido.toFixed(2)}` : '-'}
                                                    </td>
                                                    <td>
                                                        {item.combustible_abastecido > 0 ? (
                                                            <span style={{ color: '#059669', fontWeight: 600, background: '#ecfdf5', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                                                                {item.combustible_abastecido} Gal
                                                            </span>
                                                        ) : (
                                                            <span style={{ color: '#cbd5e1' }}>0</span>
                                                        )}
                                                    </td>
                                                    <td style={{ fontSize: '0.85rem', color: '#64748b', maxWidth: '200px' }} title={item.observaciones}>
                                                        {item.observaciones?.length > 30 ? item.observaciones.substring(0, 30) + '...' : item.observaciones}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {/* Mobile Cards View */}
                                    <div className={styles.mobileCardsContainer}>
                                        {machineReport.historial.map((item: any, idx: number) => (
                                            <div key={idx} className={styles.mobileCard}>
                                                <div className={styles.cardHeader}>
                                                    <div style={{ fontWeight: 600 }}>{item.fecha.split(' ')[0]}</div>
                                                    <div className={styles.tag}>{item.fecha.split(' ')[1]}</div>
                                                </div>
                                                <div className={styles.cardBody}>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Operador</span>
                                                        <span className={styles.fieldValue}>{item.operador?.split(' ')[0]}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Recorrido</span>
                                                        <span className={styles.fieldValue}>+{item.recorrido?.toFixed(2)}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Lecturas</span>
                                                        <span className={styles.fieldValue}>{item.lectura_inicio} - {item.lectura_fin || '?'}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Carga</span>
                                                        <span className={styles.fieldValue} style={{ color: item.combustible_abastecido > 0 ? '#10b981' : '#64748b' }}>
                                                            {item.combustible_abastecido || 0} Gal
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {machineReport.historial.length === 0 && (
                                        <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                                            <FileText size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                                            <p>No hay historial de jornadas cerradas para este vehículo aún.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            selectedVehicleId && !loading && (
                                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                                    No se encontraron datos para este vehículo o error de carga.
                                </div>
                            )
                        )}
                        {!selectedVehicleId && (
                            <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #e2e8f0' }}>
                                <Clock size={40} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                                <p>Selecciona un vehículo arriba para ver su reporte detallado.</p>
                            </div>
                        )}
                    </div>
                )}

                {!loading && activeTab === "operario" && (
                    <div>
                        {/* Selector de Operador */}
                        <div className={styles.tableCard} style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600, color: '#374151' }}>Seleccionar Operador</label>
                            <select
                                value={selectedOperatorId}
                                onChange={(e) => setSelectedOperatorId(e.target.value)}
                                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '1rem' }}
                            >
                                <option value="">-- Seleccionar --</option>
                                {operators.map((op: any) => (
                                    <option key={op.id} value={op.id}>{op.nombre}</option>
                                ))}
                            </select>
                        </div>

                        {operatorReport ? (
                            <div className={styles.fadeIn}>
                                {/* KPI Cards */}
                                <div className={styles.kpiContainer} style={{ marginBottom: '2rem' }}>
                                    <div className={styles.card} style={{ borderLeft: '4px solid #6366f1', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <FileText size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Total Jornadas</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {operatorReport.total_jornadas}
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #10b981', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <Droplet size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Total Combustible</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {operatorReport.total_combustible} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>Gal</span>
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #f59e0b', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <Clock size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Horas Trabajadas</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {operatorReport.total_horas} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>Hrs</span>
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #3b82f6', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <TrendingUp size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Km Recorridos</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {operatorReport.total_km} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>Km</span>
                                        </div>
                                    </div>

                                    <div className={styles.card} style={{ borderLeft: '4px solid #8b5cf6', padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem', color: '#64748b' }}>
                                            <Activity size={20} />
                                            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Promedio / Jornada</span>
                                        </div>
                                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
                                            {operatorReport.promedio_gal_jornada} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>Gal</span>
                                        </div>
                                    </div>
                                </div>

                                {/* History Table */}
                                <div className={styles.tableCard}>
                                    <div style={{ padding: '1.25rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#1e293b' }}>Historial de Operaciones</h3>
                                    </div>
                                    <table className={styles.table}>
                                        <thead>
                                            <tr>
                                                <th>Fecha</th>
                                                <th>Vehículo</th>
                                                <th>Tipo</th>
                                                <th>Recorrido</th>
                                                <th>Abastecido</th>
                                                <th>Obs.</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {operatorReport.historial.map((item: any, idx: number) => (
                                                <tr key={idx}>
                                                    <td style={{ fontWeight: 500 }}>
                                                        {item.fecha.split(' ')[0]}
                                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{item.fecha.split(' ')[1]}</div>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontWeight: 600 }}>{item.vehiculo_placa}</div>
                                                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{item.vehiculo_nombre}</div>
                                                    </td>
                                                    <td>
                                                        <span style={{
                                                            fontSize: '0.75rem',
                                                            padding: '0.2rem 0.5rem',
                                                            borderRadius: '4px',
                                                            background: item.tipo_medicion === 'HOROMETRO' ? '#eff6ff' : '#f0fdf4',
                                                            color: item.tipo_medicion === 'HOROMETRO' ? '#1d4ed8' : '#15803d',
                                                            fontWeight: 600
                                                        }}>
                                                            {item.tipo_medicion}
                                                        </span>
                                                    </td>
                                                    <td style={{ fontWeight: 600 }}>
                                                        {item.recorrido > 0 ? `+${item.recorrido.toFixed(2)}` : '-'}
                                                    </td>
                                                    <td>
                                                        {item.combustible_abastecido > 0 ? (
                                                            <span style={{ color: '#059669', fontWeight: 600 }}>
                                                                {item.combustible_abastecido} Gal
                                                            </span>
                                                        ) : (
                                                            <span style={{ color: '#cbd5e1' }}>0</span>
                                                        )}
                                                    </td>
                                                    <td style={{ fontSize: '0.85rem', color: '#64748b', maxWidth: '200px' }} title={item.observaciones}>
                                                        {item.observaciones?.length > 30 ? item.observaciones.substring(0, 30) + '...' : item.observaciones}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {/* Mobile Cards View */}
                                    <div className={styles.mobileCardsContainer}>
                                        {operatorReport.historial.map((item: any, idx: number) => (
                                            <div key={idx} className={styles.mobileCard}>
                                                <div className={styles.cardHeader}>
                                                    <div style={{ fontWeight: 600 }}>{item.fecha.split(' ')[0]}</div>
                                                    <div className={styles.tag}>{item.vehiculo_placa}</div>
                                                </div>
                                                <div className={styles.cardBody}>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Vehículo</span>
                                                        <span className={styles.fieldValue}>{item.vehiculo_nombre?.split(' ')[0]}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Recorrido</span>
                                                        <span className={styles.fieldValue}>+{item.recorrido?.toFixed(2)}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Tipo</span>
                                                        <span className={styles.fieldValue}>{item.tipo_medicion}</span>
                                                    </div>
                                                    <div className={styles.cardField}>
                                                        <span className={styles.fieldLabel}>Carga</span>
                                                        <span className={styles.fieldValue} style={{ color: item.combustible_abastecido > 0 ? '#10b981' : '#64748b' }}>
                                                            {item.combustible_abastecido || 0} Gal
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {operatorReport.historial.length === 0 && (
                                        <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                                            <FileText size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                                            <p>No hay historial de jornadas cerradas para este operador aún.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            selectedOperatorId && !loading && (
                                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                                    No se encontraron datos para este operador o error de carga.
                                </div>
                            )
                        )}
                        {!selectedOperatorId && (
                            <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #e2e8f0' }}>
                                <Users size={40} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                                <p>Selecciona un operador arriba para ver su reporte detallado.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {selectedItem && (
                <div className={styles.modalOverlay}>
                    <div className={styles.modal}>
                        <div className={styles.modalHeader}>
                            <h3>Detalle de Maquinaria</h3>
                            <button onClick={() => setSelectedItem(null)} className={styles.closeButton}>
                                <X size={24} />
                            </button>
                        </div>

                        <div className={styles.detailGrid}>
                            <div className={styles.detailItem}>
                                <label>Vehículo</label>
                                <p>{selectedItem.vehiculo?.nombre}</p>
                                <small style={{ color: '#6b7280' }}>Placa: {selectedItem.vehiculo?.placa}</small>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Operador</label>
                                <p>{selectedItem.operador?.nombre}</p>
                                <small style={{ color: '#6b7280' }}>DNI: {selectedItem.operador?.dni}</small>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Fecha Inicio</label>
                                <p>{new Date(selectedItem.fecha_inicio).toLocaleDateString()} {new Date(selectedItem.fecha_inicio).toLocaleTimeString()}</p>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Fecha Cierre</label>
                                <p>{selectedItem.fecha_fin ? new Date(selectedItem.fecha_fin).toLocaleString() : <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>En curso...</span>}</p>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Lectura Inicial</label>
                                <p>{selectedItem.lectura_inicial}</p>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Lectura Final</label>
                                <p>{selectedItem.lectura_final || "-"}</p>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Abastecimiento</label>
                                <p className={selectedItem.combustible_abastecido > 0 ? styles.textSuccess : ""}>
                                    {selectedItem.combustible_abastecido} Gal
                                </p>
                            </div>
                            <div className={styles.detailItem}>
                                <label>Total Horas/Km</label>
                                <p>{selectedItem.recorrido_o_horas !== undefined ? `${selectedItem.recorrido_o_horas.toFixed(2)} ${selectedItem.vehiculo?.tipo_medicion === 'HOROMETRO' ? 'h' : 'Km'}` : "0"}</p>
                            </div>
                        </div>

                        {selectedItem.observaciones_inicio && (
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={{ fontSize: '0.85rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Observaciones Inicio</label>
                                <p style={{ background: '#f9fafb', padding: '0.75rem', borderRadius: '6px', fontSize: '0.9rem', margin: 0 }}>{selectedItem.observaciones_inicio}</p>
                            </div>
                        )}

                        {selectedItem.observaciones_fin && (
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={{ fontSize: '0.85rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Observaciones Cierre</label>
                                <p style={{ background: '#f9fafb', padding: '0.75rem', borderRadius: '6px', fontSize: '0.9rem', margin: 0 }}>{selectedItem.observaciones_fin}</p>
                            </div>
                        )}

                        {selectedItem.evidencia_url && (
                            <div style={{ marginTop: '1rem' }}>
                                <label style={{ fontSize: '0.85rem', color: '#6b7280', display: 'block', marginBottom: '0.5rem' }}>Evidencia (Foto Tablero)</label>
                                <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                                    <img
                                        src={selectedItem.evidencia_url.startsWith("http") ? selectedItem.evidencia_url : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"}${selectedItem.evidencia_url}`}
                                        alt="Evidencia"
                                        style={{ width: '100%', display: 'block', maxHeight: '300px', objectFit: 'cover' }}
                                    />
                                </div>
                                <div style={{ marginTop: '0.5rem', textAlign: 'right' }}>
                                    <a
                                        href={selectedItem.evidencia_url.startsWith("http") ? selectedItem.evidencia_url : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"}${selectedItem.evidencia_url}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        style={{ fontSize: '0.85rem', color: '#3b82f6', textDecoration: 'none' }}
                                    >
                                        Ver imagen completa ↗
                                    </a>
                                </div>
                            </div>
                        )}

                        {/* Vehicle Technical Specs Snapshot */}
                        <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e5e7eb' }}>
                            <h4 style={{ fontSize: '1rem', marginBottom: '1rem', color: '#374151' }}>Datos Técnicos del Vehículo</h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', fontSize: '0.9rem' }}>
                                <div>
                                    <label style={{ color: '#6b7280', fontSize: '0.8rem' }}>Tipo Combustible</label>
                                    <div>{selectedItem.vehiculo?.tipo_combustible}</div>
                                </div>
                                <div>
                                    <label style={{ color: '#6b7280', fontSize: '0.8rem' }}>Capacidad Tanque</label>
                                    <div>{selectedItem.vehiculo?.capacidad_tanque} Gal</div>
                                </div>
                                <div>
                                    <label style={{ color: '#6b7280', fontSize: '0.8rem' }}>Factor Consumo</label>
                                    <div>{selectedItem.vehiculo?.factor_consumo}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
