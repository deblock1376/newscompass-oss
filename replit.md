# Overview

This is a full-stack article aggregation and news management application built with React frontend and Express.js backend. The application allows users to manage news sources, scrape articles from various sources, and browse articles with filtering and search capabilities. It's designed to aggregate content from nonprofit and investigative journalism sources like ProPublica and The Marshall Project.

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
- **Article Scraping**: Automated content aggregation from configured sources
- **Search & Filtering**: Advanced filtering by categories, sources, and search terms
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
- **RSS Feeds**: Integration with news sources via RSS/XML feeds
- **Web Scraping**: Custom scraping logic for article content extraction
- **Content Management**: Automated categorization and metadata extraction