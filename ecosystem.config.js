// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'myapp',
    script: 'npm',
    args: 'start',
    cwd: '/dilokpan-backoffice',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}