"use client";

import { usePathname } from "next/navigation";
import styles from "./Header.module.css";
import { useEffect, useState } from "react";

export default function Header() {
    const pathname = usePathname();
    const [date, setDate] = useState("");

    const getTitle = (path) => {
        switch (path) {
            case "/": return "Dashboard General";
            case "/jornadas": return "Gestión de Jornadas";
            case "/vehicles": return "Flota de Vehículos";
            case "/warehouses": return "Tanques y Almacenes";
            case "/abastecimientos": return "Registro de Abastecimientos";
            case "/users": return "Gestión de Usuarios";
            case "/reportes": return "Reportes y Estadísticas";
            default: return "MCA System";
        }
    };

    useEffect(() => {
        // Set date only on client to avoid hydration mismatch a
        const d = new Date();
        setDate(d.toLocaleDateString("es-ES", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
    }, []);

    return (
        <header className={styles.header}>
            <h2 className={styles.title}>{getTitle(pathname)}</h2>
            <div className={styles.actions}>
                <span className={styles.date}>{date}</span>
            </div>
        </header>
    );
}
