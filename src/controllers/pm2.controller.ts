import { pm2Api } from '../utils/pm2/index';
import { formatProcesses, formatProcess } from '../utils/pm2/process.formatter';
import { logReader } from '../utils/pm2/log.reader';
import { healthService } from '../core/health';

export const pm2Controller = () => ({
    async getProcesses() {
        const processes = await pm2Api.getProcesses();
        return formatProcesses(processes);
    },

    async getProcessDetails(pm2Id: string, lines = '30') {
        const processes = await pm2Api.getProcesses();
        const process = processes.find(p => p.pm_id === +pm2Id);

        if (!process) {
            throw new Error(`Process with ID ${pm2Id} not found`);
        }

        const logs = await logReader.getAll(pm2Id, +lines);

        return {
            process: formatProcess(process),
            logs,
            timestamp: new Date().toISOString()
        };
    },

    async checkHealth(processName: string) {
        const report = await healthService.checkProcess(processName);
        return {
            ...report,
            timestamp: new Date().toISOString()
        };
    },

    async getProcessByName(name: string) {
        const process = await pm2Api.findProcess(name);
        if (!process) {
            throw new Error(`Process ${name} not found`);
        }
        return formatProcess(process);
    }
});