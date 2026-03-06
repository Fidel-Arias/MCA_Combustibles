"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import styles from "./dashboard.module.css";

export default function DashboardLayout({ children }) {
    const router = useRouter();
    const [authorized, setAuthorized] = useState(false);

    const pathname = usePathname();

    useEffect(() => {
        // Check for authentication
        const token = localStorage.getItem("token");
        const userStr = localStorage.getItem("user");

        if (!token) {
            router.push("/login");
        } else {
            setAuthorized(true);

            // Redirect Operator to Jornadas
            if (userStr && pathname === "/") {
                try {
                    const user = JSON.parse(userStr);
                    if (user.role === "OPERADOR") {
                        router.replace("/jornadas");
                    }
                } catch (e) {
                    console.error(e);
                }
            }
        }
    }, [router, pathname]);

    if (!authorized) {
        return null; // or a loading spinner
    }

    return (
        <div className={styles.layout}>
            <Sidebar />
            <div className={styles.mainContent}>
                <Header />
                <main className={styles.pageContent}>
                    {children}
                </main>
            </div>
        </div>
    );
}
