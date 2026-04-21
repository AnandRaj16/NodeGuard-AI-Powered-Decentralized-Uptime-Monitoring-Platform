"use client";
import { API_BACKEND_URL } from "@/config";
import { useAuth } from "@clerk/nextjs";
import axios from "axios";
import { useEffect, useState } from "react";

interface Website {
    id: string;
    url: string;
    ticks: {
        id: string;
        createdAt: string;
        status: string;
        latency: number;
    }[];
}

export function useWebsites() {
    const { getToken } = useAuth();
    const [websites, setWebsites] = useState<Website[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isInitialLoading, setIsInitialLoading] = useState(true);

    async function refreshWebsites() {    
        try {
            const token = await getToken();
            const response = await axios.get(`${API_BACKEND_URL}/api/v1/websites`, {
                headers: {
                    Authorization: token,
                },
            });

            setWebsites(response.data.websites);
            setError(null);
        } catch (err) {
            console.error("Failed to fetch websites", err);
            setError("Could not reach API service. Check that API is running.");
        } finally {
            setIsInitialLoading(false);
        }
    }

    useEffect(() => {
        void refreshWebsites();

        const interval = setInterval(() => {
            void refreshWebsites();
        }, 1000 * 10);

        return () => clearInterval(interval);
    }, []);

    return { websites, refreshWebsites, error, isInitialLoading };

}