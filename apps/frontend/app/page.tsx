"use client"
import React from 'react';
import { Activity, Bell, Clock, Server, ArrowRight, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton } from '@clerk/nextjs';

function App() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#F6F4FD] text-slate-900 dark:bg-[#0B0B14] dark:text-slate-100">
      {/* Hero */}
      <section className="w-full px-6 pb-16 pt-10 md:pb-24 md:pt-16 lg:px-10">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-medium text-violet-700 shadow-sm dark:border-violet-500/30 dark:bg-slate-900 dark:text-violet-300">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              Decentralized uptime monitoring
            </span>
            <h1 className="mt-4 text-4xl md:text-5xl font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
              Monitor your services with{' '}
              <span className="text-violet-600 dark:text-violet-400">confidence</span>
            </h1>
            <p className="mt-6 text-lg text-slate-600 dark:text-slate-400">
              Get instant alerts when your services go down. Monitor uptime, performance, and ensure your business never misses a beat.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <SignedIn>
                <button
                  onClick={() => router.push('/dashboard')}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
                >
                  Start Monitoring
                  <ArrowRight className="h-4 w-4" />
                </button>
              </SignedIn>
              <SignedOut>
                <SignInButton
                  mode="modal"
                  forceRedirectUrl="/dashboard"
                  signUpForceRedirectUrl="/dashboard"
                >
                  <button className="inline-flex h-11 items-center gap-2 rounded-lg bg-violet-600 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700">
                    Start Monitoring
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </SignInButton>
              </SignedOut>
              <button className="inline-flex h-11 items-center gap-2 rounded-lg border border-violet-200 bg-white px-5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-violet-300 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800">
                View Demo
              </button>
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 -z-10 rounded-3xl bg-gradient-to-br from-violet-200/60 to-indigo-100/40 blur-2xl" />
            <img
              src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
              alt="Dashboard"
              className="rounded-2xl shadow-xl ring-1 ring-violet-100"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white py-20 border-y border-violet-100 dark:bg-slate-900/40 dark:border-slate-800">
        <div className="w-full px-6 lg:px-10">
          <h2 className="text-3xl font-bold text-center text-slate-900 mb-12 tracking-tight dark:text-slate-100">
            Everything you need for reliable monitoring
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Bell className="h-5 w-5 text-violet-600" />}
              title="Instant Alerts"
              description="Get notified immediately when your services experience downtime through multiple channels."
            />
            <FeatureCard
              icon={<Clock className="h-5 w-5 text-violet-600" />}
              title="24/7 Monitoring"
              description="Round-the-clock monitoring from multiple locations worldwide."
            />
            <FeatureCard
              icon={<Server className="h-5 w-5 text-violet-600" />}
              title="Detailed Reports"
              description="Comprehensive reports and analytics to track your service performance."
            />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="w-full px-6 lg:px-10">
          <h2 className="text-3xl font-bold text-center text-slate-900 mb-12 tracking-tight dark:text-slate-100">
            Simple, transparent pricing
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <PricingCard
              title="Starter"
              price="29"
              features={[
                "10 monitors",
                "1-minute checks",
                "Email notifications",
                "5 team members",
                "24h data retention",
              ]}
            />
            <PricingCard
              title="Professional"
              price="79"
              featured={true}
              features={[
                "50 monitors",
                "30-second checks",
                "All notification channels",
                "Unlimited team members",
                "30-day data retention",
                "API access",
              ]}
            />
            <PricingCard
              title="Enterprise"
              price="199"
              features={[
                "Unlimited monitors",
                "15-second checks",
                "Priority support",
                "Custom solutions",
                "90-day data retention",
                "SLA guarantee",
              ]}
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-violet-100 py-12 dark:bg-slate-950 dark:border-slate-800">
        <div className="w-full px-6 lg:px-10">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
                  <Activity className="h-4 w-4" />
                </span>
                <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">UptimeGuard</span>
              </div>
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                Keeping your services online, always.
              </p>
            </div>
            <FooterCol title="Product" items={["Features", "Pricing", "API"]} />
            <FooterCol title="Company" items={["About", "Blog", "Careers"]} />
            <FooterCol title="Legal" items={["Privacy", "Terms", "Security"]} />
          </div>
          <div className="mt-10 border-t border-violet-100 pt-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <p>&copy; 2025 UptimeGuard. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold mb-3 text-slate-900 dark:text-slate-100">{title}</h3>
      <ul className="space-y-2 text-sm text-slate-500 dark:text-slate-400">
        {items.map((i) => (
          <li key={i}>
            <a href="#" className="hover:text-violet-600 dark:hover:text-violet-400">
              {i}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-violet-100 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-500/10">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>
    </div>
  );
}

function PricingCard({
  title,
  price,
  features,
  featured = false,
}: {
  title: string;
  price: string;
  features: string[];
  featured?: boolean;
}) {
  return (
    <div
      className={`flex h-full flex-col rounded-xl p-8 ${
        featured
          ? 'bg-violet-600 text-white shadow-lg ring-4 ring-violet-200 dark:ring-violet-500/30'
          : 'bg-white text-slate-900 border border-violet-100 shadow-sm dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800'
      }`}
    >
      <h3 className="text-lg font-semibold mb-4">{title}</h3>
      <div className="mb-6">
        <span className="text-4xl font-bold tracking-tight">${price}</span>
        <span className={`text-sm ${featured ? 'text-violet-100' : 'text-slate-500 dark:text-slate-400'}`}>/month</span>
      </div>
      <ul className={`space-y-3 mb-8 ${featured ? 'text-violet-50' : 'text-slate-600 dark:text-slate-400'}`}>
        {features.map((feature, index) => (
          <li key={index} className="flex items-start gap-2 text-sm">
            <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${featured ? 'text-white' : 'text-violet-600 dark:text-violet-400'}`} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <button
        className={`mt-auto h-11 w-full rounded-lg text-sm font-medium transition ${
          featured
            ? 'bg-white text-violet-700 hover:bg-violet-50'
            : 'bg-violet-600 text-white hover:bg-violet-700'
        }`}
      >
        Get Started
      </button>
    </div>
  );
}

export default App;
