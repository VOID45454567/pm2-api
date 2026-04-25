import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import os from 'os';
import { WSEventType, type WSMessage } from '../../types/websockets';
import { pm2Api } from '../../utils/pm2';
import { formatProcesses } from '../../utils/pm2/process.formatter';

export class WebSocketManager {
    private wss: WebSocketServer;
    private clients = new Set<WebSocket>();
    private subscriptions = new Map<WebSocket, Set<WSEventType>>();
    private machineId: string;

    constructor(server: Server) {
        this.wss = new WebSocketServer({ server });
        this.machineId = os.hostname();
        this.setupServer();
    }

    private async setupServer(): Promise<void> {
        this.wss.on('connection', (ws) => {
            console.log(`New WebSocket client connected. Total: ${this.clients.size + 1}`);
            this.clients.add(ws);
            this.subscriptions.set(ws, new Set([WSEventType.SERVICE_HEALTH_REPORT]));

            ws.on('message', async (data) => await this.handleMessage(ws, data));
            ws.on('close', () => this.handleDisconnect(ws));
            ws.on('error', () => this.handleDisconnect(ws));
        });
    }

    private async handleMessage(ws: WebSocket, rawData: any): Promise<void> {
        try {
            const { event, data } = JSON.parse(rawData.toString());

            if (event === WSEventType.APP_INIT) {
                await this.sendInitData(ws);
            } else if (event === WSEventType.SUBSCRIBE) {
                const subs = this.subscriptions.get(ws);
                data.events?.forEach((e: WSEventType) => subs?.add(e));
            } else if (event === WSEventType.UNSUBSCRIBE) {
                const subs = this.subscriptions.get(ws);
                data.events?.forEach((e: WSEventType) => subs?.delete(e));
            }
        } catch {
        }
    }

    private async sendInitData(ws: WebSocket): Promise<void> {
        try {
            const processes = await pm2Api.getProcesses()
            const initData = {
                processes: formatProcesses(processes),
                machineId: this.machineId,
                timestamp: new Date().toISOString(),
            }

            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                    event: WSEventType.APP_INIT,
                    data: initData,
                    timestamp: new Date().toISOString(),
                    machineId: this.machineId
                }));
            }
        } catch (error) {
            console.error('Failed to send init data:', error);
        }
    }

    private handleDisconnect(ws: WebSocket): void {
        this.clients.delete(ws);
        this.subscriptions.delete(ws);
        console.log(`Client disconnected. Remaining: ${this.clients.size}`);
    }

    broadcast<T>(event: WSEventType, data: T): void {
        const message: WSMessage<T> = {
            event,
            data,
            timestamp: new Date().toISOString(),
            machineId: this.machineId
        };

        const payload = JSON.stringify(message);

        this.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(payload);
            }
        });
    }

    getConnectedCount(): number {
        return this.clients.size;
    }
}