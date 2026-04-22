export interface HttpEndpointCheck {
    name: string;
    expected_status_code: number;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    type: 'http_endpoint';
    url: string;
}

export interface Service {
    pm2ID: number;
    id: string;
    name: string;
    pm2_process_name: string;
    logs: {
        alert_on_error_patterns: string[];
    };
    checks: {
        application_status: {
            name: string;
            type: string;
            expected_status: string;
        };
        http_endpoints_check: HttpEndpointCheck[];
    };
}

export interface Pm2Tests {
    project_name: string;
    global_settings: {
        notification: {
            email: {
                enabled: boolean;
                recipients: string[];
                smtp_port: number;
                smtp_server: string;
                smtp_password: string;
                smtp_from: string;
                smtp_user: string;
                service_name: string;
            };
            push: {
                enabled: boolean;
            };
        };
    };
    services: Service[];
}