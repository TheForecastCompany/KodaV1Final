# KodaV2 - Music Platform

A comprehensive music platform connecting musicians, venues, and fans through gig booking, marketplace services, messaging, video content, and secure payments.

## 🎵 Project Overview

KodaV2 is a modern full-stack music platform built to facilitate connections within the music industry. Whether you're a musician looking for gigs, a venue seeking talent, or a fan discovering new artists, KodaV2 provides the tools and infrastructure to make those connections happen.

### Key Features
- **Gig Booking System** - Create, manage, and book musical performances
- **Marketplace** - Buy and sell music-related services and equipment
- **Real-time Messaging** - Connect with other users through direct and group messages
- **Video Content Management** - Upload and stream video content with api.video integration
- **Universal Search** - Search across all platform content with advanced filtering
- **Payment Processing** - Secure payments via Stripe with multi-currency support
- **Admin Dashboard** - Comprehensive admin tools for user and content management
- **User Profiles** - Detailed profiles with verification and privacy controls

## 🛠 Tech Stack

### Frontend
- **React 18.2.0** - Modern React with hooks and concurrent features
- **React Router DOM 6.14.2** - Client-side routing and navigation
- **TailwindCSS** - Utility-first CSS framework for styling
- **React Icons 5.5.0** - Comprehensive icon library
- **Heroicons 2.2.0** - Beautiful hand-crafted SVG icons
- **Date-fns 4.1.0** - Modern date utility library
- **React Big Calendar 1.19.4** - Calendar component for scheduling
- **Stripe React 8.6.0** - React components for Stripe integration
- **Axios 1.13.2** - HTTP client for API requests

### Backend
- **Node.js with Express 4.22.1** - RESTful API server
- **Supabase 2.88.0** - Database, authentication, and real-time features
- **Stripe 14.25.0** - Payment processing and financial services
- **api.video 2.6.8** - Video hosting and streaming service
- **Multer 2.0.2** - File upload handling
- **CORS 2.8.5** - Cross-origin resource sharing

### Development Tools
- **React Scripts 5.0.1** - Create React App build system
- **Jest & React Testing Library** - Testing framework and utilities
- **ESLint** - Code linting and quality assurance

## 📁 Project Structure

```
KodaV2/
├── public/                     # Static assets and build output
│   ├── icons/                 # Application icons and logos
│   ├── index.html             # Main HTML template
│   └── manifest.json          # PWA manifest
├── src/
│   ├── components/            # React components organized by feature
│   │   ├── admin/            # Admin dashboard components
│   │   ├── gigs/             # Gig booking system components
│   │   ├── marketplace/      # Marketplace for services
│   │   ├── messages/         # Messaging system components
│   │   ├── profile/          # User profile components
│   │   ├── search/           # Universal search functionality
│   │   ├── VideoFeed/        # Video content management
│   │   └── ...               # Other feature components
│   ├── contexts/             # React context providers
│   ├── hooks/                # Custom React hooks
│   ├── App.js               # Main application component
│   └── App.css              # Global styles
├── supabase/
│   └── migrations/          # Database migration files
├── docs/                    # Documentation files
├── server.js               # Express server for backend API
├── package.json            # Dependencies and scripts
└── README.md              # This file
```

## 🚀 Key Features

### 1. User Authentication & Profiles
- Multi-role system (musicians, venues, fans, admins)
- Comprehensive profile customization
- Verification system for trusted users
- Privacy settings and controls
- Social features (following, followers)

### 2. Gig Booking System
- Create and manage gig listings
- Application system for musicians
- Payment processing via Stripe
- Calendar integration with React Big Calendar
- Status tracking (pending, accepted, completed)
- Review and rating system

### 3. Marketplace
- Buy and sell music services and equipment
- Inquiry and offer negotiation system
- Secure payment processing
- Multi-currency support
- Category-based organization
- Search and filtering capabilities

### 4. Messaging & Communication
- Real-time messaging between users
- Group conversations for collaboration
- File sharing capabilities
- Message read receipts
- Notification system

### 5. Video Content Management
- Video upload and streaming via api.video
- Video feed and discovery
- Integration with user profiles
- Video processing and optimization

### 6. Universal Search
- Search across gigs, marketplace, profiles, and more
- Advanced filtering and sorting options
- Real-time search suggestions
- Search result categorization

### 7. Admin Dashboard
- User management and moderation
- Content approval and review
- Analytics and reporting
- System configuration
- Verification management

### 8. Payment System
- Stripe integration for secure payments
- Support for multiple currencies
- Platform fee handling (1% commission)
- Receipt generation and tracking
- Stripe Connect for seller payouts

## 🛠 Environment Setup

### Prerequisites
- Node.js 16+ and npm
- Git for version control
- Supabase account for database and auth
- Stripe account for payment processing
- api.video account for video services

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd KodaV2
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory:

   ```env
   # Supabase Configuration
   SUPABASE_URL=your_supabase_project_url
   SUPABASE_SERVICE_KEY=your_supabase_service_role_key
   
   # Stripe Configuration
   STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
   STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
   
   # api.video Configuration
   API_VIDEO_API_KEY=your_api_video_key
   
   # Server Configuration
   PORT=3001
   
   # Optional: Development settings
   NODE_ENV=development
   ```

4. **Database Setup**
   - Run the migration files in `/supabase/migrations/` on your Supabase project
   - Set up Row Level Security (RLS) policies as defined in the migration files
   - Configure storage buckets for file uploads

5. **Start the development servers**

   **Terminal 1 - Backend Server:**
   ```bash
   npm run server
   ```

   **Terminal 2 - Frontend Development:**
   ```bash
   npm start
   ```

   The application will be available at:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001

## 📜 Available Scripts

- `npm start` - Start the React development server
- `npm run server` - Start the Express backend server
- `npm run build` - Build the application for production
- `npm test` - Run the test suite
- `npm run eject` - Eject from Create React App (one-way operation)
- `npm run test-payment` - Test payment integration

## 🔧 Configuration

### Database Configuration
The application uses Supabase for:
- PostgreSQL database
- Authentication and authorization
- Real-time subscriptions
- File storage

Key tables include:
- `profiles` - User profiles and settings
- `gigs` - Gig listings and details
- `applications` - Gig applications and status
- `marketplace_listings` - Marketplace items
- `marketplace_inquiries` - Marketplace inquiries and offers
- `conversations` - Messaging system
- `messages` - Individual messages
- `videos` - Video content metadata

### Payment Configuration
Stripe integration supports:
- One-time payments for gigs and marketplace items
- Multi-currency transactions
- Platform fee collection
- Stripe Connect for seller payouts
- Webhook handling for payment events

### Video Configuration
api.video integration provides:
- Video upload and processing
- Streaming and playback
- Thumbnail generation
- Video analytics

## 🧪 Testing

The application includes:
- Unit tests with Jest and React Testing Library
- Integration tests for API endpoints
- Payment testing with Stripe test mode
- Database testing with Supabase test environment

Run tests with:
```bash
npm test
```

## 📚 Documentation

Additional documentation is available in the `/docs/` directory:
- `UNIVERSAL_SEARCH_EXAMPLES.md` - Search system examples
- `UNIVERSAL_SEARCH_SCHEMA.md` - Search schema documentation
- Various implementation guides and feature documentation

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Check the documentation in the `/docs/` directory
- Review the implementation guides for specific features
- Check the Supabase, Stripe, and api.video documentation for service-specific issues

## 🚀 Deployment

### Production Build
```bash
npm run build
```

### Environment Variables for Production
Ensure all environment variables are properly configured in your production environment:
- Database connections
- API keys for external services
- CORS settings
- Security configurations

### Recommended Hosting
- Frontend: Vercel, Netlify, or AWS S3 with CloudFront
- Backend: Heroku, AWS Lambda, or DigitalOcean
- Database: Supabase (managed PostgreSQL)
- File Storage: Supabase Storage or AWS S3

---

Built with ❤️ for the music community
