"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import styles from "./login.module.css";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
    const router = useRouter();
    const [formData, setFormData] = useState({ dni: "", password: "" });
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            // Basic validation
            if (!formData.dni) {
                throw new Error("Por favor ingrese su DNI");
            }

            // Payload construction (password optional for OPERADOR, but handled by BE)
            const payload: { dni: string; password?: string } = { dni: formData.dni };
            if (formData.password) payload.password = formData.password;

            const data = await apiFetch("/auth/login", {
                method: "POST",
                body: JSON.stringify(payload),
            });

            // Store auth data
            localStorage.setItem("token", data.access_token);
            localStorage.setItem("user", JSON.stringify(data.user));

            // Redirect to dashboard
            router.push("/");
        } catch (err) {
            setError(err.message || "Error al iniciar sesión");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            <div className={styles.card}>
                <div className={styles.logoWrapper}>
                    <Image
                        src="/LOGOMCA.png"
                        alt="MCA Logo"
                        width={300}
                        height={100}
                        className={styles.logo}
                        priority
                    />
                </div>
                <h1 className={styles.title}>Iniciar Sesión</h1>
                <p className={styles.subtitle}>Ingrese sus credenciales para continuar</p>

                {error && <div className={styles.error}>{error}</div>}

                <form onSubmit={handleSubmit} className={styles.form}>
                    <div className={styles.inputGroup}>
                        <label htmlFor="dni" className={styles.label}>
                            DNI
                        </label>
                        <input
                            type="text"
                            id="dni"
                            name="dni"
                            value={formData.dni}
                            onChange={handleChange}
                            className={styles.input}
                            placeholder="Ingrese su DNI"
                            required
                        />
                    </div>

                    <div className={styles.inputGroup}>
                        <label htmlFor="password" className={styles.label}>
                            Contraseña
                        </label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            className={styles.input}
                            placeholder="Opcional (Solo administradores)"
                        />
                    </div>

                    <button type="submit" className={styles.button} disabled={loading}>
                        {loading ? "Cargando..." : "Ingresar"}
                    </button>
                </form>
            </div>
        </div>
    );
}
