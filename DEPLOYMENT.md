# NewsCompass RSS Aggregator - Deployment Guide

This guide covers how to deploy NewsCompass on various platforms. The application is a Node.js/Express backend with a React frontend, using PostgreSQL for data storage.

## Prerequisites

Before deploying, you'll need:

1. **A PostgreSQL database** (any provider works)
   - Neon (serverless, recommended)
   - Supabase
   - AWS RDS
   - Self-hosted PostgreSQL

2. **An Anthropic API key** for AI features
   - Get one at https://console.anthropic.com/

3. **An admin password** for the admin panel

## Environment Variables

Create a `.env` file based on `.env.example`:

```bash
# Required
DATABASE_URL=postgresql://user:password@host:5432/database?sslmode=require
ADMIN_PASSWORD=your-secure-admin-password
ANTHROPIC_API_KEY=sk-ant-api03-...

# Optional
PORT=5000
NODE_ENV=production
SESSION_SECRET=your-session-secret
```

## Option 1: Docker Deployment (Recommended)

### Build the Image

```bash
docker build -t newscompass .
```

### Run the Container

```bash
docker run -d \
  -p 5000:5000 \
  -e DATABASE_URL="your-database-url" \
  -e ADMIN_PASSWORD="your-password" \
  -e ANTHROPIC_API_KEY="your-api-key" \
  --name newscompass \
  newscompass
```

### Docker Compose Example

```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "5000:5000"
    environment:
      - DATABASE_URL=postgresql://user:password@db:5432/newscompass
      - ADMIN_PASSWORD=your-password
      - ANTHROPIC_API_KEY=your-api-key
      - NODE_ENV=production
    depends_on:
      - db
    
  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=newscompass
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

## Option 2: Railway

1. Create a new project on Railway
2. Add a PostgreSQL database
3. Deploy from GitHub or CLI
4. Set environment variables in the Railway dashboard
5. Railway auto-detects Node.js and runs the app

## Option 3: Render

1. Create a new Web Service
2. Connect your GitHub repository
3. Set the following:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
4. Add environment variables
5. Create a PostgreSQL database and connect it

## Option 4: Fly.io

1. Install the Fly CLI: `curl -L https://fly.io/install.sh | sh`

2. Create a `fly.toml`:
```toml
app = "newscompass"
primary_region = "ord"

[build]
  dockerfile = "Dockerfile"

[http_service]
  internal_port = 5000
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true

[env]
  NODE_ENV = "production"
```

3. Create and deploy:
```bash
fly launch
fly secrets set DATABASE_URL="your-url"
fly secrets set ADMIN_PASSWORD="your-password"
fly secrets set ANTHROPIC_API_KEY="your-key"
fly deploy
```

## Option 5: Manual VPS Deployment

### On Ubuntu/Debian:

```bash
# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Clone and install
git clone <your-repo-url> newscompass
cd newscompass
npm install

# Build
npm run build

# Set up database
npm run db:push

# Run with PM2
npm install -g pm2
pm2 start dist/index.js --name newscompass
pm2 save
pm2 startup
```

### Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name newscompass.yourdomain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Database Setup

After deployment, the database tables are created automatically when the app starts. If you need to manually push the schema:

```bash
npm run db:push
```

## First-Time Setup

1. Navigate to `/admin` in your browser
2. Enter your admin password
3. Go to the **Settings** tab to configure:
   - Site name and branding
   - Categories for your topic
   - AI prompts (optional customization)
4. Go to the **Sources** tab to add RSS feeds
5. Click **Scrape All** to import initial articles

## Customizing for Your Topic

This platform can be used for any news topic, not just environmental journalism:

1. **Change the site name** in Settings > Site Branding
2. **Create your own categories** in Settings > Manage Categories
3. **Customize AI prompts** in the Prompts tab to match your topic
4. **Add relevant RSS sources** in the Sources tab

## Health Check

The app exposes a health check endpoint at:

```
GET /api/health
```

Returns `{ "status": "ok", "timestamp": "..." }` when healthy.

## Troubleshooting

### App won't start
- Check that all required environment variables are set
- Verify the DATABASE_URL is correct and the database is accessible

### Database connection errors
- Ensure your database allows connections from your deployment IP
- Check SSL requirements (add `?sslmode=require` to DATABASE_URL if needed)

### AI features not working
- Verify ANTHROPIC_API_KEY is valid
- Check you have API credits available

### Articles not appearing
- Make sure RSS sources are added and active
- Click "Scrape All" in the admin panel
- Check the browser console for errors
