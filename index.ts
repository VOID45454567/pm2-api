import express from 'express';
import { createServer } from 'http';
import { WebSocketManager } from './src/core/websockets/manager';
import { pm2Api } from './src/utils/pm2';
import { ProcessWatcher } from './src/core/monitoring/watcher';
import { MonitoringController } from './src/controllers/monitoring.controller';
import { CorsConfig } from './src/conf/cors';
import cors from 'cors'
import { createPm2Router } from './src/routes/pm2.router';
import { createTestRouter } from './src/routes/test.router';
import { createMonitoringRouter } from './src/routes/monitoring.router';
import { PM2_TEST_CONFIG } from './src/conf/pm2-tests';

const app = express();
const server = createServer(app);

const wsManager = new WebSocketManager(server);
(globalThis as any).wsManager = wsManager;

pm2Api.connect().catch(console.error);

const watcher = new ProcessWatcher(wsManager);
watcher.start();

const monitoringController = new MonitoringController(watcher);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(cors(CorsConfig));

app.use('/api/pm2', createPm2Router(wsManager));
app.use('/api/tests', createTestRouter(wsManager));
app.use('/api/monitoring', createMonitoringRouter(monitoringController));

app.get('/api/ws/status', (_, res) => {
    res.json({
        connectedClients: wsManager.getConnectedCount(),
        events: ['process:status:change', 'endpoint:health:change', 'service:health:report'],
        machineId: (globalThis as any).wsManager?.machineId || 'unknown'
    });
});

app.get('/health', async (_, res) => {
    try {
        const processes = await pm2Api.getProcesses();
        res.json({
            status: 'ok',
            service: 'pm2-monitor',
            wsClients: wsManager.getConnectedCount(),
            monitoredProcesses: processes.length,
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            status: 'degraded',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

app.get('/', (_, res) => {
    res.json({
        name: 'PM2 Monitor API',
        version: '2.0.0',
        endpoints: {
            '/api/pm2/processes': 'GET - List all PM2 processes',
            '/api/pm2/process/:pm2Id': 'GET - Get process details',
            '/api/pm2/health/:processName': 'GET - Health check for process',
            '/api/tests': 'GET - Run all tests',
            '/api/tests/summary': 'GET - Get test summary',
            '/api/tests/validate': 'GET - Validate configuration',
            '/api/tests/:processId': 'GET - Test specific process',
            '/api/monitoring/status': 'GET - Monitoring status',
            '/api/monitoring/check/:processName': 'POST - Force health check',
            '/api/ws/status': 'GET - WebSocket status',
            '/health': 'GET - API health check'
        },
        websocket: {
            url: `ws://${PM2_TEST_CONFIG.host}:${PM2_TEST_CONFIG.port || 3000}`,
            events: [
                'process:status:change',
                'endpoint:health:change',
                'service:health:report'
            ]
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`listen on ${PORT}`);
});

const shutdown = async () => {
    console.log('Shutting down...');
    watcher.stop();
    pm2Api.disconnect();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);