import { PM2_TEST_CONFIG } from '../../conf/pm2-tests';
import { WSEventType, type ProcessStatusPayload } from '../../types/websockets';
import { pm2Api } from '../../utils/pm2';
import { formatProcesses } from '../../utils/pm2/process.formatter';
import type { WebSocketManager } from '../websockets/manager';
import { HealthChecker } from './health-checker';

export class ProcessWatcher {
    private statusCache = new Map<number, string>();
    private checkInterval = 10000;
    private intervalId?: NodeJS.Timeout;
    private healthChecker: HealthChecker;
    private processCache = new Map<string, any>();

    constructor(private wsManager: WebSocketManager) {
        this.healthChecker = new HealthChecker();
    }

    start(): void {
        this.initializeCache();
        this.intervalId = setInterval(() => this.checkProcesses(), this.checkInterval);
        console.log('Process watcher started');
    }

    stop(): void {
        if (this.intervalId) {
            clearInterval(this.intervalId);
        }
    }

    private async initializeCache(): Promise<void> {
        const processes = await pm2Api.getProcesses();
        processes.forEach(p => {
            if (p.pm_id !== undefined) {
                this.statusCache.set(p.pm_id, p.pm2_env?.status || 'unknown');
            }
        });
    }

    private async checkProcesses(): Promise<void> {
        const processes = await pm2Api.getProcesses();
        const formattedProcesses = formatProcesses(processes);

        const hasChanges = this.hasProcessesChanged(processes);
        if (hasChanges) {
            this.wsManager.broadcast(WSEventType.PROCESS_UPDATE, formattedProcesses);
            this.cacheProcesses(processes);
        }

        for (const process of processes) {
            if (process.pm_id === undefined) continue;

            const oldStatus = this.statusCache.get(process.pm_id);
            const newStatus = process.pm2_env?.status || 'unknown';

            if (oldStatus && oldStatus !== newStatus) {
                await this.handleStatusChange(process, oldStatus, newStatus);
            }

            this.statusCache.set(process.pm_id, newStatus);

            await this.checkServiceHealth(process);
        }
    }

    private async handleStatusChange(process: any, oldStatus: string, newStatus: string): Promise<void> {
        const service = PM2_TEST_CONFIG.services.find(
            s => s.pm2_process_name === process.name
        );

        if (!service) return;

        const payload: ProcessStatusPayload = {
            processName: process.name,
            pm2Id: process.pm_id,
            oldStatus,
            newStatus,
            serviceId: service.id
        };

        console.log(`Status change: ${process.name} ${oldStatus} → ${newStatus}`);
        this.wsManager.broadcast(WSEventType.PROCESS_STATUS_CHANGE, payload);

        if (newStatus === 'errored' || newStatus === 'stopped') {
            const health = await this.healthChecker.checkService(service);
            this.wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, health);
        }

        if (newStatus === 'online') {
            const health = await this.healthChecker.checkService(service);
            this.wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, health);
        }
    }

    private async checkServiceHealth(process: any): Promise<void> {
        const service = PM2_TEST_CONFIG.services.find(
            s => s.pm2_process_name === process.name
        );

        if (!service) return;

        if (
            service.checks.application_status.expected_status === 'stopped'
            || service.checks.application_status.expected_status === 'errored'
        ) {
            return;
        }

        const health = await this.healthChecker.checkService(service);
        this.wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, health);
    }

    async forceCheck(processName?: string): Promise<void> {
        if (processName) {
            const process = await pm2Api.findProcess(processName);
            if (process) {
                await this.checkServiceHealth(process);
            }
        } else {
            await this.checkProcesses();
        }
    }

    private hasProcessesChanged(processes: any[]): boolean {
        const currentState = JSON.stringify(
            processes.map(p => ({
                id: p.pm_id,
                status: p.pm2_env?.status,
                cpu: p.monit?.cpu,
                memory: p.monit?.memory
            }))
        );

        const previousState = this.processCache.get('state');
        return currentState !== previousState;
    }

    private cacheProcesses(processes: any[]): void {
        this.processCache.set('state', JSON.stringify(
            processes.map(p => ({
                id: p.pm_id,
                status: p.pm2_env?.status,
                cpu: p.monit?.cpu,
                memory: p.monit?.memory
            }))
        ));
    }
}