"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./users.module.css";

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        dni: "",
        nombre: "",
        role: "OPERADOR",
        password: ""
    });
    const [error, setError] = useState(null);

    // Pagination & Filter
    const [searchTerm, setSearchTerm] = useState("");
    const [roleFilter, setRoleFilter] = useState("TODOS");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            const data = await apiFetch("/users");
            setUsers(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        try {
            if (formData.role === "ADMIN" && !formData.password) {
                throw new Error("La contraseña es obligatoria para Administradores");
            }

            await apiFetch("/users", {
                method: "POST",
                body: JSON.stringify(formData)
            });

            setShowForm(false);
            setFormData({ dni: "", nombre: "", role: "OPERADOR", password: "" });
            fetchUsers(); // Refresh list
        } catch (err) {
            setError(err.message);
        }
    };

    // Filter & Pagination Logic
    const filteredUsers = users.filter((u: any) => {
        const term = searchTerm.toLowerCase();
        const matchesTerm = u.nombre?.toLowerCase().includes(term) || u.dni?.includes(term);
        const matchesRole = roleFilter === "TODOS" || u.role === roleFilter;
        return matchesTerm && matchesRole;
    });

    const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
    const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h1>Gestión de Usuarios</h1>
                <button
                    className={styles.primaryBtn}
                    onClick={() => setShowForm(!showForm)}
                >
                    {showForm ? "Cancelar" : "+ Nuevo Usuario"}
                </button>
            </div>

            {/* Creation Form */}
            {showForm && (
                <div className={styles.formContainer}>
                    <h3>Registrar Usuario</h3>
                    {error && <div className={styles.error}>{error}</div>}
                    <form onSubmit={handleSubmit} className={styles.form}>
                        <div className={styles.row}>
                            <div className={styles.inputGroup}>
                                <label>DNI</label>
                                <input
                                    type="text" name="dni" required
                                    value={formData.dni} onChange={handleChange}
                                />
                            </div>
                            <div className={styles.inputGroup}>
                                <label>Nombre Completo</label>
                                <input
                                    type="text" name="nombre" required
                                    value={formData.nombre} onChange={handleChange}
                                />
                            </div>
                        </div>
                        <div className={styles.row}>
                            <div className={styles.inputGroup}>
                                <label>Rol</label>
                                <select name="role" value={formData.role} onChange={handleChange}>
                                    <option value="OPERADOR">Operador (Sin Contraseña)</option>
                                    <option value="ADMIN">Administrador</option>
                                </select>
                            </div>
                            {formData.role === "ADMIN" && (
                                <div className={styles.inputGroup}>
                                    <label>Contraseña</label>
                                    <input
                                        type="password" name="password" required
                                        value={formData.password} onChange={handleChange}
                                    />
                                </div>
                            )}
                        </div>
                        <button type="submit" className={styles.submitBtn}>Guardar Usuario</button>
                    </form>
                </div>
            )}

            {/* Filter Bar */}
            <div className={styles.filtersBar} style={{ marginBottom: '1rem', display: 'flex', gap: '1rem', background: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <input
                    type="text"
                    placeholder="🔍 Buscar por nombre o DNI..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    className={styles.searchInput}
                    style={{ flex: 1, padding: '0.75rem', borderRadius: '6px', border: '1px solid #d1d5db' }}
                />
                <select
                    value={roleFilter}
                    onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }}
                    className={styles.roleSelect}
                    style={{ padding: '0.75rem', borderRadius: '6px', border: '1px solid #d1d5db' }}
                >
                    <option value="TODOS">Todos los Roles</option>
                    <option value="ADMIN">Admin</option>
                    <option value="OPERADOR">Operador</option>
                </select>
            </div>

            {/* Users List */}
            <div className={styles.tableContainer}>
                {loading ? (
                    <p>Cargando...</p>
                ) : (
                    <>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>DNI</th>
                                    <th>Nombre</th>
                                    <th>Rol</th>
                                    <th>Estado</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedUsers.map((u: any) => (
                                    <tr key={u.id || u.dni}>
                                        <td>{u.dni}</td>
                                        <td>{u.nombre}</td>
                                        <td>
                                            <span className={u.role === "ADMIN" ? styles.badgeAdmin : styles.badgeUser}>
                                                {u.role}
                                            </span>
                                        </td>
                                        <td>
                                            {/* Placeholder for status if API had it */}
                                            <span className={styles.statusActive}>Activo</span>
                                        </td>
                                    </tr>
                                ))}
                                {paginatedUsers.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className={styles.empty}>No se encontraron usuarios</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>

                        {/* Mobile Cards View */}
                        <div className={styles.mobileCardsContainer}>
                            {paginatedUsers.map((u: any) => (
                                <div key={u.id || u.dni} className={styles.mobileCard}>
                                    <div className={styles.cardHeader}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                            <div className={styles.userName}>{u.nombre}</div>
                                            <div className={styles.userDni}>DNI: {u.dni}</div>
                                        </div>
                                        <span className={u.role === "ADMIN" ? styles.badgeAdmin : styles.badgeUser}>
                                            {u.role}
                                        </span>
                                    </div>
                                    <div className={styles.cardBody}>
                                        <div className={styles.cardField}>
                                            <span className={styles.fieldLabel}>Estado</span>
                                            <span className={styles.statusActive}>Activo</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {paginatedUsers.length === 0 && (
                                <p className={styles.empty}>No se encontraron usuarios</p>
                            )}
                        </div>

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
                    </>
                )}
            </div>
        </div>
    );
}
