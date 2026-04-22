import type { CorsOptions } from "cors";

export const CorsOptiopns: CorsOptions = {
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    origin: [
        'http://localhost:3001',
        'http://localhost:3002',
        'http://127.0.0.1:3001',
    ],
}