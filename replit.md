# Overview

This is a full-stack article aggregation and news management application built with React frontend and Express.js backend. The application allows users to manage news sources, scrape articles from various sources, and browse articles with filtering and search capabilities. It's designed to aggregate content from nonprofit and investigative journalism sources like ProPublica and The Marshall Project.

## Recent Features Added (December 2025)

- **Authors Page Filters** (COMPLETED - Dec 4, 2025): Filter authors by topic and publication
  - Topic dropdown filters authors by category (Environment, Climate, Wildlife, etc.)
  - Publication dropdown filters authors by source/publication they've written for
  - Clear filters button to reset all filters
  - Shows count of filtered results (e.g., "Showing 5 of 50 authors")
  - Backend provides `sourceIds` array per author via SQL subquery
  - Client-side filtering with useMemo for performance

- **Extinction Category** (COMPLETED - Dec 3, 2025): New category for species extinction and biodiversity content
  - Added "Extinction" to available categories (Data Centers, Climate, Energy, Water, Public Lands, Environment, Extinction, Wildlife)
  - Automatic keyword detection: articles with "extinction" or "extinct" in title/summary/content are auto-tagged
  - AI prompt updated to recognize extinction-related content (endangered species, biodiversity loss, wildlife decline)
  - Amber color styling (bg-amber-100/amber-800) for Extinction badges across all components
  - Dual tagging: keyword detection merges with AI categorization for reliable coverage

- **Wildlife Category** (COMPLETED - Dec 3, 2025): New category for animal protection and wildlife content
  - Added "Wildlife" to AI categorization system
  - Automatic keyword detection: wildlife, endangered species, animal, bird, fish, mammal, reptile, habitat, poaching, conservation
  - AI prompt updated to recognize wildlife-related content (animal protection, habitat preservation, endangered animals)
  - Purple color styling already present in frontend components
  - Works alongside Extinction category - articles can have both tags when appropriate

- **Manual Headline Editing** (COMPLETED - Dec 2, 2025): Admin capability to override article headlines
  - Added `customTitle` field to articles schema for storing headline overrides
  - Inline editing UI in admin Articles tab with pencil icon, input field, save/cancel buttons
  - "(edited)" label displays next to articles with custom headlines
  - Server-side validation normalizes empty strings to null (restores original headline)
  - Public pages display customTitle when set, otherwise original title
  - Route: POST `/api/admin/article/update-title` (admin-only)

## Recent Features Added (November 2025)

- **Admin UI Restoration** (COMPLETED - Nov 25, 2025): Restored URL import and AI Prompts management
  - URL import form re-added to Articles tab with optional source selection dropdown
  - AI Prompts management tab restored with full UI for editing curation and categorization prompts
  - Both features fully functional with proper error handling

- **Anthropic Claude API Integration** (COMPLETED - Nov 25, 2025): Swapped OpenAI for Anthropic
  - Backend services updated to use Claude 3.5 Sonnet model
  - Server services: `openai.ts` renamed and refactored to use `@anthropic-ai/sdk`
  - Chat service fully migrated to Anthropic's API with identical functionality
  - All AI features re-enabled: Chat widget on all pages, article curation, collaboration analysis
  - Chat widget restored on home, category, summary, collaborate, and section pages
  - AI-powered suggested queries for news discovery working with Claude
  - Using environment variable `ANTHROPIC_API_KEY` (previously `OPENAI_API_KEY`)

- **Section Pages 90-Day Filter** (COMPLETED - Nov 25, 2025): Articles display limited to past 90 days
  - Section pages fetch articles with `daysBack=90` parameter
  - Improves relevance and keeps section content current

- **Sections Feature** (COMPLETED): Full implementation of sections to organize sources into groups
  - Many-to-many relationship between sources and sections
  - Admin UI for creating/editing sections and assigning sources
  - Public section pages at `/section/:slug` displaying articles from all assigned sources
  - Section navigation dropdown on homepage
  - Database tables: `sections` and `source_sections` junction table

- **Isolated Sections & Source Filtering** (UPDATED - Nov 14, 2025): Enhanced section management with exclusive AJP assignment
  - Hidden sections (e.g., AJP) accessible via direct URL but excluded from main navigation
  - Source-to-section assignment via checkboxes in source creation/editing forms
  - **AJP Exclusive Source Assignment**: Sources assigned to AJP section are completely isolated
    - AJP sources only appear at `/section/ajp` and nowhere else
    - Cannot assign sources to both AJP and other sections simultaneously
    - UI enforces mutual exclusion with visual indicators and disabled checkboxes
    - Backend filtering excludes AJP sources from homepage and all other sections
    - **Admin Panel Filtering**: AJP articles are excluded from the "Articles" tab in admin panel
      - Articles from AJP sources DO NOT appear in the main Articles management tab
      - They remain accessible in the "Article Order" tab when AJP section is selected
      - This keeps the Articles tab focused on non-AJP content for easier management
  - Smart homepage filtering: excludes inactive sources and sources only in hidden sections
  - Backward compatibility: unassigned sources continue to appear on homepage
  - Non-AJP sources can belong to multiple sections and appear on homepage if in at least one non-hidden section

- **Individual Article URL Import** (COMPLETED): One-off article import capability
  - Admin panel includes URL import field with optional source selection
  - Backend scraper extracts title, content, images, and metadata from HTML
  - AI auto-categorization using Claude (via Anthropic)
  - Prevents duplicate imports and respects deletion history
  - Route: POST `/api/scrape/url` (admin-only)

- **AI Prompts Management** (COMPLETED - Nov 12, 2025): Database-backed AI prompt customization system
  - Admin UI tab for editing AI prompts used by Anthropic Claude services
  - Two editable prompts: curation (editorial analysis/ranking) and categorization (auto-assign categories)
  - Dynamic prompt loading from database with 5-minute cache for performance
  - Admin can edit, save, cancel changes, and reset to defaults
  - Visual indicators for modified prompts with character counters
  - Automatic database seeding with default prompts on server startup
  - Routes: GET `/api/admin/prompts`, PUT `/api/admin/prompts/:key` (both admin-only)
  - Fallback to hardcoded defaults if database unavailable (resilient design)

- **Section Article Reordering** (UPDATED - Nov 14, 2025): Admin capability to manually reorder articles within sections
  - Dedicated "Article Order" tab in admin panel for centralized article management
  - Section selector dropdown to choose which section to manage
  - Drag-and-drop interface for reordering articles within selected section
  - Save/Cancel functionality for transactional updates
  - Custom ordering stored in `section_article_order` junction table
  - Unique constraint on (sectionId, articleId) prevents duplicates
  - Maximum 100 articles can be manually ordered per section
  - Falls back to publishedAt desc when no custom ordering exists
  - Routes: PUT/GET/DELETE `/api/sections/:sectionId/article-order` (admin-only)
  - Public section pages simplified to display-only (no reordering controls)
  - Respects existing AJP exclusivity rules and filters

- **Section Image Toggle** (COMPLETED - Nov 14, 2025): Per-section control over article image display
  - Added `showImages` boolean field to sections schema (default: false)
  - Toggle checkbox in section editing form within admin panel
  - Section pages conditionally display article images based on setting
  - Images display only when BOTH section.showImages is true AND article.imageUrl exists
  - Allows fine-grained control over visual presentation per section
  - Useful for sections where images are not relevant or desired

- **Database Schema Update**: Migrated article categories from JSON to PostgreSQL text[] arrays for improved filtering with `&&` operator

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack React Query for server state management and data fetching
- **UI Components**: Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with custom design tokens and CSS variables
- **Build Tool**: Vite for fast development and optimized production builds

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Pattern**: RESTful API design with organized route handlers
- **Data Access**: Custom storage abstraction layer (currently in-memory implementation)
- **Middleware**: Request logging, JSON parsing, and error handling
- **Development**: Hot reload with Vite integration for development server

## Database Design
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: Two main entities - Sources and Articles with proper relationships
- **Sources Table**: Stores news source information including name, URL, RSS feed, categories, and active status
- **Articles Table**: Stores scraped articles with metadata including title, summary, content, source reference, and categorization
- **Migration Strategy**: Schema-first approach with migrations generated from TypeScript definitions

## Authentication & Authorization
- Currently no authentication system implemented
- Session management placeholder exists (connect-pg-simple dependency)
- Ready for future implementation of user authentication

## External Integrations
- **Article Scraping**: Custom scraper service for RSS feeds and web content
- **Anthropic Claude AI**: AI-powered features including article curation, categorization, chat, and collaboration analysis
  - Uses Claude 3.5 Sonnet (claude-sonnet-4-20250514) for complex analysis
  - Uses Claude Haiku (claude-haiku-4-20250514) for lightweight tasks like categorization
  - Configured via ANTHROPIC_API_KEY environment variable
- **Neon Database**: PostgreSQL-compatible serverless database integration
- **Development Tools**: Replit-specific development environment optimizations

## Component Architecture
- **Shared Schema**: Common TypeScript types and Zod validation schemas shared between frontend and backend
- **Modular Components**: Atomic design pattern with reusable UI components
- **Custom Hooks**: Encapsulated data fetching and state management logic
- **Form Handling**: React Hook Form with Zod validation integration
- **SEO Strategy**: Base meta tags in index.html with page-specific overrides using react-helmet-async, targeting keywords including newsroom collaboration, nonprofit news, environment journalism, climate reporting, public lands, and investigative journalism

## Key Features
- **Source Management**: CRUD operations for news sources with RSS feed support
- **Article Scraping**: Automated content aggregation from configured sources with AI categorization
- **AI-Powered Chat Widget**: Claude-powered chat interface for searching and analyzing articles across all pages
- **Article Curation**: AI editorial analysis providing article scoring and featured story selection
- **Collaboration Analysis**: Identifies partnership opportunities between newsrooms based on article coverage
- **Search & Filtering**: Advanced filtering by categories, sources, and search terms with AI-suggested queries
- **Section Organization**: Create custom sections to organize and display article collections
- **90-Day Article Filtering**: Section pages display only recent content (past 90 days)
- **Responsive Design**: Mobile-first responsive interface
- **Real-time Updates**: Optimistic updates and real-time data synchronization
- **SEO Optimization**: Dynamic meta tags for improved search engine discoverability with targeted keywords for environmental journalism, newsroom collaboration, and nonprofit news

# External Dependencies

## Database
- **Neon Database**: Serverless PostgreSQL database for production
- **Drizzle ORM**: Type-safe database toolkit for schema management and queries
- **Database Connection**: `@neondatabase/serverless` for optimized serverless connections

## UI Framework
- **Radix UI**: Comprehensive set of accessible UI primitives
- **Tailwind CSS**: Utility-first CSS framework for styling
- **Lucide React**: Icon library for consistent iconography
- **Date-fns**: Date manipulation and formatting utilities
- **React Helmet Async**: Dynamic SEO meta tag management for page-specific optimization

## State Management
- **TanStack React Query**: Server state management, caching, and synchronization
- **React Hook Form**: Form state management and validation
- **Zod**: Runtime type validation and schema definition

## Development Tools
- **TypeScript**: Static type checking across the entire application
- **Vite**: Fast build tool and development server
- **ESBuild**: Fast JavaScript bundler for production builds
- **Replit Integration**: Development environment optimizations and debugging tools

## Third-party Services
- **Anthropic Claude API**: AI-powered content analysis, categorization, and chat
- **RSS Feeds**: Integration with news sources via RSS/XML feeds
- **Web Scraping**: Custom scraping logic for article content extraction
- **Content Management**: Automated categorization and metadata extraction via Claude