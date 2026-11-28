/** @type {import('next').NextConfig} */
const path = require('path');
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

module.exports = (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  /** @type {import('next').NextConfig} */
  const nextConfig = {
    distDir: isDev ? '.next-dev' : '.next',
    ...(isDev ? {} : { output: 'standalone' }),
    webpack: (config, { dev }) => {
      config.resolve.alias['@'] = path.resolve(__dirname);
      if (dev) {
        config.cache = { type: 'memory' };
      }
      return config;
    },
  };

  return nextConfig;
};
