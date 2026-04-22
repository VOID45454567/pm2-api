import { PM2_TEST_CONFIG } from "../conf/pm2-tests";
import { testService } from "../core/tests";
import type { TestResult } from "../types/pm2-tests";
import { pm2Api } from "../utils/pm2";
import { formatProcesses } from "../utils/pm2/process.formatter";

export const testController = () => ({
    async getAllTests(): Promise<TestResult[]> {
        return testService.runAllTests();
    },

    async getTestForProcess(pm2ProcessId: number): Promise<TestResult> {
        const service = PM2_TEST_CONFIG.services.find(s => s.pm2ID === pm2ProcessId);

        if (!service) {
            throw new Error(`Service with PM2 ID ${pm2ProcessId} not found in configuration`);
        }

        return testService.runTestForProcess(pm2ProcessId);
    },

    async getTestSummary() {
        const [processes, tests] = await Promise.all([
            pm2Api.getProcesses(),
            testService.runAllTests()
        ]);

        const totalTests = tests.reduce((acc, t) => acc + t.summary.total, 0);
        const totalPassed = tests.reduce((acc, t) => acc + t.summary.passed, 0);

        const servicesWithProblems = tests.filter(t =>
            !t.pm2.passed || t.summary.failed > 0
        );

        return {
            timestamp: new Date().toISOString(),
            services: {
                total: tests.length,
                healthy: tests.length - servicesWithProblems.length,
                problematic: servicesWithProblems.length
            },
            tests: {
                total: totalTests,
                passed: totalPassed,
                failed: totalTests - totalPassed,
                successRate: totalTests > 0
                    ? `${((totalPassed / totalTests) * 100).toFixed(1)}%`
                    : '0%'
            },
            processes: formatProcesses(processes),
            problems: servicesWithProblems.map(t => ({
                service: t.service.name,
                pm2: t.pm2.passed ? 'ok' : `expected ${t.pm2.expected} but got ${t.pm2.status}`,
                failedEndpoints: t.endpoints.filter(e => !e.passed).map(e => e.name)
            }))
        };
    },

    async validateConfiguration() {
        const processes = await pm2Api.getProcesses();
        const processNames = new Set(processes.map(p => p.name));

        const validation = PM2_TEST_CONFIG.services.map(service => {
            const processExists = processNames.has(service.pm2_process_name);
            const process = processes.find(p => p.name === service.pm2_process_name);

            return {
                service: service.name,
                configuredName: service.pm2_process_name,
                processExists,
                isRunning: process?.pm2_env?.status === 'online',
                currentStatus: process?.pm2_env?.status || 'not_found'
            };
        });

        return {
            timestamp: new Date().toISOString(),
            valid: validation.every(v => v.processExists && v.isRunning),
            validation
        };
    }
});