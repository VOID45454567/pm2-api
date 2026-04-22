import pm2 from 'pm2';

type PM2Process = pm2.ProcessDescription;

class Pm2Api {
    async getProcesses(): Promise<PM2Process[]> {
        return new Promise((resolve, reject) => {
            pm2.list((err, list) => (err ? reject(err) : resolve(list)));
        });
    }

    async findProcess(name: string): Promise<PM2Process | undefined> {
        const processes = await this.getProcesses();
        return processes.find(p => p.name === name);
    }

    async getProcessById(id: number): Promise<PM2Process | undefined> {
        const processes = await this.getProcesses();
        return processes.find(p => p.pm_id === id);
    }

    async restartProcess(id: number): Promise<void> {
        return new Promise((resolve, reject) => {
            pm2.restart(id, (err) => (err ? reject(err) : resolve()));
        });
    }

    async stopProcess(id: number): Promise<void> {
        return new Promise((resolve, reject) => {
            pm2.stop(id, (err) => (err ? reject(err) : resolve()));
        });
    }

    async startProcess(id: number): Promise<void> {
        return new Promise((resolve, reject) => {
            pm2.start(String(id), (err) => (err ? reject(err) : resolve()));
        });
    }

    connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            pm2.connect((err) => (err ? reject(err) : resolve()));
        });
    }

    disconnect(): void {
        pm2.disconnect();
    }
}

export const pm2Api = new Pm2Api();