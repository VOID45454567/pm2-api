export interface HealthCheck {
    route: string;
    expected: number;
    method: string;
    result: number | string;
    success: boolean;
}

export interface HealthReport {
    name: string;
    pm2Status: string | undefined;
    checks: HealthCheck[];
}