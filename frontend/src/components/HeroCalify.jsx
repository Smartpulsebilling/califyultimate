/**
 * CalifyUltimate - Landing Page Hero Section
 * Futuristic AI-themed design
 */

import { useNavigate } from 'react-router-dom';
import { Phone, Zap, BarChart3, Users, Brain, Shield } from 'lucide-react';

export default function HeroCalify() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-dark text-white">
      {/* Navigation */}
      <nav className="container mx-auto px-4 py-6 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="w-10 h-10 bg-gradient-primary rounded-lg flex items-center justify-center shadow-glow">
            <Phone className="w-6 h-6" />
          </div>
          <span className="text-2xl font-display font-bold">CalifyUltimate</span>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/login')}
            className="px-6 py-2 text-gray-300 hover:text-white transition-colors"
          >
            Login
          </button>
          <button
            onClick={() => navigate('/login')}
            className="px-6 py-3 bg-gradient-primary rounded-lg font-medium hover:shadow-glow transition-all transform hover:scale-105"
          >
            Start Free Trial
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="container mx-auto px-4 pt-20 pb-32">
        <div className="max-w-5xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center space-x-2 bg-dark-card/60 backdrop-blur-sm border border-primary-500/30 rounded-full px-4 py-2 mb-8 animate-float">
            <Zap className="w-4 h-4 text-primary-400" />
            <span className="text-sm text-gray-300">Powered by AI Technology</span>
          </div>

          {/* Headline */}
          <h1 className="text-6xl md:text-7xl font-display font-bold mb-6 leading-tight">
            Smarter Conversations.
            <br />
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              Powered by AI.
            </span>
          </h1>

          {/* Subtext */}
          <p className="text-xl text-gray-400 mb-12 max-w-3xl mx-auto leading-relaxed">
            Automate your calls, manage leads, and record conversations effortlessly with
            CalifyUltimate's AI-powered dialer platform.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-6 mb-16">
            <button
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto px-8 py-4 bg-gradient-primary rounded-xl font-medium text-lg shadow-glow hover:shadow-neon-blue transition-all transform hover:scale-105"
            >
              Start Free Trial
            </button>
            <button
              onClick={() => document.getElementById('features').scrollIntoView({ behavior: 'smooth' })}
              className="w-full sm:w-auto px-8 py-4 bg-dark-card/60 backdrop-blur-sm border border-primary-500/30 rounded-xl font-medium text-lg hover:border-primary-500 transition-all"
            >
              Watch Demo
            </button>
          </div>

          {/* AI Wave Animation Visual */}
          <div className="relative h-64 mb-16">
            <div className="absolute inset-0 bg-gradient-primary opacity-20 blur-3xl animate-pulse-slow"></div>
            <div className="relative bg-dark-card/40 backdrop-blur-md border border-primary-500/20 rounded-2xl p-8 shadow-2xl">
              <div className="grid grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                  <div
                    key={i}
                    className="h-20 bg-gradient-to-t from-primary-500/30 to-purple-500/30 rounded-lg animate-pulse"
                    style={{ animationDelay: `${i * 0.1}s` }}
                  ></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div id="features" className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-display font-bold mb-4">
            Everything You Need to{' '}
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              Scale
            </span>
          </h2>
          <p className="text-gray-400 text-lg">
            Powerful features for modern sales and support teams
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Feature 1 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-primary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow transition-all">
              <Brain className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">AI-Powered Calling</h3>
            <p className="text-gray-400">
              Intelligent AI agents handle calls with natural conversations, voicemail
              detection, and automatic retries.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-secondary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow-cyan transition-all">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">Team Management</h3>
            <p className="text-gray-400">
              Organize your team with role-based access, number assignment, and
              collaborative features.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-primary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow transition-all">
              <BarChart3 className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">Advanced Analytics</h3>
            <p className="text-gray-400">
              Track call metrics, success rates, and team performance with detailed
              analytics dashboards.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-secondary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow-cyan transition-all">
              <Phone className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">Multi-Mode Dialing</h3>
            <p className="text-gray-400">
              Switch between AI-powered automation and manual calling based on your
              needs.
            </p>
          </div>

          {/* Feature 5 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-primary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow transition-all">
              <Zap className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">Campaign Automation</h3>
            <p className="text-gray-400">
              Schedule and run automated calling campaigns with smart lead management
              and retry logic.
            </p>
          </div>

          {/* Feature 6 */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8 hover:border-primary-500/50 transition-all group">
            <div className="w-14 h-14 bg-gradient-secondary rounded-xl flex items-center justify-center mb-4 group-hover:shadow-glow-cyan transition-all">
              <Shield className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-display font-semibold mb-3">Enterprise Security</h3>
            <p className="text-gray-400">
              Bank-grade encryption, SOC 2 compliance, and advanced access controls
              keep your data safe.
            </p>
          </div>
        </div>
      </div>

      {/* Pricing Section */}
      <div className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-display font-bold mb-4">
            Simple,{' '}
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              Transparent Pricing
            </span>
          </h2>
          <p className="text-gray-400 text-lg">
            Choose the perfect plan for your team
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
          {/* Free Plan */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8">
            <h3 className="text-xl font-display font-semibold mb-2">Free Trial</h3>
            <div className="text-4xl font-bold mb-6">
              $0<span className="text-lg text-gray-400">/mo</span>
            </div>
            <ul className="space-y-3 mb-8 text-gray-400">
              <li> 1 user</li>
              <li> 1 phone number</li>
              <li> 100 minutes</li>
              <li> 50 AI calls</li>
            </ul>
            <button
              onClick={() => navigate('/login')}
              className="w-full px-6 py-3 bg-dark-elevated border border-gray-600 rounded-lg hover:border-primary-500 transition-all"
            >
              Get Started
            </button>
          </div>

          {/* Starter Plan */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-primary-500/50 rounded-2xl p-8 transform scale-105">
            <div className="bg-gradient-primary text-xs font-bold px-3 py-1 rounded-full inline-block mb-4">
              POPULAR
            </div>
            <h3 className="text-xl font-display font-semibold mb-2">Starter</h3>
            <div className="text-4xl font-bold mb-6">
              $49<span className="text-lg text-gray-400">/mo</span>
            </div>
            <ul className="space-y-3 mb-8 text-gray-400">
              <li> 5 users</li>
              <li> 2 phone numbers</li>
              <li> 1,000 minutes</li>
              <li> 500 AI calls</li>
            </ul>
            <button
              onClick={() => navigate('/login')}
              className="w-full px-6 py-3 bg-gradient-primary rounded-lg shadow-glow hover:shadow-neon-blue transition-all"
            >
              Start Trial
            </button>
          </div>

          {/* Professional Plan */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-gray-700 rounded-2xl p-8">
            <h3 className="text-xl font-display font-semibold mb-2">Professional</h3>
            <div className="text-4xl font-bold mb-6">
              $149<span className="text-lg text-gray-400">/mo</span>
            </div>
            <ul className="space-y-3 mb-8 text-gray-400">
              <li> 20 users</li>
              <li> 10 phone numbers</li>
              <li> 5,000 minutes</li>
              <li> 2,000 AI calls</li>
            </ul>
            <button
              onClick={() => navigate('/login')}
              className="w-full px-6 py-3 bg-dark-elevated border border-gray-600 rounded-lg hover:border-primary-500 transition-all"
            >
              Get Started
            </button>
          </div>

          {/* Enterprise Plan */}
          <div className="bg-dark-card/40 backdrop-blur-md border border-purple-500/50 rounded-2xl p-8">
            <h3 className="text-xl font-display font-semibold mb-2">Enterprise</h3>
            <div className="text-4xl font-bold mb-6">
              $499<span className="text-lg text-gray-400">/mo</span>
            </div>
            <ul className="space-y-3 mb-8 text-gray-400">
              <li> Unlimited users</li>
              <li> Unlimited numbers</li>
              <li> Unlimited minutes</li>
              <li> Unlimited AI calls</li>
            </ul>
            <button
              onClick={() => navigate('/login')}
              className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-primary-600 rounded-lg shadow-glow-purple hover:shadow-neon-purple transition-all"
            >
              Contact Sales
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="container mx-auto px-4 py-12 border-t border-gray-800">
        <div className="text-center text-gray-500">
          <p>© 2024 CalifyUltimate. All rights reserved.</p>
          <p className="mt-2 text-sm">Smarter Conversations, Powered by AI</p>
        </div>
      </footer>
    </div>
  );
}
