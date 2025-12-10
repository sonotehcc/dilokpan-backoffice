// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'dilok-backoffice',
    script: 'node_modules/next/dist/bin/next',
    args: 'start',
    instances: 1,  // ห้ามใช้ cluster mode บน RAM 2GB
    exec_mode: 'fork',
    max_memory_restart: '1400M',  // restart ถ้า memory เกิน 1.4GB
    node_args: '--max-old-space-size=1536',  // จำกัด Node.js memory ที่ 1.5GB
    cwd: '/home/dilok/dilokpan-backoffice',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    time: true,
    // Auto restart settings
    autorestart: true,
    watch: false,
    max_restarts: 10,
    min_uptime: '10s',
    // Graceful shutdown
    kill_timeout: 5000,
    wait_ready: true,
    listen_timeout: 10000
  }]
}