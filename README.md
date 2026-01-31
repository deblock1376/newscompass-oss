# NewsCompass

A self-hostable RSS aggregation platform for curating news on any topic. Built with React, Express, and PostgreSQL.

![NewsCompass](https://img.shields.io/badge/NewsCompass-RSS%20Aggregator-green)
![License](https://img.shields.io/badge/license-MIT-blue)
![Node](https://img.shields.io/badge/node-20%2B-brightgreen)

## Features

- **RSS Feed Aggregation** - Add any RSS feed and automatically scrape articles
- **AI-Powered Curation** - Uses Claude AI for categorization, editorial analysis, and collaboration suggestions
- **Author Tracking** - Track journalists across publications and find collaboration opportunities
- **Custom Categories** - Create your own categories via the admin panel
- **White-Label Ready** - Configure site name, logo, colors, and tagline without code changes
- **Section Organization** - Group articles into custom sections with drag-and-drop ordering
- **Newsletter Generation** - AI-generated newsletter summaries
- **Full-Text Search** - Search across all articles with filters
- **Responsive Design** - Works on desktop and mobile

## Quick Start

### Using Docker (Recommended)

```bash
# Clone the repository
git clone https://github.com/deblock1376/newscompass-oss.git
cd newscompass-oss

# Copy environment file and configure
cp .env.example .env
# Edit .env with your database URL, admin password, and Anthropic API key

# Build and run
docker build -t newscompass .
docker run -d -p 5000:5000 --env-file .env newscompass
```

### Manual Installation

```bash
# Clone and install dependencies
git clone https://github.com/deblock1376/newscompass-oss.git
cd newscompass-oss
npm install

# Set up environment
cp .env.example .env
# Edit .env with your configuration

# Push database schema
npm run db:push

# Build and run
npm run build
npm start
```

Visit `http://localhost:5000` to access the app.

## Configuration

### Required Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `ADMIN_PASSWORD` | Password for the admin panel |
| `ANTHROPIC_API_KEY` | Anthropic API key for AI features |

### Optional Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 5000 | Server port |
| `NODE_ENV` | development | Environment mode |
| `SESSION_SECRET` | auto-generated | Session encryption key |
| `VITE_GA_MEASUREMENT_ID` | - | Google Analytics ID |

See `.env.example` for the full list.

## First-Time Setup

1. Navigate to `/admin` in your browser
2. Enter your admin password
3. Go to **Settings** to configure your site branding
4. Go to **Sources** to add RSS feeds
5. Click **Scrape All** to import articles

## Customizing for Your Topic

NewsCompass can be used for any news topic:

1. **Change branding** - Set your site name, tagline, and logo in Settings
2. **Create categories** - Add categories relevant to your topic
3. **Customize AI prompts** - Adjust how Claude categorizes and analyzes content
4. **Add relevant sources** - Import RSS feeds from publications you want to track

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed guides on deploying to:

- Docker / Docker Compose
- Railway
- Render
- Fly.io
- Manual VPS (Ubuntu/Debian)

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Radix UI
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **AI**: Anthropic Claude (Sonnet for analysis, Haiku for categorization)
- **Build**: Vite

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/articles` | List articles with filters |
| `GET /api/sources` | List RSS sources |
| `GET /api/authors` | List tracked authors |
| `GET /api/sections` | List content sections |
| `GET /api/categories` | List available categories |
| `POST /api/scrape` | Trigger article scraping |
| `POST /api/cron/scrape` | Scheduled scraping (requires CRON_SECRET) |
| `GET /api/health` | Health check endpoint |

## Scheduled Scraping (Cron)

To automatically gather articles on a schedule, use the `/api/cron/scrape` endpoint:

1. Set the `CRON_SECRET` environment variable to a secure random string
2. Configure your scheduler (Replit Scheduled Deployments, cron, etc.) to run:

```bash
curl -X POST -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-app-url/api/cron/scrape
```

**For Replit users:**
1. Go to Deployments → Scheduled
2. Set your schedule (e.g., "Every day at 6 AM")
3. Run command: `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-app.replit.app/api/cron/scrape`
4. Add `CRON_SECRET` to your deployment secrets

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

Originally built for environmental and investigative journalism aggregation, now available as a general-purpose news curation platform.
