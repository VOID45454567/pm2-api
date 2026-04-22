import { Router } from 'express';
import { testController } from '../controllers/test.controller';
import type { WebSocketManager } from '../core/websockets/manager';
import { WSEventType } from '../types/websockets';

export const createTestRouter = (wsManager?: WebSocketManager) => {
    const router = Router();
    const controller = testController();

    router.get('/', async (_, res) => {
        try {
            const tests = await controller.getAllTests();

            if (wsManager) {
                tests.forEach(test => {
                    wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, {
                        serviceId: test.service.id,
                        processName: test.service.name,
                        pm2Status: test.pm2.status,
                        endpoints: test.endpoints,
                        summary: test.summary,
                        status: test.pm2.passed && test.summary.failed === 0 ? 'healthy' :
                            test.summary.failed === test.summary.total ? 'critical' : 'unhealthy'
                    });
                });
            }

            res.json(tests);
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Tests failed'
            });
        }
    });

    router.get('/summary', async (_, res) => {
        try {
            const summary = await controller.getTestSummary();
            res.json(summary);
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Summary failed'
            });
        }
    });

    router.get('/validate', async (_, res) => {
        try {
            const validation = await controller.validateConfiguration();
            res.json(validation);
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Validation failed'
            });
        }
    });

    router.get('/:processId', async (req, res) => {
        try {
            const { processId } = req.params;
            const test = await controller.getTestForProcess(+processId);

            if (wsManager) {
                wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, {
                    serviceId: test.service.id,
                    processName: test.service.name,
                    pm2Status: test.pm2.status,
                    endpoints: test.endpoints,
                    summary: test.summary,
                    status: test.pm2.passed && test.summary.failed === 0 ? 'healthy' : 'unhealthy'
                });
            }

            res.json(test);
        } catch (error) {
            res.status(404).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Service not found'
            });
        }
    });

    return router;
};