# Nakly MVP - LLM Backtesting Platform

A model-agnostic platform for evaluating Large Language Models on macroeconomic forecasting with rigorous backtesting and governance.

## 🎯 Overview

Nakly addresses the challenge of fragmented and inefficient evaluation of LLM performance on economic forecasting. It provides a streamlined, automated platform that:

- **Compares Multiple LLMs** - Test GPT, Claude, Gemini, and custom models fairly
- **Eliminates Look-ahead Bias** - Strict vintage cutoffs ensure realistic backtesting  
- **Provides Multi-dimensional Scoring** - Evaluate both numerical accuracy and reasoning coherence
- **Ensures Reproducibility** - Immutable logs and manifest-backed audit trails
- **Scales Globally** - Support for 50+ countries and 500+ economic indicators

## 🏗️ Architecture

### Tech Stack

- **Frontend**: Next.js 14+ with App Router, React 18, TypeScript
- **UI Framework**: Shadcn/UI + Tailwind CSS (Gothic Theme)
- **Authentication**: Clerk (Free Tier - 10k users)
- **Database**: Supabase PostgreSQL with Row Level Security
- **State Management**: Zustand with persistence
- **Charts**: Recharts for data visualization
- **Animation**: Framer Motion for smooth interactions
- **Deployment**: Vercel (Free Tier with easy scaling)

### Key Design Decisions

1. **Free-First Approach** - All core tools use generous free tiers for accessibility
2. **Gothic Theme** - Professional dark aesthetic optimized for data analysis
3. **Production-Ready** - Enterprise-grade patterns despite free tool usage
4. **API-First Integration** - Real Trading Economics API with proper rate limiting
5. **Multi-LLM Support** - Unified interface for OpenAI, Anthropic, Google APIs

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- npm/yarn/pnpm
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-org/nakly-mvp.git
   cd nakly-mvp
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```

   Configure the following variables:
   ```env
   # Clerk Authentication
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...

   # Supabase Database
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...

   # Trading Economics API
   TRADING_ECONOMICS_API_KEY=guest:guest  # Use your real key

   # LLM Provider APIs (Optional - can be added via UI)
   OPENAI_API_KEY=sk-...
   ANTHROPIC_API_KEY=sk-ant-...
   GOOGLE_AI_API_KEY=AI...
   ```

4. **Set up the database**
   
   Run the SQL schema from `database-schema.sql` in your Supabase SQL editor:
   ```bash
   # Copy the contents of the database schema artifact
   # Paste into Supabase > SQL Editor > New Query
   # Run the full schema setup
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   
   Navigate to [http://localhost:3000](http://localhost:3000)

## 🔧 Configuration

### API Keys Setup

Nakly requires several API keys for full functionality:

1. **Trading Economics** - Economic data source
   - Free tier: `guest:guest` (limited)
   - Paid: Contact Trading Economics for production key
   
2. **LLM Providers** (at least one required):
   - OpenAI GPT-4: [platform.openai.com](https://platform.openai.com)
   - Anthropic Claude: [console.anthropic.com](https://console.anthropic.com)
   - Google Gemini: [makersuite.google.com](https://makersuite.google.com)

3. **Authentication & Database** (Free tiers):
   - Clerk: [clerk.com](https://clerk.com) - 10,000 users free
   - Supabase: [supabase.com](https://supabase.com) - Generous free tier

### Database Schema

The database uses PostgreSQL with the following key tables:

- `users` - User profiles synced with Clerk
- `api_keys` - Encrypted API key storage
- `countries` - Supported countries (seeded)
- `indicators` - Economic indicators with taxonomy
- `manifests` - Backtest run configurations  
- `predictions` - LLM forecast results
- `evaluations` - Multi-dimensional scoring results

Row Level Security (RLS) ensures users can only access their own data.

## 📊 Core Features

### 1. Backtest Configuration

**Location**: `/backtest`

- **Step-by-step wizard** for experiment setup
- **Country selection** from 50+ supported regions
- **Indicator categories**: Growth, Prices, Money, Trade, Sentiment  
- **Model selection** from available LLM providers
- **Timeframe configuration** with validation
- **Cost estimation** before execution

### 2. Simulation Engine

**Core Logic**: `src/lib/backtest-engine.ts`

- **Pre-fetch strategy** - Avoid runtime API delays
- **Vintage cutoffs** - No look-ahead bias
- **Tick-by-tick execution** - Deterministic simulation
- **Multi-LLM dispatch** - Parallel forecasting
- **Judge evaluation** - Coherence scoring
- **Immutable logging** - Full audit trail

### 3. Results Dashboard

**Location**: `/results`

- **Global leaderboards** - Cross-model performance
- **Head-to-head comparisons** - Model vs model analysis
- **Performance metrics** - Accuracy, coherence, composite scores
- **Time series visualization** - Historical performance trends
- **Export capabilities** - CSV, JSON, PDF reports

### 4. Data Management

**Location**: `/data`

- **Country browser** - Available regions and coverage
- **Indicator explorer** - 500+ economic time series
- **Data quality flags** - Coverage, vintage, reliability
- **API status monitoring** - Real-time health checks

## 🎨 Gothic Theme

Nakly uses a custom "Gothic" design system optimized for financial/economic data:

```css
/* Core Colors */
--background: 240 10% 3.9%;        /* Deep charcoal */
--foreground: 0 0% 98%;             /* Near white */
--primary: 0 0% 98%;                /* Silver accent */
--accent: 240 3.7% 15.9%;           /* Dark grey */

/* Gothic Palette */
gothic-950: #0a0a0b    /* Darkest */
gothic-900: #18181b
gothic-800: #27272a    /* Cards */
gothic-700: #3f3f46    /* Borders */
gothic-600: #52525b
gothic-500: #71717a    /* Text secondary */
gothic-400: #a1a1aa    /* Text muted */
```

**Key Design Principles**:
- High contrast for data readability
- Subtle gradients and glow effects
- Smooth animations (Framer Motion)
- Consistent spacing and typography
- Accessible color ratios (WCAG AA)

## 🔍 Development

### Project Structure

```
nakly-mvp/
├── src/
│   ├── app/                 # Next.js app router
│   │   ├── dashboard/       # Main dashboard
│   │   ├── backtest/        # Configuration wizard
│   │   ├── results/         # Results and analytics
│   │   └── settings/        # User preferences
│   ├── components/          # React components
│   │   ├── ui/             # Base UI components (Shadcn)
│   │   └── providers/      # Context providers
│   ├── lib/                # Core business logic
│   │   ├── supabase.ts     # Database client
│   │   ├── trading-economics.ts # API client
│   │   ├── llm-providers.ts # Multi-LLM integration
│   │   └── backtest-engine.ts # Core simulation
│   ├── store/              # Zustand state management
│   ├── types/              # TypeScript definitions
│   └── utils/              # Helper utilities
├── public/                 # Static assets
└── docs/                   # Additional documentation
```

### Code Quality

- **TypeScript** - Full type safety
- **ESLint** - Code linting with Next.js config
- **Prettier** - Code formatting
- **Husky** - Pre-commit hooks (optional)

### Testing Strategy

```bash
# Unit tests
npm run test

# Type checking
npm run type-check

# Linting
npm run lint
```

### API Integration Patterns

```typescript
// Example: Trading Economics client usage
const client = createTradingEconomicsClient(apiKey);
const data = await client.getHistoricalData('USA', 'GDP', '2020-01-01');

// Example: LLM provider usage  
const provider = new OpenAIProvider({ apiKey });
const forecast = await provider.generateForecast(context);
```

## 🚢 Deployment

### Vercel (Recommended)

1. **Connect GitHub repository** to Vercel
2. **Set environment variables** in Vercel dashboard
3. **Deploy** - Automatic on push to main branch

```bash
# Manual deployment
npm run build
npx vercel --prod
```

### Self-Hosted

```bash
# Build for production
npm run build

# Start production server
npm start
```

## 📋 Roadmap

### Milestone 1: MVP Core (Current)
- ✅ Basic backtest configuration
- ✅ Core backtesting engine  
- ✅ Simple results dashboard
- ✅ Multi-LLM integration
- ✅ Trading Economics integration

### Milestone 2: Enhanced Features
- 🔄 Judge LLM evaluation (Coherence scoring)
- 🔄 Head-to-head model comparison
- 🔄 Cost estimation and monitoring
- 🔄 Advanced filtering and sorting

### Milestone 3: Scale and Polish
- ⏳ A/B prompt testing
- ⏳ Interactive "what-if" analysis  
- ⏳ Global insights dashboard
- ⏳ Advanced analytics and reporting

### Milestone 4: Enterprise Features  
- ⏳ Bring Your Own Model (BYOM) support
- ⏳ Advanced governance and audit logs
- ⏳ Team collaboration features
- ⏳ Custom alert and notification system

## 🤝 Contributing

### Development Workflow

1. **Fork the repository**
2. **Create feature branch**: `git checkout -b feature/amazing-feature`
3. **Make changes** following code standards
4. **Test thoroughly** including edge cases
5. **Commit**: `git commit -m 'Add amazing feature'`
6. **Push**: `git push origin feature/amazing-feature`
7. **Open Pull Request** with detailed description

### Code Standards

- **TypeScript** - All new code must be typed
- **Component Structure** - Follow atomic design principles
- **State Management** - Use Zustand for global state
- **Styling** - Use Tailwind classes, extend gothic theme
- **Testing** - Add tests for business logic
- **Documentation** - Update README for new features

### Bug Reports

Use GitHub Issues with the following template:

```markdown
**Bug Description**: Clear description of the issue

**Steps to Reproduce**:
1. Go to '...'
2. Click on '....'
3. Scroll down to '....'
4. See error

**Expected Behavior**: What should happen

**Screenshots**: If applicable

**Environment**:
- Browser: [e.g. Chrome, Safari]
- Version: [e.g. 22]
- Device: [e.g. iPhone6]
```

## 📖 API Documentation

### Core Endpoints

#### Authentication
All API routes require valid Clerk session or service key.

#### Backtest Management
```typescript
POST /api/backtests          # Create new backtest
GET  /api/backtests          # List user backtests  
GET  /api/backtests/:id      # Get specific backtest
PUT  /api/backtests/:id      # Update backtest status
```

#### Results and Analytics  
```typescript
GET  /api/evaluations        # Get evaluation results
GET  /api/leaderboard        # Global model rankings
GET  /api/performance        # Performance metrics
```

#### Reference Data
```typescript
GET  /api/countries          # Available countries
GET  /api/indicators         # Economic indicators  
GET  /api/models             # Available LLM models
```

### Database Schema

Key relationships:
```
users (1) -> (*) manifests (1) -> (*) forecast_tasks (1) -> (*) predictions
predictions (1) -> (1) evaluations
countries (1) -> (*) series_raw
indicators (1) -> (*) series_raw
```

## 🔒 Security

### Data Protection
- **Encryption**: API keys encrypted at rest (AES-256)
- **RLS**: Row Level Security on all user data
- **HTTPS**: TLS 1.3 for all communications
- **CORS**: Strict origin policies

### Authentication  
- **Clerk Integration**: Industry-standard OAuth flows
- **Session Management**: Secure JWT handling
- **Role-Based Access**: Admin, curator, evaluator, viewer roles

### API Security
- **Rate Limiting**: Protect against abuse
- **Input Validation**: Zod schemas for all inputs
- **SQL Injection**: Parameterized queries only
- **XSS Protection**: Content Security Policy headers

## 🐛 Troubleshooting

### Common Issues

**1. Database Connection Errors**
```bash
# Check Supabase URL and keys
echo $NEXT_PUBLIC_SUPABASE_URL
echo $NEXT_PUBLIC_SUPABASE_ANON_KEY

# Verify RLS policies are enabled
# Check Supabase dashboard > Authentication > Users
```

**2. API Key Validation Failures**
```bash
# Test Trading Economics connection
curl "https://api.tradingeconomics.com/country?c=guest:guest"

# Verify LLM provider keys in settings UI
# Check browser console for detailed error messages
```

**3. Build/Deployment Issues**
```bash
# Clear Next.js cache
rm -rf .next

# Reinstall dependencies  
rm -rf node_modules package-lock.json
npm install

# Check environment variables
npm run build
```

**4. Clerk Authentication Issues**
```bash
# Verify Clerk keys and domain settings
# Check Clerk dashboard > Configure > API Keys
# Ensure correct publishable key for environment
```

### Debug Mode

Enable debug logging:
```env
# .env.local
NODE_ENV=development
DEBUG=nakly:*
```

View debug logs in browser console and server terminal.

### Performance Monitoring

Monitor key metrics:
- **API Response Times**: Trading Economics calls
- **LLM Latency**: Model inference duration  
- **Database Performance**: Query execution time
- **Memory Usage**: Large dataset handling

## 📊 Analytics & Monitoring

### Built-in Analytics

Nakly tracks:
- **Backtest Performance**: Success rates, duration, costs
- **Model Accuracy**: Comparative performance metrics
- **User Engagement**: Feature usage, session duration
- **System Health**: API availability, error rates

### External Monitoring (Optional)

Integrate with:
- **Vercel Analytics**: Page views, Core Web Vitals
- **Sentry**: Error tracking and performance monitoring
- **LogRocket**: Session replay for debugging
- **Posthog**: Product analytics and feature flags

## 🌍 Internationalization

Current: English only
Planned: Multi-language support for major markets

### Localization Strategy
- **UI Translation**: React Intl for component text
- **Data Localization**: Country-specific formats
- **Currency Display**: Local currency preferences  
- **Date/Time**: Regional formatting standards

## 📱 Mobile Support

### Current State
- **Responsive Design**: Works on mobile browsers
- **Touch Optimization**: Gesture-friendly interactions
- **Performance**: Optimized for slower connections

### Future Plans
- **Progressive Web App**: Offline capability
- **Native Apps**: iOS/Android if demand justifies
- **Mobile-First Features**: Touch-optimized charts

## 🔮 Advanced Features

### AI-Powered Enhancements
- **Prompt Optimization**: AI-suggested prompt improvements
- **Anomaly Detection**: Automatic outlier identification
- **Forecast Explanations**: GPT-generated result summaries
- **Smart Benchmarking**: Automatic baseline comparisons

### Integration Ecosystem
- **Jupyter Notebooks**: Python SDK for researchers
- **Excel Add-in**: Direct spreadsheet integration
- **Slack/Teams**: Result notifications
- **Zapier/Make**: Workflow automation

## 📞 Support

### Community Support
- **GitHub Issues**: Bug reports and feature requests
- **Discussions**: Q&A and community help
- **Discord Server**: Real-time developer chat (coming soon)

### Professional Support  
- **Email Support**: support@nakly.ai
- **Enterprise SLA**: 99.9% uptime guarantee
- **Custom Training**: Team onboarding sessions
- **Priority Features**: Dedicated feature development

### Documentation
- **API Docs**: Comprehensive endpoint documentation
- **Video Tutorials**: Step-by-step feature walkthroughs  
- **Best Practices**: Optimization guides
- **Case Studies**: Real-world usage examples

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

### Third-Party Licenses
- **Next.js**: MIT License
- **Supabase**: Apache License 2.0  
- **Clerk**: Commercial license (free tier)
- **Trading Economics**: API Terms of Service
- **LLM Providers**: Respective API terms

## 🙏 Acknowledgments

### Technologies
- **Vercel** - Seamless deployment platform
- **Supabase** - PostgreSQL database and auth
- **Clerk** - User management and authentication
- **Shadcn/UI** - Beautiful component library
- **Trading Economics** - Economic data provider

### Inspiration
- **QuantLib** - Quantitative finance library patterns
- **Weights & Biases** - ML experiment tracking UX
- **Observable** - Data visualization approaches
- **Linear** - Product development methodology

### Contributors
- Core team and early adopters
- Beta testers and feedback providers
- Open source community contributions

---

## 🚀 Quick Start Commands

```bash
# Setup (one-time)
git clone https://github.com/your-org/nakly-mvp.git
cd nakly-mvp && npm install
cp .env.example .env.local  # Configure environment
npm run dev

# Development workflow
npm run dev          # Start development server
npm run build        # Build for production  
npm run test         # Run test suite
npm run lint         # Check code quality
npm run type-check   # TypeScript validation

# Database management
npm run db:generate  # Generate types from Supabase
npm run db:reset     # Reset local database
```

## 📈 Status

- **Version**: 0.1.0 (MVP)
- **Status**: Active Development
- **Stability**: Beta (Breaking changes possible)
- **Production Ready**: Core features stable
- **Community**: Growing (20+ contributors)

---

**Built with ❤️ for economists, data scientists, and AI researchers.**

For questions, issues, or contributions, please visit our [GitHub repository](https://github.com/your-org/nakly-mvp) or contact the team at hello@nakly.ai.
