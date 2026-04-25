export enum WSEventType {
    PROCESS_STATUS_CHANGE = 'process:status:change',
    ENDPOINT_HEALTH_CHANGE = 'endpoint:health:change',
    SERVICE_HEALTH_REPORT = 'service:health:report',
    SUBSCRIBE = 'subscribe',
    UNSUBSCRIBE = 'unsubscribe',
    APP_INIT = 'app:init',
    PROCESS_UPDATE = 'process:update',
}

export interface WSMessage<T = any> {
    event: WSEventType;
    data: T;
    timestamp: string;
    machineId?: string;
}

export interface ProcessStatusPayload {
    processName: string;
    pm2Id: number;
    oldStatus?: string;
    newStatus: string;
    serviceId: string;
}

export interface EndpointHealthPayload {
    serviceId: string;
    processName: string;
    endpoint: {
        name: string;
        url: string;
        expected: number;
        actual: number | string;
        passed: boolean;
        duration: number;
    };
}

export interface ServiceHealthPayload {
    serviceId: string;
    processName: string;
    pm2Status: string;
    endpoints: EndpointHealthPayload['endpoint'][];
    summary: {
        total: number;
        passed: number;
        failed: number;
    };
    status: 'healthy' | 'unhealthy' | 'critical';
}