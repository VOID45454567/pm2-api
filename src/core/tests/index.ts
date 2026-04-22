import axios, { AxiosError } from 'axios';
import type { TestResult } from '../../types/pm2-tests';
import { pm2Api } from '../../utils/pm2';
import { PM2_TEST_CONFIG } from '../../conf/pm2-tests';
import type { HttpEndpointCheck, Service } from '../../types/process';

class TestService {
    private testTimeout = 5000;
    private retryCount = 2;
    private retryDelay = 1000;

    async runAllTests(): Promise<TestResult[]> {
        const processes = await pm2Api.getProcesses();

        const results = await Promise.allSettled(
            PM2_TEST_CONFIG.services.map(service =>
                this.runTestForService(service, processes)
            )
        );

        return results.map((result, index) => {
            if (result.status === 'fulfilled') {
                return result.value;
            } else {
                const service = PM2_TEST_CONFIG.services[index];
                return this.createErrorResult(service!, result.reason);
            }
        });
    }

    async runTestForProcess(pm2ProcessId: number): Promise<TestResult> {
        const service = PM2_TEST_CONFIG.services.find(s => s.pm2ID === pm2ProcessId);

        if (!service) {
            throw new Error(`Service with PM2 ID ${pm2ProcessId} not found in config`);
        }

        const processes = await pm2Api.getProcesses();
        return this.runTestForService(service, processes);
    }

    private async runTestForService(service: Service, processes: any[]): Promise<TestResult> {
        const process = processes.find(p => p.name === service.pm2_process_name);
        const actualStatus = process?.pm2_env?.status || 'stopped';

        const pm2Passed = actualStatus === service.checks.application_status.expected_status;

        const endpointResults = await this.testEndpointsWithRetry(
            service.checks.http_endpoints_check
        );

        const passed = endpointResults.filter(r => r.passed).length;

        return {
            service: {
                name: service.name,
                id: service.id,
                pm2ID: service.pm2ID
            },
            pm2: {
                status: actualStatus,
                expected: service.checks.application_status.expected_status,
                passed: pm2Passed
            },
            endpoints: endpointResults,
            summary: {
                passed,
                failed: endpointResults.length - passed,
                total: endpointResults.length
            },
            timestamp: new Date().toISOString()
        };
    }

    private async testEndpointsWithRetry(checks: HttpEndpointCheck[]) {
        const results = await Promise.all(
            checks.map(check => this.testEndpointWithRetry(check))
        );
        return results;
    }

    private async testEndpointWithRetry(check: HttpEndpointCheck) {
        let lastError: any;

        for (let attempt = 0; attempt <= this.retryCount; attempt++) {
            try {
                const result = await this.testEndpoint(check);
                return result;
            } catch (error) {
                lastError = error;
                if (attempt < this.retryCount) {
                    await this.sleep(this.retryDelay);
                }
            }
        }

        return {
            name: check.name,
            url: check.url,
            method: check.method,
            expected: check.expected_status_code,
            actual: lastError?.code || lastError?.message || 'TIMEOUT',
            passed: false,
            duration: 0
        };
    }

    private async testEndpoint(check: HttpEndpointCheck) {
        const start = Date.now();

        try {
            const response = await axios({
                method: check.method,
                url: check.url,
                timeout: this.testTimeout,
                validateStatus: () => true
            });

            return {
                name: check.name,
                url: check.url,
                method: check.method,
                expected: check.expected_status_code,
                actual: response.status,
                passed: response.status === check.expected_status_code,
                duration: Date.now() - start
            };
        } catch (error) {
            const err = error as AxiosError;
            throw {
                code: err.code,
                message: err.message,
                status: err.response?.status
            };
        }
    }

    private createErrorResult(service: Service, error: any): TestResult {
        return {
            service: {
                name: service.name,
                id: service.id,
                pm2ID: service.pm2ID
            },
            pm2: {
                status: 'error',
                expected: service.checks.application_status.expected_status,
                passed: false
            },
            endpoints: service.checks.http_endpoints_check.map(check => ({
                name: check.name,
                url: check.url,
                method: check.method,
                expected: check.expected_status_code,
                actual: 'TEST_FAILED',
                passed: false,
                duration: 0
            })),
            summary: {
                passed: 0,
                failed: service.checks.http_endpoints_check.length,
                total: service.checks.http_endpoints_check.length
            },
            timestamp: new Date().toISOString(),
            error: error?.message || 'Unknown error'
        };
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export const testService = new TestService();