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