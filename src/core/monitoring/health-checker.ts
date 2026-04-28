import axios, { AxiosError } from 'axios';
import { pm2Api } from '../../utils/pm2';
import type { Service, HttpEndpointCheck } from '../../types/process';
import { type ServiceHealthPayload, type EndpointHealthPayload, WSEventType } from '../../types/websockets';
import type { WebSocketManager } from '../websockets/manager';

export class HealthChecker {
    private endpointCache = new Map<string, { passed: boolean; timestamp: number }>();
    private wsManager: WebSocketManager;

    constructor(wsManager: WebSocketManager) {
        this.wsManager = wsManager;
    }

    async checkService(service: Service): Promise<ServiceHealthPayload> {
        const process = await pm2Api.findProcess(service.pm2_process_name);
        const pm2Status = process?.pm2_env?.status || 'unknown';

        if (pm2Status === 'stopped' || pm2Status === 'errored') {
            return {
                serviceId: service.pm2_process_name,
                processName: service.pm2_process_name,
                pm2Status,
                endpoints: [],
                summary: { total: 0, passed: 0, failed: 0 },
                status: 'critical'
            };
        }

        const endpoints = await Promise.all(
            service.checks.http_endpoints_check.map(check => this.checkEndpoint(check, service))
        );

        const passed = endpoints.filter(e => e.passed).length;
        const failed = endpoints.length - passed;

        let status: ServiceHealthPayload['status'] = 'healthy';
        if (pm2Status !== 'online' || failed > 0) {
            status = failed === endpoints.length ? 'critical' : 'unhealthy';
        }

        return {
            serviceId: service.pm2_process_name,
            processName: service.pm2_process_name,
            pm2Status,
            endpoints,
            summary: { total: endpoints.length, passed, failed },
            status
        };
    }

    private async checkEndpoint(
        check: HttpEndpointCheck,
        service: Service
    ): Promise<EndpointHealthPayload['endpoint']> {
        const start = Date.now();
        const cacheKey = `${service.pm2_process_name}:${check.url}`;

        try {
            const response = await axios({
                method: check.method,
                url: check.url,
                timeout: 5000,
                validateStatus: () => true
            });

            const passed = response.status === check.expected_status_code;
            const result = {
                name: check.name,
                url: check.url,
                expected: check.expected_status_code,
                actual: response.status,
                passed,
                duration: Date.now() - start
            };

            this.checkEndpointChange(cacheKey, passed, service, result);
            return result;

        } catch (error) {
            const err = error as AxiosError;
            const result = {
                name: check.name,
                url: check.url,
                expected: check.expected_status_code,
                actual: err.code || err.message || 'ERROR',
                passed: false,
                duration: Date.now() - start
            };

            this.checkEndpointChange(cacheKey, false, service, result);
            return result;
        }
    }

    private checkEndpointChange(
        cacheKey: string,
        passed: boolean,
        service: Service,
        endpoint: EndpointHealthPayload['endpoint']
    ): void {
        const cached = this.endpointCache.get(cacheKey);

        if (cached && cached.passed !== passed) {
            const payload: EndpointHealthPayload = {
                serviceId: service.pm2_process_name,
                processName: service.pm2_process_name,
                endpoint
            };

            this.wsManager?.broadcast(WSEventType.ENDPOINT_HEALTH_CHANGE, payload);
        }

        this.endpointCache.set(cacheKey, { passed, timestamp: Date.now() });
    }
}