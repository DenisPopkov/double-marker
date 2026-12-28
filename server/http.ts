export const throttle = (max: number, timeWindow = 60000) => ({ config: { rateLimit: { max, timeWindow } } });
