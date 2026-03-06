"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./vehicles.module.css";
import Swal from 'sweetalert2';
import { Edit, Upload, Download } from "lucide-react";

export default function VehiclesPage() {
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [uploading, setUploading] = useState(false);

    // Initial Form State
    const initialForm = {
        placa: "",
        nombre: "",
        tipo_transito: "LINEA_BLANCA",
        tipo_combustible: "GASOLINA",
        tipo_medicion: "ODOMETRO",
        capacidad_tanque: "",
        factor_consumo: "",
        lectura_inicial: "",
        lectura_final: "", // Maps to upload 'lectura_actual'
        combustible_inicial: "" // Maps to upload 'combustible_actual'
    };

    const [formData, setFormData] = useState(initialForm);

    // Pagination & Search
    const [searchTerm, setSearchTerm] = useState("");

    useEffect(() => {
        fetchVehicles();
    }, []);

    const fetchVehicles = async () => {
        try {
            const data = await apiFetch("/vehicles");
            setVehicles(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleEdit = (vehicle: any) => {
        setFormData({
            placa: vehicle.placa,
            nombre: vehicle.nombre,
            tipo_transito: vehicle.tipo_transito,
            tipo_combustible: vehicle.tipo_combustible,
            tipo_medicion: vehicle.tipo_medicion,
            capacidad_tanque: vehicle.capacidad_tanque,
            factor_consumo: vehicle.factor_consumo,
            // For editing, we populate with current state. 
            // NOTE: Changing these effectively "resets" or "corrects" the current state.
            lectura_inicial: vehicle.lectura_actual,
            lectura_final: vehicle.lectura_actual,
            combustible_inicial: vehicle.combustible_actual
        });
        setEditingId(vehicle.id);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        try {
            // Conversion of types
            const isNoMedicion = formData.tipo_medicion === "NINGUNO";

            const payload = {
                ...formData,
                capacidad_tanque: isNoMedicion ? 0 : parseFloat(formData.capacidad_tanque),
                factor_consumo: isNoMedicion ? 0 : parseFloat(formData.factor_consumo),
                lectura_inicial: isNoMedicion ? 0 : parseFloat(formData.lectura_inicial),
                lectura_final: isNoMedicion ? 0 : parseFloat(formData.lectura_final || formData.lectura_inicial),
                combustible_inicial: parseFloat(String(formData.combustible_inicial || 0))
            };

            if (editingId) {
                await apiFetch(`/vehicles/${editingId}`, {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });
                Swal.fire({
                    icon: 'success',
                    title: 'Actualizado',
                    text: 'Vehículo actualizado correctamente',
                    timer: 1500,
                    showConfirmButton: false
                });
            } else {
                await apiFetch("/vehicles", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                Swal.fire({
                    icon: 'success',
                    title: 'Creado',
                    text: 'Vehículo registrado correctamente',
                    timer: 1500,
                    showConfirmButton: false
                });
            }

            setShowForm(false);
            setFormData(initialForm);
            setEditingId(null);
            fetchVehicles();
        } catch (err) {
            setError(err.message);
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Eliminar vehículo?',
            text: "Esta acción no se puede deshacer.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#3b82f6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            backdrop: `rgba(0,0,0,0.4)`,
            width: '400px',
            padding: '1.5rem',
            customClass: {
                popup: 'rounded-2xl shadow-xl border border-gray-100',
                title: 'text-xl font-bold text-gray-800',
                confirmButton: 'rounded-lg px-4 py-2 font-medium',
                cancelButton: 'rounded-lg px-4 py-2 font-medium'
            }
        });

        if (!result.isConfirmed) return;
        try {
            await apiFetch(`/vehicles/${id}`, { method: "DELETE" });
            fetchVehicles();
        } catch (err) {
            console.error(err);
            Swal.fire('Error', 'No se pudo eliminar el vehículo', 'error');
        }
    };

    const handleDownloadTemplate = () => {
        const headers = [
            "placa", "nombre", "tipo_transito", "tipo_combustible",
            "tipo_medicion", "capacidad_tanque", "factor_consumo", "lectura_actual", "combustible_actual"
        ];
        const csvContent = "data:text/csv;charset=utf-8," + headers.join(",");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "plantilla_vehiculos.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const formData = new FormData();
        formData.append("file", file);

        setUploading(true);
        try {
            const result = await apiFetch("/vehicles/batch-upload", {
                method: "POST",
                body: formData
            });

            let message = `Se crearon ${result.created} vehículos.`;
            if (result.errors && result.errors.length > 0) {
                message += "\n\nErrores:\n" + result.errors.join("\n");
            }

            Swal.fire({
                icon: result.errors.length > 0 ? 'warning' : 'success',
                title: 'Carga Completada',
                text: message,
                customClass: {
                    htmlContainer: 'text-left' // Align text left for error list
                }
            });

            fetchVehicles();
        } catch (err: any) {
            Swal.fire('Error', err.message || 'Error al subir archivo', 'error');
        } finally {
            setUploading(false);
            // Reset input
            e.target.value = "";
        }
    };

    // Filter Logic
    const filteredVehicles = vehicles.filter((v: any) => {
        const term = searchTerm.toLowerCase();
        return (
            v.placa?.toLowerCase().includes(term) ||
            v.nombre?.toLowerCase().includes(term) ||
            v.tipo_transito?.toLowerCase().includes(term)
        );
    });

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Flota de Vehículos</h1>
                <div className={styles.headerButtons}>
                    <button
                        className={styles.primaryBtn}
                        onClick={handleDownloadTemplate}
                        style={{ backgroundColor: '#10b981' }}
                        title="Descargar Plantilla CSV"
                    >
                        <Download size={18} /> <span>Plantilla</span>
                    </button>

                    <label
                        className={styles.primaryBtn}
                        style={{
                            backgroundColor: '#3b82f6',
                            cursor: uploading ? 'wait' : 'pointer',
                            opacity: uploading ? 0.7 : 1
                        }}
                    >
                        <Upload size={18} />
                        <span>{uploading ? "..." : "Cargar CSV"}</span>
                        <input
                            type="file"
                            accept=".csv"
                            onChange={handleFileUpload}
                            style={{ display: 'none' }}
                            disabled={uploading}
                        />
                    </label>

                    <button
                        className={styles.primaryBtn}
                        onClick={() => {
                            if (showForm) {
                                setShowForm(false);
                                setEditingId(null);
                                setFormData(initialForm);
                            } else {
                                setShowForm(true);
                                setEditingId(null);
                                setFormData(initialForm);
                            }
                        }}
                    >
                        {showForm ? "Cancelar" : "+ Nuevo Vehículo"}
                    </button>
                </div>
            </div>

            {/* Formulario */}
            {showForm && (
                <div className={styles.formContainer}>
                    <h3>{editingId ? "Editar Vehículo" : "Registrar Vehículo"}</h3>
                    {error && <div className={styles.error}>{error}</div>}
                    <form onSubmit={handleSubmit} className={styles.form}>
                        <div className={styles.gridForm}>

                            <div className={styles.inputGroup}>
                                <label>Placa *</label>
                                <input type="text" name="placa" required value={formData.placa} onChange={handleChange} placeholder="ABC-123" />
                            </div>

                            <div className={styles.inputGroup}>
                                <label>Nombre / Alias *</label>
                                <input type="text" name="nombre" required value={formData.nombre} onChange={handleChange} placeholder="Camioneta 01" />
                            </div>

                            <div className={styles.inputGroup}>
                                <label>Medición</label>
                                <select name="tipo_medicion" value={formData.tipo_medicion} onChange={handleChange} disabled={!!editingId}>
                                    <option value="ODOMETRO">Odómetro (Km)</option>
                                    <option value="HOROMETRO">Horómetro (Hrs)</option>
                                    <option value="NINGUNO">Sin Medición (Maquinaria/Estacionario)</option>
                                </select>
                            </div>

                            <div className={styles.inputGroup}>
                                <label>Tipo Combustible</label>
                                <select name="tipo_combustible" value={formData.tipo_combustible} onChange={handleChange} disabled={!!editingId}>
                                    <option value="GASOLINA">Gasolina</option>
                                    <option value="PETROLEO">Petróleo</option>
                                </select>
                            </div>

                            {formData.tipo_medicion !== "NINGUNO" && (
                                <>
                                    <div className={styles.inputGroup}>
                                        <label>Tipo Tránsito</label>
                                        <select name="tipo_transito" value={formData.tipo_transito} onChange={handleChange} disabled={!!editingId}>
                                            <option value="LINEA_BLANCA">Línea Blanca</option>
                                            <option value="LINEA_AMARILLA">Línea Amarilla</option>
                                        </select>
                                    </div>

                                    <div className={styles.inputGroup}>
                                        <label>Capacidad Tanque (Gal)</label>
                                        <input type="number" step="0.01" name="capacidad_tanque" required value={formData.capacidad_tanque} onChange={handleChange} />
                                    </div>

                                    <div className={styles.inputGroup}>
                                        <label>Factor Consumo</label>
                                        <input type="number" step="0.01" name="factor_consumo" required value={formData.factor_consumo} onChange={handleChange} />
                                        <span className={styles.hint}>Galones por Unidad (Km/Hr)</span>
                                    </div>

                                    <div className={styles.divider}></div>

                                    <div className={styles.inputGroup}>
                                        <label>Lectura Actual (Inicio de seguimiento)</label>
                                        <input type="number" step="0.1" name="lectura_inicial" required value={formData.lectura_inicial} onChange={handleChange} placeholder="Ej. 12500" />
                                    </div>

                                    <div className={styles.inputGroup}>
                                        <label>Combustible Actual (Gal)</label>
                                        <input type="number" step="0.1" name="combustible_inicial" required value={formData.combustible_inicial} onChange={handleChange} />
                                    </div>
                                </>
                            )}
                        </div>

                        <button type="submit" className={styles.submitBtn}>{editingId ? "Actualizar Vehículo" : "Guardar Vehículo"}</button>
                    </form>
                </div>
            )}

            {/* Filter Bar */}
            <div className={styles.filterBar}>
                <input
                    type="text"
                    placeholder="🔍 Buscar por placa, nombre o tipo..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); }}
                    className={styles.filterInput}
                />
            </div>

            {/* Listado */}
            <div className={styles.gridList}>
                {loading ? <p>Cargando flota...</p> : filteredVehicles.map((v: any) => (
                    <div key={v.id} className={styles.card}>
                        <div className={styles.cardHeader}>
                            <div
                                className={styles.placaBadge}
                                style={{
                                    backgroundColor: v.tipo_medicion === "NINGUNO" ? "#9ca3af" : undefined,
                                    color: v.tipo_medicion === "NINGUNO" ? "#ffffff" : undefined
                                }}
                            >
                                {v.placa}
                            </div>
                            <div className={styles.actions} style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                    onClick={() => handleEdit(v)}
                                    className={styles.editBtn}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#3b82f6', padding: '4px' }}
                                    title="Editar Vehículo"
                                >
                                    <Edit size={18} />
                                </button>
                                <button onClick={() => handleDelete(v.id)} className={styles.deleteBtn}>&times;</button>
                            </div>
                        </div>

                        <h4>
                            {v.nombre}
                            {v.tipo_medicion === "NINGUNO" && (
                                <span style={{
                                    fontSize: '0.7rem',
                                    backgroundColor: '#e5e7eb',
                                    color: '#374151',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    marginLeft: '8px',
                                    verticalAlign: 'middle',
                                    fontWeight: 'normal'
                                }}>
                                    SIN MEDICIÓN
                                </span>
                            )}
                        </h4>

                        <div className={styles.stats}>
                            <div className={styles.stat}>
                                <span className={styles.label}>Tipo</span>
                                <span className={styles.value}>{v.tipo_transito === "LINEA_BLANCA" ? "L. Blanca" : "L. Amarilla"}</span>
                            </div>
                            <div className={styles.stat}>
                                <span className={styles.label}>Combustible</span>
                                <span className={styles.value}>{v.tipo_combustible}</span>
                            </div>
                            <div className={styles.stat}>
                                <span className={styles.label}>Lectura</span>
                                <span className={styles.value}>
                                    {v.tipo_medicion === "NINGUNO"
                                        ? "N/A"
                                        : `${v.lectura_actual} ${v.tipo_medicion === "ODOMETRO" ? "Km" : "Hrs"}`
                                    }
                                </span>
                            </div>
                            <div className={styles.stat}>
                                <span className={styles.label}>Tanque</span>
                                <span className={styles.value}>{v.tipo_medicion === "NINGUNO" ? "-" : `${v.capacidad_tanque} Gal`}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {!loading && filteredVehicles.length === 0 && (
                <p className={styles.empty}>No se encontraron vehículos.</p>
            )}


        </div>
    );
}
