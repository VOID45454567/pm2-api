# PM2 Monitor — Backend

Мониторинг PM2 процессов с проверкой HTTP-эндпоинтов и WebSocket-уведомлениями.

## Установка зависимостей

```bash
bun install
```


Конфигурация сервисов

В файле ``` src/conf/pm2-tests.ts ``` опишите сервисы которые нужно мониторить:

```ts
services: [
    {
        pm2ID: 0,                              // ID процесса из pm2 list
        id: 'server-one',                      // Уникальный ID
        name: 'server-one',                    // Отображаемое имя
        pm2_process_name: 'server-one',        // Имя процесса в PM2
        application_status: {
            expected_status: "online"          // Ожидаемый статус
        },
        logs: {
            alert_on_error_patterns: ['ECONNREFUSED', 'FATAL ERROR']
        },
        checks: {
            http_endpoints_check: [            // Эндпоинты для проверки
                {
                    name: 'Main Page',
                    url: 'http://localhost:3001',
                    method: 'GET',
                    expected_status_code: 200
                }
            ]
        }
    }
]
```
# Запуск процессов в PM2

Перед запуском убедитесь что процессы добавлены в PM2:

```
pm2 start server-one.js --name server-one
pm2 start server-two.js --name server-two
```
# Запуск

```
bun dev
// Сервер запустится на порту указанном в PORT (по умолчанию 3000).
```

# CORS

Настройте ```src/conf/cors/index.ts``` — добавьте origin вашего приложения.

