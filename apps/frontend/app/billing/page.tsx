"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useAuth, useUser } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
    Check,
    Coins,
    CreditCard,
    IndianRupee,
    Loader2,
    Smartphone,
    Wallet,
} from "lucide-react";
import Link from "next/link";
import { API_BACKEND_URL } from "@/config";
import { openRazorpayCheckout } from "@/lib/payments/razorpay";
import { connectPhantom, getPhantom, payWithPhantom } from "@/lib/payments/phantom";

type Plan = {
    id: string;
    slug: string;
    name: string;
    priceInr: number;
    priceLamports: string; // BigInt serialized as string
    maxMonitors: number;
    features: string[];
};

type PaymentMethod = "upi" | "card" | "crypto" | "wallet";

type WalletSnapshot = {
    balanceInr: number;
    balanceLamports: string;
};

type Subscription = {
    id: string;
    status: "active" | "cancelled" | "expired";
    currentPeriodEnd: string;
    plan: Plan;
};

function formatInr(paise: number) {
    return `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function formatSol(lamports: string) {
    const n = Number(lamports) / 1_000_000_000;
    return `${n.toFixed(3)} SOL`;
}

export default function BillingPage() {
    // useSearchParams requires a Suspense boundary in Next.js 15 App Router.
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0A0A0B]" />}>
            <BillingPageInner />
        </Suspense>
    );
}

function BillingPageInner() {
    const { getToken, isLoaded: authLoaded } = useAuth();
    const { user } = useUser();
    const router = useRouter();
    const searchParams = useSearchParams();
    // Plan passed in the URL from the landing page's "Get Started" CTA.
    const requestedPlan = searchParams.get("plan");

    const [plans, setPlans] = useState<Plan[]>([]);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [selectedPlanSlug, setSelectedPlanSlug] = useState<string>(requestedPlan ?? "pro");
    const [method, setMethod] = useState<PaymentMethod>("upi");
    const [loadingPlans, setLoadingPlans] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [phantomAddress, setPhantomAddress] = useState<string | null>(null);
    const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
    // When paying from wallet, INR is usually more practical; default to INR.
    const [walletCurrency, setWalletCurrency] = useState<"INR" | "SOL">("INR");

    const authedAxios = useCallback(async () => {
        const token = await getToken();
        return axios.create({
            baseURL: API_BACKEND_URL,
            headers: token ? { Authorization: token } : {},
        });
    }, [getToken]);

    useEffect(() => {
        if (!authLoaded) return;
        (async () => {
            try {
                const client = await authedAxios();
                const [plansRes, subRes, walletRes] = await Promise.all([
                    axios.get<{ plans: Plan[] }>(`${API_BACKEND_URL}/api/v1/plans`),
                    client.get<{ subscription: Subscription | null }>(`/api/v1/subscription`),
                    client.get<{ wallet: WalletSnapshot }>(`/api/v1/wallet`),
                ]);
                const paid = plansRes.data.plans.filter((p) => p.priceInr > 0);
                setPlans(paid);
                setSubscription(subRes.data.subscription);
                setWallet(walletRes.data.wallet);
                // URL-requested plan wins if it's a real seeded slug; otherwise first paid plan.
                const urlMatch = requestedPlan && paid.some((p) => p.slug === requestedPlan)
                    ? requestedPlan
                    : null;
                if (urlMatch) setSelectedPlanSlug(urlMatch);
                else if (paid[0]) setSelectedPlanSlug((s) => s || paid[0].slug);
            } catch (err) {
                console.error(err);
                toast.error("Couldn't load plans", {
                    description: "Make sure the API is running and plans have been seeded.",
                });
            } finally {
                setLoadingPlans(false);
            }
        })();
    }, [authLoaded, authedAxios, requestedPlan]);

    useEffect(() => {
        // Lazily reflect an already-connected Phantom session.
        const p = getPhantom();
        if (p?.publicKey) setPhantomAddress(p.publicKey.toString());
    }, []);

    const selectedPlan = useMemo(
        () => plans.find((p) => p.slug === selectedPlanSlug) ?? null,
        [plans, selectedPlanSlug],
    );

    const handleRazorpay = useCallback(
        async (chosen: "upi" | "card") => {
            if (!selectedPlan) return;
            setProcessing(true);
            try {
                const client = await authedAxios();
                const { data } = await client.post<{
                    orderId: string;
                    amount: number;
                    currency: string;
                    keyId: string;
                    planName: string;
                }>(`/api/v1/payment/razorpay/order`, {
                    planSlug: selectedPlan.slug,
                    method: chosen,
                });

                if (!data.keyId) {
                    toast.error("Razorpay not configured", {
                        description: "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to apps/api/.env.",
                    });
                    setProcessing(false);
                    return;
                }

                await openRazorpayCheckout({
                    keyId: data.keyId,
                    orderId: data.orderId,
                    amount: data.amount,
                    currency: data.currency,
                    name: "UptimeGuard",
                    description: `${data.planName} plan · ${chosen.toUpperCase()}`,
                    method: chosen,
                    prefillEmail: user?.primaryEmailAddress?.emailAddress,
                    onDismiss: () => setProcessing(false),
                    onFailure: (err) => {
                        setProcessing(false);
                        toast.error("Payment failed", {
                            description: err.description ?? err.reason ?? "The bank declined the transaction.",
                        });
                    },
                    onSuccess: async (r) => {
                        try {
                            const verifyClient = await authedAxios();
                            await verifyClient.post(`/api/v1/payment/razorpay/verify`, r);
                            toast.success(`${data.planName} activated`, {
                                description: "Welcome aboard — new limits apply immediately.",
                            });
                            setTimeout(() => router.push("/dashboard"), 800);
                        } catch (err) {
                            console.error(err);
                            toast.error("Payment verification failed", {
                                description: "The charge may be reversed. Contact support if debited.",
                            });
                        } finally {
                            setProcessing(false);
                        }
                    },
                });
            } catch (err: unknown) {
                console.error(err);
                const msg = axios.isAxiosError(err)
                    ? err.response?.data?.error ?? err.message
                    : "Something went wrong";
                toast.error("Couldn't start checkout", { description: msg });
                setProcessing(false);
            }
        },
        [selectedPlan, authedAxios, user, router],
    );

    const handleCrypto = useCallback(async () => {
        if (!selectedPlan) return;
        setProcessing(true);
        try {
            const client = await authedAxios();
            const { data: quote } = await client.get<{
                treasuryAddress: string;
                lamports: string;
                solAmount: number;
                rpcUrl: string;
                planName: string;
            }>(`/api/v1/payment/crypto/quote`, { params: { planSlug: selectedPlan.slug } });

            const { signature, fromAddress } = await payWithPhantom({
                rpcUrl: quote.rpcUrl,
                treasuryAddress: quote.treasuryAddress,
                lamports: BigInt(quote.lamports),
            });
            setPhantomAddress(fromAddress);

            toast.loading("Confirming on-chain…", { id: "crypto-verify" });
            const verifyClient = await authedAxios();
            await verifyClient.post(`/api/v1/payment/crypto/verify`, {
                planSlug: selectedPlan.slug,
                signature,
                fromAddress,
            });
            toast.success(`${quote.planName} activated`, {
                id: "crypto-verify",
                description: `Paid ${quote.solAmount} SOL · tx ${signature.slice(0, 8)}…`,
            });
            setTimeout(() => router.push("/dashboard"), 800);
        } catch (err: unknown) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.error ?? err.message
                : err instanceof Error
                ? err.message
                : "Something went wrong";
            toast.error("Crypto payment failed", { id: "crypto-verify", description: msg });
        } finally {
            setProcessing(false);
        }
    }, [selectedPlan, authedAxios, router]);

    const handleWallet = useCallback(async () => {
        if (!selectedPlan) return;
        setProcessing(true);
        try {
            const client = await authedAxios();
            await client.post(`/api/v1/payment/wallet`, {
                planSlug: selectedPlan.slug,
                currency: walletCurrency,
            });
            toast.success(`${selectedPlan.name} activated`, {
                description: `Charged from your ${walletCurrency} balance.`,
            });
            setTimeout(() => router.push("/dashboard"), 800);
        } catch (err: unknown) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.error ?? err.message
                : "Something went wrong";
            toast.error("Wallet payment failed", { description: msg });
        } finally {
            setProcessing(false);
        }
    }, [selectedPlan, walletCurrency, authedAxios, router]);

    const onPay = useCallback(() => {
        if (processing || !selectedPlan) return;
        if (method === "upi" || method === "card") return handleRazorpay(method);
        if (method === "wallet") return handleWallet();
        return handleCrypto();
    }, [method, processing, selectedPlan, handleRazorpay, handleCrypto, handleWallet]);

    // Does the wallet have enough to cover the selected plan in the chosen currency?
    const walletCanAfford = useMemo(() => {
        if (!wallet || !selectedPlan) return false;
        if (walletCurrency === "INR") return wallet.balanceInr >= selectedPlan.priceInr;
        return BigInt(wallet.balanceLamports) >= BigInt(selectedPlan.priceLamports);
    }, [wallet, selectedPlan, walletCurrency]);

    return (
        <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0A0A0B]">
            <div className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
                <header className="mb-8">
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                        Upgrade your plan
                    </h1>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        Pay with UPI, card, or crypto. Test mode — no real money moves.
                    </p>
                </header>

                {subscription && (
                    <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                        <div>
                            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                                You&apos;re on the <span className="font-semibold">{subscription.plan.name}</span> plan.
                            </p>
                            <p className="mt-0.5 text-xs text-emerald-700/80 dark:text-emerald-300/80">
                                Renews {new Date(subscription.currentPeriodEnd).toLocaleDateString()}.
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
                    {/* Plan picker */}
                    <section>
                        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                            Choose a plan
                        </h2>
                        {loadingPlans ? (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <PlanSkeleton />
                                <PlanSkeleton />
                            </div>
                        ) : plans.length === 0 ? (
                            <EmptyPlans />
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2">
                                {plans.map((p) => (
                                    <PlanCard
                                        key={p.id}
                                        plan={p}
                                        selected={p.slug === selectedPlanSlug}
                                        onSelect={() => setSelectedPlanSlug(p.slug)}
                                    />
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Payment panel */}
                    <aside>
                        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#17171C]">
                            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                Payment method
                            </h2>

                            <div className="mb-5 grid grid-cols-4 gap-2">
                                <MethodTab
                                    active={method === "upi"}
                                    onClick={() => setMethod("upi")}
                                    icon={<Smartphone className="h-4 w-4" />}
                                    label="UPI"
                                />
                                <MethodTab
                                    active={method === "card"}
                                    onClick={() => setMethod("card")}
                                    icon={<CreditCard className="h-4 w-4" />}
                                    label="Card"
                                />
                                <MethodTab
                                    active={method === "crypto"}
                                    onClick={() => setMethod("crypto")}
                                    icon={<Coins className="h-4 w-4" />}
                                    label="Crypto"
                                />
                                <MethodTab
                                    active={method === "wallet"}
                                    onClick={() => setMethod("wallet")}
                                    icon={<Wallet className="h-4 w-4" />}
                                    label="Wallet"
                                />
                            </div>

                            {method === "upi" && (
                                <MethodBody
                                    title="Pay with any UPI app"
                                    subtitle="GPay, PhonePe, Paytm, BHIM — scan or enter your UPI ID in Razorpay's modal."
                                    accent={<IndianRupee className="h-5 w-5" />}
                                />
                            )}
                            {method === "card" && (
                                <MethodBody
                                    title="Credit or debit card"
                                    subtitle="Visa, Mastercard, RuPow, Amex. Secured by Razorpay."
                                    accent={<CreditCard className="h-5 w-5" />}
                                />
                            )}
                            {method === "crypto" && (
                                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E11]">
                                    <div className="flex items-center gap-3">
                                        <Coins className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                                        <div>
                                            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                                                Pay with Phantom · Solana devnet
                                            </p>
                                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                {phantomAddress
                                                    ? `Connected: ${phantomAddress.slice(0, 6)}…${phantomAddress.slice(-4)}`
                                                    : "Get free devnet SOL at faucet.solana.com."}
                                            </p>
                                        </div>
                                    </div>
                                    {!phantomAddress && (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    const addr = await connectPhantom();
                                                    setPhantomAddress(addr);
                                                } catch (err: unknown) {
                                                    toast.error(
                                                        err instanceof Error ? err.message : "Couldn't connect Phantom",
                                                    );
                                                }
                                            }}
                                            className="mt-3 inline-flex h-8 items-center rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#17171C] dark:text-zinc-200 dark:hover:bg-zinc-800"
                                        >
                                            Connect Phantom
                                        </button>
                                    )}
                                </div>
                            )}
                            {method === "wallet" && (
                                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E11]">
                                    <div className="flex items-center gap-3">
                                        <Wallet className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                                                Pay from your wallet balance
                                            </p>
                                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                                Instant · no payment gateway redirect.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-3 grid grid-cols-2 gap-2">
                                        <WalletCurrencyChip
                                            active={walletCurrency === "INR"}
                                            onClick={() => setWalletCurrency("INR")}
                                            label="INR"
                                            value={wallet ? formatInr(wallet.balanceInr) : "—"}
                                        />
                                        <WalletCurrencyChip
                                            active={walletCurrency === "SOL"}
                                            onClick={() => setWalletCurrency("SOL")}
                                            label="SOL"
                                            value={wallet ? formatSol(wallet.balanceLamports) : "—"}
                                        />
                                    </div>

                                    {wallet && !walletCanAfford && selectedPlan && (
                                        <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                            <span>Not enough {walletCurrency} balance to cover this plan.</span>
                                            <Link
                                                href="/wallet"
                                                className="font-medium underline underline-offset-2 hover:no-underline"
                                            >
                                                Top up
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}

                            <Divider />

                            {selectedPlan ? (
                                <dl className="space-y-2 text-sm">
                                    <Row label="Plan" value={selectedPlan.name} />
                                    <Row
                                        label="Amount"
                                        value={
                                            method === "crypto" || (method === "wallet" && walletCurrency === "SOL")
                                                ? formatSol(selectedPlan.priceLamports)
                                                : formatInr(selectedPlan.priceInr)
                                        }
                                        mono
                                    />
                                    <Row label="Billing" value="Monthly" muted />
                                </dl>
                            ) : (
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">Pick a plan to continue.</p>
                            )}

                            <button
                                type="button"
                                onClick={onPay}
                                disabled={
                                    !selectedPlan ||
                                    processing ||
                                    (method === "wallet" && !walletCanAfford)
                                }
                                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                {method === "upi" && (processing ? "Opening UPI…" : "Pay with UPI")}
                                {method === "card" && (processing ? "Opening checkout…" : "Pay with card")}
                                {method === "crypto" && (processing ? "Sending on-chain…" : "Pay with Phantom")}
                                {method === "wallet" && (processing ? "Charging wallet…" : `Pay from ${walletCurrency} balance`)}
                            </button>

                            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-500">
                                By continuing you agree to the terms of service. Test-mode payments do not charge real funds.
                            </p>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}

function PlanCard({
    plan,
    selected,
    onSelect,
}: {
    plan: Plan;
    selected: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className={`group flex flex-col rounded-xl border p-5 text-left transition ${
                selected
                    ? "border-violet-500 bg-violet-50/60 ring-2 ring-violet-200 dark:border-violet-400 dark:bg-violet-500/10 dark:ring-violet-500/30"
                    : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#17171C] dark:hover:border-zinc-700"
            }`}
        >
            <div className="flex items-baseline justify-between">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{plan.name}</h3>
                {selected && (
                    <span className="inline-flex h-5 items-center gap-1 rounded-full bg-violet-600 px-2 text-[10px] font-semibold uppercase tracking-wide text-white">
                        <Check className="h-3 w-3" />
                        Selected
                    </span>
                )}
            </div>
            <div className="mt-2">
                <span className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                    {formatInr(plan.priceInr)}
                </span>
                <span className="ml-1 text-sm text-zinc-500 dark:text-zinc-400">/month</span>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">or {formatSol(plan.priceLamports)} on Solana</p>
            <ul className="mt-4 space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                        <span>{f}</span>
                    </li>
                ))}
            </ul>
        </button>
    );
}

function PlanSkeleton() {
    return (
        <div className="h-56 animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#17171C]" />
    );
}

function EmptyPlans() {
    return (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-[#17171C]">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No paid plans seeded</p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Run <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs dark:bg-zinc-800">bunx prisma db seed</code>{" "}
                from <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs dark:bg-zinc-800">packages/db</code>.
            </p>
        </div>
    );
}

function MethodTab({
    active,
    onClick,
    icon,
    label,
}: {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    label: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-sm font-medium transition ${
                active
                    ? "border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-400/70 dark:bg-violet-500/15 dark:text-violet-200"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E11] dark:text-zinc-300 dark:hover:border-zinc-700"
            }`}
        >
            {icon}
            {label}
        </button>
    );
}

function MethodBody({
    title,
    subtitle,
    accent,
}: {
    title: string;
    subtitle: string;
    accent: React.ReactNode;
}) {
    return (
        <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E11]">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
                {accent}
            </span>
            <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
            </div>
        </div>
    );
}

function Divider() {
    return <div className="my-5 h-px bg-zinc-200 dark:bg-zinc-800" />;
}

function WalletCurrencyChip({
    active,
    onClick,
    label,
    value,
}: {
    active: boolean;
    onClick: () => void;
    label: string;
    value: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex flex-col items-start rounded-md border px-3 py-2 text-left transition ${
                active
                    ? "border-violet-500 bg-white ring-2 ring-violet-200 dark:border-violet-400 dark:bg-[#17171C] dark:ring-violet-500/30"
                    : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-[#17171C] dark:hover:border-zinc-600"
            }`}
        >
            <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {label} balance
            </span>
            <span className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {value}
            </span>
        </button>
    );
}

function Row({
    label,
    value,
    mono,
    muted,
}: {
    label: string;
    value: string;
    mono?: boolean;
    muted?: boolean;
}) {
    return (
        <div className="flex items-center justify-between">
            <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
            <dd
                className={`${mono ? "font-mono tabular-nums" : ""} ${
                    muted ? "text-zinc-500 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-100"
                }`}
            >
                {value}
            </dd>
        </div>
    );
}
