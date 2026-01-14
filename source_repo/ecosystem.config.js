module.exports = {
  apps: [{
    name: 'launcx-proxy',
    script: 'server.js',
    instances: 1,
    autorestart: true,
    watch: false,
    env: {
      NODE_ENV: 'production',
      LAUNCX_ENV: 'staging',
      LAUNCX_API_KEY: '7debf665-d579-483b-87c0-764b1c11eab6',
      PORT: 3000,
      CORS_ORIGINS: ''
    },
    error_file: './logs/proxy-error.log',
    out_file: './logs/proxy-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
