"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./page.module.css";
import { motion } from "framer-motion";
import {
    Truck,
    User,
    Zap,
    AlertTriangle,
    Droplet,
    Clock,
    Battery
} from "lucide-react";

export default function DashboardPage() {
    const [stock, setStock] = useState([]);
    const [fleet, setFleet] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        try {
            const [stockData, vehiclesData, activeJData] = await Promise.all([
                apiFetch("/reportes/stock-tanques"),
                apiFetch("/vehicles"),
                apiFetch("/jornadas?estado=ABIERTA&limit=100")
            ]);

            const activeList = activeJData.items ? activeJData.items : activeJData;

            const processedFleet = vehiclesData.map((v: any) => {
                const active = Array.isArray(activeList) ? activeList.find((j: any) => j.vehiculo?.id === v.id) : null;
                return { ...v, activeJornada: active };
            });

            setStock(stockData);
            setFleet(processedFleet);
        } catch (error) {
            console.error("Error fetching dashboard:", error);
        } finally {
            setLoading(false);
        }
    };

    // Animation Variants
    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 }
    };

    return (
        <div className={styles.container}>
            <div className={styles.welcomeSection}>
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                    <h1 style={{ fontSize: '2rem', fontWeight: '800', background: 'linear-gradient(90deg, #000000ff, #fee685)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        Panel de Control
                    </h1>
                    <p style={{ color: '#64748b', fontSize: '1.1rem', marginTop: '0.5rem' }}>
                        Resumen de operaciones en tiempo real
                    </p>
                </motion.div>

                <div className={styles.headerDate} style={{ fontSize: '0.9rem', color: '#94a3b8', textAlign: 'right' }}>
                    {new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>

            {/* ANALYTICS SECTION */}


            <div className={styles.dashboardLayout}>

                {/* LEFT: FLEET GRID */}
                <div className={styles.fleetSection}>
                    <div className={styles.card} style={{ border: 'none', background: 'transparent', boxShadow: 'none', padding: 0 }}>
                        <div className={styles.fleetHeader}>
                            <h3 style={{ fontSize: '1.25rem', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                                <Truck size={24} color="#3b82f6" /> Estado de Flota
                            </h3>
                            <div className={styles.fleetLegend}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                                    <span style={{ width: 8, height: 8, background: '#10b981', borderRadius: '50%' }}></span> Disponible
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                                    <span style={{ width: 8, height: 8, background: '#3b82f6', borderRadius: '50%' }}></span> En Uso
                                </div>
                            </div>
                        </div>

                        {loading ? (
                            <p>Cargando datos...</p>
                        ) : (
                            <motion.div
                                variants={containerVariants}
                                initial="hidden"
                                animate="show"
                                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.25rem' }}
                            >
                                {fleet.map((v: any) => {
                                    const isNoMedicion = v.tipo_medicion === "NINGUNO";
                                    const isActive = !!v.activeJornada;
                                    const fuelPercent = v.capacidad_tanque > 0 ? (v.combustible_actual / v.capacidad_tanque) * 100 : 0;

                                    const isCritical = !isNoMedicion && v.combustible_actual <= 0.5;
                                    const isLow = !isNoMedicion && !isCritical && fuelPercent < 25;

                                    // Dynamic Styles
                                    let cardBg = 'white';
                                    let accentColor = '#3b82f6';
                                    let statusText = 'LIBRE';
                                    let statusBg = '#ecfdf5';
                                    let statusColor = '#047857';

                                    if (isCritical) {
                                        accentColor = '#ef4444';
                                    } else if (isLow) {
                                        accentColor = '#f59e0b';
                                    }

                                    if (isActive) {
                                        cardBg = '#ffffff';
                                        statusText = 'EN USO';
                                        statusBg = '#eff6ff';
                                        statusColor = '#1d4ed8';
                                    }

                                    if (isNoMedicion) {
                                        statusText = 'SIN MEDICIÓN';
                                        statusBg = '#f3f4f6';
                                        statusColor = '#4b5563';
                                        accentColor = '#6b7280';
                                    }

                                    return (
                                        <motion.div
                                            key={v.id}
                                            variants={itemVariants}
                                            whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)" }}
                                            style={{
                                                background: cardBg,
                                                borderRadius: '16px',
                                                padding: '1.25rem',
                                                border: '1px solid #f1f5f9',
                                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                                                position: 'relative',
                                                overflow: 'hidden'
                                            }}
                                        >
                                            {/* Colored Top Bar */}
                                            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: isNoMedicion ? '#9ca3af' : (isActive ? '#3b82f6' : '#10b981') }}></div>

                                            {/* Header */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                                <div>
                                                    <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '700', color: '#0f172a' }}>{v.placa}</h4>
                                                    <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>{v.nombre}</span>
                                                </div>
                                                <span style={{
                                                    display: 'flex', alignItems: 'center', gap: '4px',
                                                    fontSize: '0.75rem', fontWeight: '700',
                                                    background: statusBg,
                                                    color: statusColor,
                                                    padding: '4px 10px', borderRadius: '20px'
                                                }}>
                                                    {!isNoMedicion && (isActive ? <Clock size={12} /> : <Zap size={12} />)}
                                                    {statusText}
                                                </span>
                                            </div>

                                            {/* Body */}
                                            <div style={{ marginBottom: '1.25rem', minHeight: '1.5rem' }}>
                                                {isActive ? (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '0.9rem', background: '#f8fafc', padding: '6px 10px', borderRadius: '8px' }}>
                                                        <User size={14} color="#64748b" />
                                                        <span style={{ fontWeight: 500 }}>{v.activeJornada?.operador?.nombre?.split(' ')[0]}</span>
                                                    </div>
                                                ) : (
                                                    isNoMedicion ? (
                                                        v.last_refuel_info ? (
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '0.9rem', background: '#f8fafc', padding: '6px 10px', borderRadius: '8px' }}>
                                                                    <User size={14} color="#64748b" />
                                                                    <span style={{ fontWeight: 500 }}>{v.last_refuel_info.operador?.split(' ')[0]}</span>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div style={{ fontSize: '0.8rem', color: '#9ca3af', fontStyle: 'italic' }}>Sin registros</div>
                                                        )
                                                    ) : (
                                                        <div style={{ height: '2rem' }}></div> // Spacer
                                                    )
                                                )}
                                            </div>

                                            {/* Footer / Fuel (Only if NOT no-medicion) */}
                                            {!isNoMedicion ? (
                                                <div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.8rem', fontWeight: '600', color: '#64748b' }}>
                                                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                            <Droplet size={12} color={accentColor} fill={accentColor} /> Combustible
                                                        </span>
                                                        <span style={{ color: (isCritical || isLow) ? accentColor : '#64748b' }}>
                                                            {v.combustible_actual?.toFixed(1)} / {v.capacidad_tanque}
                                                        </span>
                                                    </div>
                                                    <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', position: 'relative' }}>
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${Math.min(fuelPercent, 100)}%` }}
                                                            transition={{ duration: 1, ease: 'circOut' }}
                                                            style={{
                                                                height: '100%',
                                                                background: isCritical ? '#ef4444' : isLow ? '#f59e0b' : '#10b981',
                                                                borderRadius: '4px'
                                                            }}
                                                        />
                                                    </div>
                                                    {/* Alerts Overlay on Card if Critical */}
                                                    {(isCritical || isLow) && (
                                                        <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: isCritical ? '#b91c1c' : '#b45309', background: isCritical ? '#fef2f2' : '#fffbeb', padding: '6px', borderRadius: '6px', border: `1px solid ${isCritical ? '#fecaca' : '#fde68a'}` }}>
                                                            <AlertTriangle size={14} />
                                                            <strong>{isCritical ? "Tanque Vacío!" : "Nivel Bajo"}</strong>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                v.last_refuel_info ? (
                                                    <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                <Droplet size={12} color="#f59e0b" fill="#f59e0b" /> Últ. Carga
                                                            </span>
                                                            <span style={{ fontSize: '0.9rem', fontWeight: '700', color: '#0f172a' }}>{v.last_refuel_info.cantidad} Gal</span>
                                                        </div>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '0.75rem', color: '#94a3b8', justifyContent: 'flex-end' }}>
                                                            <Clock size={12} />
                                                            {new Date(v.last_refuel_info.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                                                        <span style={{ fontSize: '0.75rem', background: '#f3f4f6', color: '#4b5563', padding: '4px 8px', borderRadius: '4px' }}>
                                                            {v.tipo_combustible}
                                                        </span>
                                                    </div>
                                                )
                                            )}
                                        </motion.div>
                                    );
                                })}
                            </motion.div>
                        )}
                    </div>
                </div>

                {/* RIGHT: STOCK */}
                <div className={styles.stockSection}>
                    <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}
                        className={styles.card} style={{ height: 'fit-content', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', border: '1px solid #f1f5f9' }}
                    >
                        <h3 style={{ fontSize: '1.25rem', color: '#1e293b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                            <Battery size={24} color="#3b82f6" /> Inventario
                        </h3>

                        {loading ? (
                            <p>...</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                {stock.map((tank: any) => (
                                    <div key={tank.nombre}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontWeight: 600, color: '#334155' }}>
                                            <span>{tank.nombre}</span>
                                            <span style={{ fontSize: '0.9rem', color: '#64748b' }}>{tank.porcentaje_lleno}%</span>
                                        </div>
                                        <div style={{ width: '100%', height: '12px', background: '#f1f5f9', borderRadius: '6px', overflow: 'hidden' }}>
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${Math.min(tank.porcentaje_lleno, 100)}%` }}
                                                transition={{ duration: 1.2, ease: 'easeOut' }}
                                                style={{
                                                    height: '100%',
                                                    background: 'linear-gradient(90deg, #3b82f6, #06b6d4)',
                                                    borderRadius: '6px'
                                                }}
                                            />
                                        </div>
                                        <div style={{ marginTop: '0.25rem', textAlign: 'right', fontSize: '0.75rem', color: '#94a3b8' }}>
                                            {tank.stock_actual.toLocaleString()} / {tank.capacidad.toLocaleString()} Gal
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Summary */}
                        <div style={{ marginTop: '2rem', padding: '1rem', background: '#f8fafc', borderRadius: '12px', textAlign: 'center' }}>
                            <span style={{ display: 'block', fontSize: '2rem', fontWeight: '800', color: '#3b82f6' }}>{fleet.length}</span>
                            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Unidades Totales</span>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
