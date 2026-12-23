import { Redis } from '@upstash/redis';

let client;
let clientConfig;

export function getRedisClient(config) {
  if (!client || clientConfig.url !== config.url || clientConfig.token !== config.token) {
    client = new Redis({ url: config.url, token: config.token, enableAutoPipelining: false });
    clientConfig = { url: config.url, token: config.token };
  }
  return client;
}
