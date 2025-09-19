'use client';

// Nakly MVP Landing Page
// Gothic-themed landing page with clear value proposition

import { useUser } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  BarChart3, 
  Brain, 
  Shield, 
  Zap, 
  TrendingUp,
  Globe,
  CheckCircle,
  ArrowRight,
  Activity,
  Database,
  GitBranch,
} from 'lucide-react';
import Link from 'next/link';

export default function HomePage() {
  const { isSignedIn } = useUser();

  // Redirect authenticated users to dashboard
  if (isSignedIn) {
    redirect('/dashboard');
  }

  const features = [
    {
      icon: Brain,
      title: 'Model-Agnostic Testing',
      description: 'Compare GPT, Claude, Gemini, and custom models on the same ground truth data',
    },
    {
      icon: Shield,
      title: 'Rigorous Governance',
      description: 'Immutable logs, vintage control, and transparent manifests ensure reproducible results',
    },
    {
      icon: Globe,
      title: 'Global Coverage',
      description: 'Test across 50+ countries and 500+ economic indicators with real-time data',
    },
    {
      icon: Zap,
      title: 'Automated Backtesting',
      description: 'Pre-fetch data, generate prompts, and run simulations with strict vintage cutoffs',
    },
    {
      icon: TrendingUp,
      title: 'Multi-Dimensional Scoring',
      description: 'Evaluate both numerical accuracy and reasoning coherence with AI judges',
    },
    {
      icon: Activity,
      title: 'Real-Time Monitoring',
      description: 'Track backtest progress and performance metrics in beautiful gothic dashboards',
    },
  ];

  const benefits = [
    'Compare LLM performance objectively',
    'Eliminate look-ahead bias with strict cutoffs',
    'Reduce API costs with smart caching',
    'Scale from 10 to 50+ countries seamlessly',
    'Audit every prediction with governance logs',
    'Access 300,000+ economic data series',
  ];

  const stats = [
    { label: 'Countries Supported', value: '50+' },
    { label: 'Economic Indicators', value: '500+' },
    { label: 'LLM Providers', value: '4+' },
    { label: 'Data Points', value: '300K+' },
  ];

  return (
    <div className="min-h-screen bg-gradient-gothic">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />
        
        <div className="container mx-auto px-4 py-16 lg:py-24">
          <div className="max-w-4xl mx-auto text-center">
            {/* Logo and Badge */}
            <div className="flex justify-center items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center">
                <GitBranch className="h-7 w-7 text-primary-foreground" />
              </div>
              <Badge variant="secondary" className="status-success">
                MVP Ready
              </Badge>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl lg:text-6xl font-bold mb-6 leading-tight">
              <span className="text-gradient">Nakly</span>
              <br />
              <span className="text-gothic-200">LLM Backtesting Platform</span>
            </h1>

            {/* Subtitle */}
            <p className="text-xl text-gothic-300 mb-8 max-w-2xl mx-auto leading-relaxed">
              The first model-agnostic platform for evaluating Large Language Models on 
              macroeconomic forecasting with rigorous backtesting and governance.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <Button asChild size="lg" className="btn-gothic-primary text-lg px-8 py-3">
                <Link href="/sign-up">
                  Start Backtesting
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              
              <Button asChild variant="outline" size="lg" className="btn-gothic-secondary text-lg px-8 py-3">
                <Link href="/help/docs">
                  View Documentation
                </Link>
              </Button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 max-w-2xl mx-auto">
              {stats.map((stat, index) => (
                <div key={index} className="text-center">
                  <div className="text-2xl lg:text-3xl font-bold text-primary mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm text-gothic-400">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 lg:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gradient mb-4">
              Why Choose Nakly?
            </h2>
            <p className="text-lg text-gothic-300">
              Built for economists, data scientists, and AI researchers who demand rigorous, 
              reproducible evaluation of LLM forecasting capabilities.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {features.map((feature, index) => (
              <Card key={index} className="gothic-card hover:shadow-lg hover:shadow-primary/10 transition-all duration-200 group">
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors duration-200">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-gothic-100">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-gothic-300">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 lg:py-24 bg-gothic-950/50">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl lg:text-4xl font-bold text-gradient mb-6">
                  Enterprise-Grade Backtesting
                </h2>
                <p className="text-lg text-gothic-300 mb-8">
                  Nakly eliminates the complexity of LLM evaluation with automated data ingestion, 
                  standardized prompts, and multi-dimensional scoring that goes beyond simple accuracy.
                </p>
                
                <ul className="space-y-4">
                  {benefits.map((benefit, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <span className="text-gothic-200">{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent rounded-2xl blur-xl" />
                <Card className="gothic-card relative overflow-hidden">
                  <CardHeader className="text-center">
                    <CardTitle className="text-gothic-100">Sample Backtest Results</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { model: 'GPT-4', score: 87.2, accuracy: '94%', coherence: 85 },
                      { model: 'Claude-3.5', score: 84.1, accuracy: '91%', coherence: 88 },
                      { model: 'Gemini Pro', score: 81.5, accuracy: '89%', coherence: 79 },
                      { model: 'ARIMA', score: 65.3, accuracy: '78%', coherence: 45 },
                    ].map((result, index) => (
                      <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-gothic-800/30">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">
                            {index + 1}
                          </div>
                          <span className="text-gothic-200 font-medium">{result.model}</span>
                        </div>
                        <div className="text-right">
                          <div className="text-primary font-bold">{result.score}</div>
                          <div className="text-xs text-gothic-400">{result.accuracy} acc</div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 lg:py-24">
        <div className="container mx-auto px-4">
          <Card className="gothic-card max-w-4xl mx-auto text-center overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent" />
            <CardContent className="relative py-16 px-8">
              <Database className="h-16 w-16 text-primary mx-auto mb-6" />
              <h2 className="text-3xl lg:text-4xl font-bold text-gradient mb-4">
                Ready to Start Backtesting?
              </h2>
              <p className="text-lg text-gothic-300 mb-8 max-w-2xl mx-auto">
                Join researchers and analysts who trust Nakly for rigorous LLM evaluation. 
                Get started with our free tier and scale as needed.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button asChild size="lg" className="btn-gothic-primary text-lg px-8 py-3">
                  <Link href="/sign-up">
                    Create Free Account
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
                
                <Button asChild variant="outline" size="lg" className="btn-gothic-secondary text-lg px-8 py-3">
                  <Link href="/help/contact">
                    Contact Sales
                  </Link>
                </Button>
              </div>

              <p className="text-sm text-gothic-400 mt-6">
                No credit card required • 10 free backtests monthly • Premium support available
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gothic-800/50 py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-4 gap-8">
              {/* Brand */}
              <div className="md:col-span-2">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center">
                    <GitBranch className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <span className="text-xl font-bold text-gradient">Nakly</span>
                </div>
                <p className="text-gothic-400 mb-4 max-w-md">
                  The first model-agnostic platform for evaluating Large Language Models on 
                  macroeconomic forecasting with rigorous backtesting.
                </p>
                <div className="flex gap-4 text-sm text-gothic-500">
                  <span>© 2024 Nakly</span>
                  <Link href="/privacy" className="hover:text-gothic-300 transition-colors">
                    Privacy
                  </Link>
                  <Link href="/terms" className="hover:text-gothic-300 transition-colors">
                    Terms
                  </Link>
                </div>
              </div>

              {/* Product */}
              <div>
                <h3 className="font-semibold text-gothic-200 mb-4">Product</h3>
                <ul className="space-y-2 text-sm text-gothic-400">
                  <li><Link href="/features" className="hover:text-gothic-300 transition-colors">Features</Link></li>
                  <li><Link href="/pricing" className="hover:text-gothic-300 transition-colors">Pricing</Link></li>
                  <li><Link href="/integrations" className="hover:text-gothic-300 transition-colors">Integrations</Link></li>
                  <li><Link href="/changelog" className="hover:text-gothic-300 transition-colors">Changelog</Link></li>
                </ul>
              </div>

              {/* Support */}
              <div>
                <h3 className="font-semibold text-gothic-200 mb-4">Support</h3>
                <ul className="space-y-2 text-sm text-gothic-400">
                  <li><Link href="/help" className="hover:text-gothic-300 transition-colors">Documentation</Link></li>
                  <li><Link href="/help/api" className="hover:text-gothic-300 transition-colors">API Reference</Link></li>
                  <li><Link href="/help/contact" className="hover:text-gothic-300 transition-colors">Contact Us</Link></li>
                  <li><Link href="/status" className="hover:text-gothic-300 transition-colors">System Status</Link></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}