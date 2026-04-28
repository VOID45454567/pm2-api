import { Router } from 'express';
import { pm2Controller } from '../controllers/pm2.controller';
import type { WebSocketManager } from '../core/websockets/manager';
import { WSEventType } from '../types/websockets';

export const createPm2Router = (wsManager?: WebSocketManager) => {
    const router = Router();
    const controller = pm2Controller();

    router.get('/processes', async (req, res) => {
        try {
            const processes = await controller.getProcesses();
            res.json({
                status: 'ok',
                processes,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    });

    router.get('/process/:pm2Id', async (req, res) => {
        try {
            const { pm2Id } = req.params;
            const { lines } = req.query;

            const details = await controller.getProcessDetails(pm2Id, lines as string);
            res.json({ status: 'ok', ...details });
        } catch (error) {
            res.status(404).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Process not found'
            });
        }
    });

    router.get('/health/:processName', async (req, res) => {
        try {
            const { processName } = req.params;
            const report = await controller.checkHealth(processName);

            if (wsManager) {
                wsManager.broadcast(WSEventType.SERVICE_HEALTH_REPORT, {
                    serviceId: processName,
                    processName,
                    ...report
                });
            }

            res.json(report);
        } catch (error) {
            res.status(404).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Health check failed'
            });
        }
    });

    return router;
};