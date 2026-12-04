import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from '../config/config.js';

export const securityHeaders = helmet({
  contentSecurityPolicy: config.nodeEnv === 'production' ? undefined : false,
  crossOriginEmbedderPolicy: false,
});

export const apiLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again later.' },
  handler: (req, res, next, options) => {
    res.status(429).json(options.message);
  },
});
