import { Router } from 'express';
import { MonitoringController } from '../controllers/monitoring.controller';

export const createMonitoringRouter = (controller: MonitoringController) => {
    const router = Router();

    router.get('/status', async (_, res) => {
        try {
            const status = await controller.getStatus();
            res.json(status);
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Failed to get status'
            });
        }
    });

    router.post('/check/:processName', async (req, res) => {
        const name = req.params.processName;
        if (!name) {
            res.status(400).json({
                status: 'error',
                message: 'process name required'
            });
            return;
        }

        try {
            const result = await controller.forceCheck(name);
            res.json(result);
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: error instanceof Error ? error.message : 'Check failed'
            });
        }
    });

    return router;
};