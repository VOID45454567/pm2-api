import type { Pm2Tests } from "../../types/pm2-tests";

export const PM2_TEST_CONFIG: Pm2Tests = {
    project_name: 'pm2 status manager',
    port: 3000,
    host: 'localhost',
    services: [
        {
            pm2ID: 0,
            id: 'server-one',
            name: 'server-one',
            pm2_process_name: 'server-one',
            logs: { alert_on_error_patterns: ['ECONNREFUSED', 'FATAL ERROR'] },
            checks: {
                application_status: {
                    name: 'pm2 server status',
                    type: 'pm2_status',
                    expected_status: "online"
                },
                http_endpoints_check: [
                    {
                        name: 'main page load',
                        expected_status_code: 200,
                        method: 'GET',
                        type: 'http_endpoint',
                        url: 'http://localhost:3005/api/main'
                    },
                    {
                        name: 'status check load',
                        expected_status_code: 200,
                        method: 'GET',
                        type: 'http_endpoint',
                        url: 'http://localhost:3005/server-status'
                    }
                ]
            }
        },
        {
            pm2ID: 1,
            id: 'server-two',
            name: 'server-two',
            pm2_process_name: 'server-two',
            logs: { alert_on_error_patterns: ['ECONNREFUSED', 'FATAL ERROR'] },
            checks: {
                application_status: {
                    name: 'pm2 server status',
                    type: 'pm2_status',
                    expected_status: "online"
                },
                http_endpoints_check: [
                    {
                        name: 'main page load',
                        expected_status_code: 200,
                        method: 'GET',
                        type: 'http_endpoint',
                        url: 'http://localhost:3006'
                    },
                    {
                        name: 'error page load',
                        expected_status_code: 200,
                        method: 'GET',
                        type: 'http_endpoint',
                        url: 'http://localhost:3006/error'
                    },
                    {
                        name: 'status check load',
                        expected_status_code: 200,
                        method: 'GET',
                        type: 'http_endpoint',
                        url: 'http://localhost:3006/status'
                    }
                ]
            }
        }
    ]
};