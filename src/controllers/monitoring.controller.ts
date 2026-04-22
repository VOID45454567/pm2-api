import { PM2_TEST_CONFIG } from '../conf/pm2-tests';
import { ProcessWatcher } from '../core/monitoring/watcher';
import { pm2Api } from '../utils/pm2';

export class MonitoringController {
    constructor(private watcher: ProcessWatcher) { }

    async getStatus() {
        const processes = await pm2Api.getProcesses();
        const monitoredProcesses = processes.filter(p =>
            PM2_TEST_CONFIG.services.some(s => s.pm2_process_name === p.name)
        );

        const statuses = await Promise.all(
            monitoredProcesses.map(async p => {
                const service = PM2_TEST_CONFIG.services.find(s => s.pm2_process_name === p.name);
                const health = service ? await (this.watcher as any).healthChecker.checkService(service) : null;

                return {
                    pm2Id: p.pm_id,
                    name: p.name,
                    status: p.pm2_env?.status,
                    health: health?.status || 'unknown',
                    endpoints: health?.summary
                };
            })
        );

        const wsManager = (globalThis as any).wsManager;

        return {
            timestamp: new Date().toISOString(),
            watcherActive: !!(this.watcher as any).intervalId,
            connectedClients: wsManager?.getConnectedCount() || 0,
            processes: statuses
        };
    }

    async forceCheck(processName?: string) {
        await this.watcher.forceCheck(processName);
        return { success: true, message: 'Check triggered' };
    }
}