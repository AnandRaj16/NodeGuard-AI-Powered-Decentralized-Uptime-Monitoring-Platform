"use client"
import React from 'react';
import { Bell, Clock, Server, ArrowRight, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { SignedIn, SignedOut, SignInButton, SignUpButton } from '@clerk/nextjs';
import { LogoMark } from '@/components/LogoMark';

function App() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-zinc-900 dark:bg-[#0A0A0B] dark:text-zinc-100">
      {/* Hero */}
      <section className="w-full px-6 pb-16 pt-10 md:pb-24 md:pt-16 lg:px-10">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-[#17171C] dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              Decentralized uptime monitoring
            </span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-zinc-900 md:text-5xl dark:text-zinc-50">
              Monitor your services with{' '}
              <span className="text-violet-600 dark:text-violet-400">confidence</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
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
              <button className="inline-flex h-11 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#17171C] dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-900">
                View Demo
              </button>
            </div>
          </div>

          <HeroMock />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-zinc-200 bg-white py-20 dark:border-zinc-800 dark:bg-[#101014]">
        <div className="w-full px-6 lg:px-10">
          <h2 className="mb-12 text-center text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Everything you need for reliable monitoring
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            <FeatureCard
              icon={<Bell className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
              title="Instant Alerts"
              description="Get notified immediately when your services experience downtime through multiple channels."
            />
            <FeatureCard
              icon={<Clock className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
              title="24/7 Monitoring"
              description="Round-the-clock monitoring from multiple locations worldwide."
            />
            <FeatureCard
              icon={<Server className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
              title="Detailed Reports"
              description="Comprehensive reports and analytics to track your service performance."
            />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="w-full px-6 lg:px-10">
          <h2 className="mb-12 text-center text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Simple, transparent pricing
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            <PricingCard
              title="Starter"
              price="199"
              currency="₹"
              planSlug="starter"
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
              price="499"
              currency="₹"
              planSlug="pro"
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
              price="1,499"
              currency="₹"
              planSlug="business"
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
      <footer className="border-t border-zinc-200 bg-white py-12 dark:border-zinc-800 dark:bg-[#101014]">
        <div className="w-full px-6 lg:px-10">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <div className="flex items-center gap-1.5">
                <LogoMark className="h-7 w-7 text-violet-600 dark:text-violet-400" />
                <span className="text-base font-semibold tracking-[-0.01em] text-zinc-900 dark:text-zinc-50">
                  Uptime<span className="text-violet-600 dark:text-violet-400">Guard</span>
                </span>
              </div>
              <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
                Keeping your services online, always.
              </p>
            </div>
            <FooterCol title="Product" items={["Features", "Pricing", "API"]} />
            <FooterCol title="Company" items={["About", "Blog", "Careers"]} />
            <FooterCol title="Legal" items={["Privacy", "Terms", "Security"]} />
          </div>
          <div className="mt-10 border-t border-zinc-200 pt-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-500">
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
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">{title}</h3>
      <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
        {items.map((i) => (
          <li key={i}>
            <a href="#" className="transition hover:text-violet-600 dark:hover:text-violet-400">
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
    <div className="rounded-xl border border-zinc-200 bg-white p-6 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#17171C] dark:hover:border-zinc-700">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-500/10">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-50">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{description}</p>
    </div>
  );
}

function PricingCard({
  title,
  price,
  currency = "$",
  features,
  planSlug,
  featured = false,
}: {
  title: string;
  price: string;
  currency?: string;
  features: string[];
  planSlug: string;
  featured?: boolean;
}) {
  const router = useRouter();
  const billingUrl = `/billing?plan=${planSlug}`;
  const buttonClass = `mt-auto inline-flex h-11 w-full items-center justify-center rounded-lg text-sm font-medium transition ${
    featured
      ? 'bg-white text-violet-700 hover:bg-violet-50'
      : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200'
  }`;

  return (
    <div
      className={`flex h-full flex-col rounded-xl p-8 ${
        featured
          ? 'border border-violet-600 bg-violet-600 text-white shadow-[0_4px_20px_-6px_rgba(124,58,237,0.35)]'
          : 'border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-[#17171C] dark:text-zinc-100'
      }`}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold">{title}</h3>
        {featured && (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-violet-50">
            Popular
          </span>
        )}
      </div>
      <div className="mb-6">
        <span className="text-4xl font-semibold tracking-tight">{currency}{price}</span>
        <span className={`text-sm ${featured ? 'text-violet-100' : 'text-zinc-500 dark:text-zinc-400'}`}>/month</span>
      </div>
      <ul className={`mb-8 space-y-3 ${featured ? 'text-violet-50' : 'text-zinc-600 dark:text-zinc-300'}`}>
        {features.map((feature, index) => (
          <li key={index} className="flex items-start gap-2 text-sm">
            <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${featured ? 'text-white' : 'text-violet-600 dark:text-violet-400'}`} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      {/* Get Started flow:
          - Signed in  → jump straight to /billing with the plan pre-selected.
          - Signed out → Clerk sign-up modal; on success, land on /billing with the plan. */}
      <SignedIn>
        <button type="button" onClick={() => router.push(billingUrl)} className={buttonClass}>
          Get Started
        </button>
      </SignedIn>
      <SignedOut>
        <SignUpButton
          mode="modal"
          forceRedirectUrl={billingUrl}
          signInForceRedirectUrl={billingUrl}
        >
          <button type="button" className={buttonClass}>
            Get Started
          </button>
        </SignUpButton>
      </SignedOut>
    </div>
  );
}

function HeroMock() {
  const rows: { url: string; status: 'up' | 'warn' | 'down'; uptime: string; ticks: Array<'good' | 'bad' | 'warn'> }[] = [
    {
      url: 'api.acme.dev',
      status: 'up',
      uptime: '99.98',
      ticks: ['good', 'good', 'good', 'good', 'good', 'good', 'good', 'good'],
    },
    {
      url: 'checkout.acme.dev',
      status: 'up',
      uptime: '99.91',
      ticks: ['good', 'good', 'good', 'warn', 'good', 'good', 'good', 'good'],
    },
    {
      url: 'docs.acme.dev',
      status: 'warn',
      uptime: '97.42',
      ticks: ['good', 'warn', 'bad', 'bad', 'warn', 'good', 'good', 'good'],
    },
    {
      url: 'blog.acme.dev',
      status: 'up',
      uptime: '100.0',
      ticks: ['good', 'good', 'good', 'good', 'good', 'good', 'good', 'good'],
    },
  ];

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_40px_-12px_rgba(0,0,0,0.08)] dark:border-zinc-800 dark:bg-[#17171C] dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.6)]">
        {/* Browser chrome */}
        <div className="flex items-center gap-3 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-[#131317]">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          </div>
          <div className="flex flex-1 items-center justify-center">
            <span className="rounded-md bg-white px-3 py-0.5 font-mono text-[11px] text-zinc-500 ring-1 ring-zinc-200 dark:bg-[#0E0E11] dark:text-zinc-500 dark:ring-zinc-800">
              uptimeguard.app/monitors
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-2 p-4">
          {rows.map((row) => (
            <div
              key={row.url}
              className="flex items-center justify-between rounded-lg border border-zinc-100 bg-white px-3.5 py-2.5 dark:border-zinc-800/70 dark:bg-[#1C1C22]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <StatusDot status={row.status} />
                <span className="truncate font-mono text-[13px] text-zinc-800 dark:text-zinc-200">
                  {row.url}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden items-center gap-[3px] sm:flex">
                  {row.ticks.map((t, i) => (
                    <span
                      key={i}
                      className={`h-4 w-1 rounded-sm ${
                        t === 'good'
                          ? 'bg-emerald-500'
                          : t === 'warn'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                    />
                  ))}
                </div>
                <span className="w-14 text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                  {row.uptime}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: 'up' | 'warn' | 'down' }) {
  const color =
    status === 'up'
      ? 'bg-emerald-500'
      : status === 'warn'
      ? 'bg-amber-400'
      : 'bg-rose-500';
  return (
    <span className="relative flex h-2 w-2 flex-shrink-0">
      <span className={`absolute inline-flex h-full w-full rounded-full opacity-60 ${color}`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
    </span>
  );
}

export default App;
