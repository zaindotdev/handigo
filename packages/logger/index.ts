import winston from "winston";
import morgan from "morgan";

// 1. Define log levels and colors
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const colors = {
  error: "red",
  warn: "yellow",
  info: "green",
  http: "magenta",
  debug: "white",
};

winston.addColors(colors);

// 2. Determine environment
const isDevelopment = process.env.NODE_ENV !== "production";

// 3. Define log formats
// Production uses raw JSON; Development uses clean, colored text plus any
// extra metadata (e.g. logger.error("msg", { error })) pretty-printed below it
const format = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss:ms" }),
  winston.format.errors({ stack: true }),
  winston.format((info) => {
    for (const [key, value] of Object.entries(info)) {
      if (value instanceof Error) {
        info[key] = {
          name: value.name,
          message: value.message,
          stack: value.stack,
        };
      }
    }
    return info;
  })(),
  isDevelopment
    ? winston.format.combine(
        winston.format.colorize({ all: true }),
        winston.format.printf((info) => {
          const { timestamp, level, message, ...meta } = info;
          const metaStr = Object.keys(meta).length
            ? `\n${JSON.stringify(meta, null, 2)}`
            : "";
          return `[${timestamp}] [${level}]: ${message}${metaStr}`;
        }),
      )
    : winston.format.json()
);

// 4. Create Winston Instance
export const appLogger = winston.createLogger({
  level: isDevelopment ? "debug" : "info",
  levels,
  format,
  transports: [
    new winston.transports.Console()
  ],
  // Prevent application crash on uncaught runtime errors
  exitOnError: false, 
});

// 5. Create Production Morgan HTTP Middleware
export const httpLogger = morgan(
  isDevelopment ? "dev" : "combined", 
  {
    stream: {
      // Directs Morgan text into Winston's HTTP level log channel
      write: (message) => appLogger.http(message.trim()),
    },
    // Only logs after the request finishes to capture status codes and response time
    immediate: false, 
  }
);