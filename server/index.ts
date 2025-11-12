import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "@neondatabase/serverless";
import MemoryStore from "memorystore";
import { storage } from "./storage";

// Extend Express Request type for session
declare module 'express-session' {
  interface SessionData {
    isAdmin?: boolean;
  }
}

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Trust proxy for secure cookies to work behind load balancers/proxies
app.set('trust proxy', 1);

// Session configuration for admin authentication
// Use PostgreSQL-backed sessions for production/Autoscale, fallback to MemoryStore for development
let sessionStore: any;

if (process.env.DATABASE_URL) {
  const PgSession = connectPgSimple(session);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  sessionStore = new PgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: true,
    errorLog: (error: Error) => {
      console.error('Session store error:', error);
    }
  });
  
  log('Using PostgreSQL session store');
} else {
  const MemStore = MemoryStore(session);
  sessionStore = new MemStore({
    checkPeriod: 86400000 // prune expired entries every 24h
  });
  log('Warning: Using in-memory session store (not compatible with Autoscale). Set DATABASE_URL for production.');
}

app.use(session({
  secret: process.env.SESSION_SECRET || 'news-compass-secret-key',
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 1000 * 60 * 60 * 24 // 24 hours
  }
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialize AI prompts on startup
  try {
    await storage.initializePrompts();
    log('AI prompts initialized successfully');
  } catch (error) {
    console.error('Warning: Failed to initialize AI prompts:', error);
  }

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
