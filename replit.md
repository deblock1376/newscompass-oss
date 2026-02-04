# Overview

This is a full-stack article aggregation and news management application, enabling users to manage news sources, scrape articles, and browse content with filtering and search. It's built with React and Express.js, designed to aggregate content from nonprofit and investigative journalism, focusing on sources like ProPublica and The Marshall Project. The project aims to provide tools for environmental and investigative journalism, fostering newsroom collaboration and public engagement.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack React Query
- **UI Components**: Radix UI with shadcn/ui
- **Styling**: Tailwind CSS
- **Build Tool**: Vite

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Pattern**: RESTful API
- **Data Access**: Custom storage abstraction layer
- **Middleware**: Request logging, JSON parsing, error handling

## Database Design
- **ORM**: Drizzle ORM with PostgreSQL
- **Schema**: Sources and Articles, with relationships, sections, and section-article ordering.
- **Migration Strategy**: Schema-first approach.

## Authentication & Authorization
- Placeholder for future implementation; no active authentication.

## External Integrations
- **Article Scraping**: Custom scraper for RSS feeds and web content.
- **Anthropic Claude AI**: AI-powered curation, categorization, chat, and collaboration analysis.
- **Neon Database**: PostgreSQL-compatible serverless database.

## Component Architecture
- **Shared Schema**: TypeScript types and Zod validation shared across frontend and backend.
- **Modular Components**: Atomic design pattern.
- **Form Handling**: React Hook Form with Zod validation.
- **SEO Strategy**: React Helmet Async for dynamic meta tags.

## Key Features
- **Source Management**: CRUD for news sources.
- **Article Scraping**: Automated content aggregation and AI categorization.
- **AI-Powered Chat Widget**: Claude-powered chat for article analysis.
- **Article Curation**: AI editorial analysis for scoring and featured stories.
- **Collaboration Analysis**: Enhanced AI-powered newsroom partnership identification using beat map pre-computation, recency scoring, and actionability levels (time-sensitive, act-this-week, monitoring-only).
- **Beat Map System**: Pre-computes newsroom coverage patterns by aggregating article categories, identifying shared beats where 2+ newsrooms have coverage.
- **Source Diversity**: Admin-configurable interleaving algorithm that spaces out articles from the same organization in the feed.
- **Search & Filtering**: Advanced filtering by categories, sources, and search terms with AI-suggested queries.
- **Section Organization**: Custom sections to group and display articles, including isolated sections for specific content like AJP.
- **Manual Headline Editing**: Admin capability to override article headlines.
- **Individual Author Pages**: Pages displaying author details and their articles.
- **Authors Page Filters**: Filter authors by topic and publication.
- **Extinction & Wildlife Categories**: New content categories with automatic keyword detection and AI tagging.
- **90-Day Article Filtering**: Section pages display only recent articles.
- **Responsive Design**: Mobile-first interface.
- **AI Prompts Management**: Admin UI for customizing AI prompts.
- **Section Article Reordering**: Admin capability to manually reorder articles within sections via drag-and-drop.
- **Section Image Toggle**: Per-section control over article image display.
- **Self-Hosting Support**: Docker support, environment variable configuration, deployable on any platform.
- **Admin Site Settings**: Configure site name, tagline, description, logo URL, and primary color via the admin panel Settings tab.
- **Admin-Configurable Categories**: Create, edit, and delete categories via the admin panel instead of hardcoded values.
- **Shared Reporting Article Generation**: AI-powered feature to analyze recent articles from multiple newsrooms, identify the most-covered topic, and generate a synthesized article with proper source citations that can be saved as a regular article. Includes manual article selection via checkboxes in the admin Articles tab.
- **Scheduled Scraping**: Cron endpoint (/api/cron/scrape) for automated article gathering using CRON_SECRET authentication.

# External Dependencies

## Database
- **Neon Database**: Serverless PostgreSQL.
- **Drizzle ORM**: Type-safe database toolkit.
- **@neondatabase/serverless**: For serverless connections.

## UI Framework
- **Radix UI**: Accessible UI primitives.
- **Tailwind CSS**: Utility-first CSS framework.
- **Lucide React**: Icon library.
- **Date-fns**: Date manipulation.
- **React Helmet Async**: Dynamic SEO meta tag management.

## State Management
- **TanStack React Query**: Server state management.
- **React Hook Form**: Form state management and validation.
- **Zod**: Runtime type validation.

## Development Tools
- **TypeScript**: Static type checking.
- **Vite**: Fast build tool and development server.
- **ESBuild**: Fast JavaScript bundler.

## Third-party Services
- **Anthropic Claude API**: AI for content analysis, categorization, and chat (Claude 3.5 Sonnet, Claude Haiku).
- **RSS Feeds**: Integration with news sources.