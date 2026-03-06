const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export async function apiFetch(endpoint: string, options: any = {}) {
    const { headers, ...customOptions } = options;

    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

    const isFormData = customOptions.body instanceof FormData;

    const config = {
        ...customOptions,
        headers: {
            ...(!isFormData && { "Content-Type": "application/json" }),
            ...(token && { Authorization: `Bearer ${token}` }),
            ...headers,
        },
    };

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

        // Handle 401 Unauthorized globally if needed (e.g., redirect to login)
        if (response.status === 401) {
            if (typeof window !== 'undefined') {
                // simple redirect, can be improved with useRouter later
                window.location.href = '/login';
            }
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `Error ${response.status}: ${response.statusText}`);
        }

        // Return null for 204 No Content
        if (response.status === 204) return null;

        return await response.json();
    } catch (error) {
        console.error(`API Error (${endpoint}):`, error);
        throw error;
    }
}
