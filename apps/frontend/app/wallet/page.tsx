"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import axios, { AxiosInstance } from "axios";
import { useAuth, useUser } from "@clerk/nextjs";
import { toast } from "sonner";
import {
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    Coins,
    CreditCard,
    ExternalLink,
    IndianRupee,
    Link2Off,
    Loader2,
    Lock,
    ShieldCheck,
    Smartphone,
    Wallet as WalletIcon,
} from "lucide-react";
import { API_BACKEND_URL } from "@/config";
import { openRazorpayCheckout } from "@/lib/payments/razorpay";
import {
    connectPhantom,
    getPhantom,
    payWithPhantom,
    signPhantomLinkMessage,
} from "@/lib/payments/phantom";

type Wallet = {
    id: string;
    balanceInr: number;          // paise
    balanceLamports: string;     // lamports (BigInt as string)
    linkedSolAddress: string | null;
    updatedAt: string;
};

type WalletTx = {
    id: string;
    type: "topup" | "debit" | "refund";
    currency: "INR" | "SOL";
    amount: string;
    balanceAfter: string;
    method: "upi" | "card" | "crypto" | null;
    referenceId: string | null;
    note: string | null;
    createdAt: string;
};

type TopupCurrency = "INR" | "SOL";
type InrMethod = "upi" | "card";

const INR_PRESETS = [10000, 50000, 100000, 500000]; // paise: ₹100, ₹500, ₹1k, ₹5k
const SOL_PRESETS = [0.01, 0.05, 0.1, 0.5];

function formatInr(paise: number | string) {
    const n = typeof paise === "string" ? Number(paise) : paise;
    return `₹${(n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
function formatSol(lamports: string | number) {
    const n = typeof lamports === "string" ? Number(lamports) : lamports;
    return `${(n / 1_000_000_000).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL`;
}
function shortAddr(a: string) {
    return `${a.slice(0, 4)}…${a.slice(-4)}`;
}

export default function WalletPage() {
    const { getToken, isLoaded: authLoaded } = useAuth();
    const { user } = useUser();

    const [wallet, setWallet] = useState<Wallet | null>(null);
    const [txs, setTxs] = useState<WalletTx[]>([]);
    const [loading, setLoading] = useState(true);

    const [currency, setCurrency] = useState<TopupCurrency>("INR");
    const [inrMethod, setInrMethod] = useState<InrMethod>("upi");
    const [amountInput, setAmountInput] = useState<string>("500"); // human INR by default
    const [processing, setProcessing] = useState(false);
    const [linking, setLinking] = useState(false);

    const authedAxios = useCallback(async (): Promise<AxiosInstance> => {
        const token = await getToken();
        return axios.create({
            baseURL: API_BACKEND_URL,
            headers: token ? { Authorization: token } : {},
        });
    }, [getToken]);

    const refresh = useCallback(async () => {
        const client = await authedAxios();
        const [wRes, tRes] = await Promise.all([
            client.get<{ wallet: Wallet }>(`/api/v1/wallet`),
            client.get<{ transactions: WalletTx[] }>(`/api/v1/wallet/transactions`),
        ]);
        setWallet(wRes.data.wallet);
        setTxs(tRes.data.transactions);
    }, [authedAxios]);

    useEffect(() => {
        if (!authLoaded) return;
        (async () => {
            try {
                await refresh();
            } catch (err) {
                console.error(err);
                toast.error("Couldn't load wallet", {
                    description: "Make sure the API is running.",
                });
            } finally {
                setLoading(false);
            }
        })();
    }, [authLoaded, refresh]);

    // --- Amount handling ---------------------------------------------------
    // INR input is in rupees (user-friendly). SOL input is in SOL (decimal).
    // Convert to the smallest unit only when we hit the API.
    const parsedAmount = useMemo(() => {
        const n = Number(amountInput);
        if (!Number.isFinite(n) || n <= 0) return null;
        if (currency === "INR") return Math.round(n * 100); // paise
        return Math.round(n * 1_000_000_000); // lamports
    }, [amountInput, currency]);

    // --- Top-up handlers ---------------------------------------------------
    const handleInrTopup = useCallback(async () => {
        if (!parsedAmount || parsedAmount < 100) {
            toast.error("Amount must be at least ₹1");
            return;
        }
        setProcessing(true);
        try {
            const client = await authedAxios();
            const { data } = await client.post<{
                orderId: string;
                amount: number;
                currency: string;
                keyId: string;
            }>(`/api/v1/wallet/topup/razorpay/order`, {
                amountInr: parsedAmount,
                method: inrMethod,
            });

            if (!data.keyId) {
                toast.error("Razorpay not configured");
                setProcessing(false);
                return;
            }

            await openRazorpayCheckout({
                keyId: data.keyId,
                orderId: data.orderId,
                amount: data.amount,
                currency: data.currency,
                name: "UptimeGuard",
                description: `Wallet top-up · ${formatInr(data.amount)} · ${inrMethod.toUpperCase()}`,
                method: inrMethod,
                prefillEmail: user?.primaryEmailAddress?.emailAddress,
                onDismiss: () => setProcessing(false),
                onFailure: (err) => {
                    setProcessing(false);
                    toast.error("Top-up failed", {
                        description: err.description ?? err.reason ?? "The bank declined the transaction.",
                    });
                },
                onSuccess: async (r) => {
                    try {
                        const verifyClient = await authedAxios();
                        await verifyClient.post(`/api/v1/wallet/topup/razorpay/verify`, {
                            ...r,
                            amountInr: parsedAmount,
                        });
                        toast.success("Wallet topped up", {
                            description: `${formatInr(data.amount)} added to your INR balance.`,
                        });
                        await refresh();
                    } catch (err) {
                        console.error(err);
                        toast.error("Verification failed", {
                            description: "If debited, balance will reconcile on retry.",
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
            toast.error("Couldn't start top-up", { description: msg });
            setProcessing(false);
        }
    }, [parsedAmount, inrMethod, authedAxios, user, refresh]);

    const handleSolTopup = useCallback(async () => {
        if (!parsedAmount || parsedAmount < 10_000) {
            toast.error("Amount must be at least 0.00001 SOL");
            return;
        }
        setProcessing(true);
        try {
            const client = await authedAxios();
            const { data: quote } = await client.get<{
                treasuryAddress: string;
                rpcUrl: string;
            }>(`/api/v1/wallet/topup/crypto/quote`);

            const { signature, fromAddress } = await payWithPhantom({
                rpcUrl: quote.rpcUrl,
                treasuryAddress: quote.treasuryAddress,
                lamports: BigInt(parsedAmount),
            });

            toast.loading("Confirming on-chain…", { id: "wallet-crypto" });
            const verifyClient = await authedAxios();
            await verifyClient.post(`/api/v1/wallet/topup/crypto/verify`, {
                signature,
                fromAddress,
            });
            toast.success("Wallet topped up", {
                id: "wallet-crypto",
                description: `${formatSol(parsedAmount)} added · tx ${signature.slice(0, 8)}…`,
            });
            await refresh();
        } catch (err: unknown) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.error ?? err.message
                : err instanceof Error
                ? err.message
                : "Something went wrong";
            toast.error("Crypto top-up failed", { id: "wallet-crypto", description: msg });
        } finally {
            setProcessing(false);
        }
    }, [parsedAmount, authedAxios, refresh]);

    // --- Link / unlink Phantom --------------------------------------------
    const handleLinkPhantom = useCallback(async () => {
        if (!user) return;
        setLinking(true);
        try {
            // Ensure an active connection so signMessage has a pubkey.
            if (!getPhantom()?.publicKey) await connectPhantom();
            const { publicKey, signature, message } = await signPhantomLinkMessage(user.id);
            const client = await authedAxios();
            const { data } = await client.post<{ wallet: Wallet }>(
                `/api/v1/wallet/link-phantom`,
                { publicKey, signature, message },
            );
            setWallet(data.wallet);
            toast.success("Wallet authorized", { description: shortAddr(publicKey) });
        } catch (err: unknown) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.error ?? err.message
                : err instanceof Error
                ? err.message
                : "Couldn't authorize wallet";
            toast.error("Link failed", { description: msg });
        } finally {
            setLinking(false);
        }
    }, [user, authedAxios]);

    const handleUnlinkPhantom = useCallback(async () => {
        setLinking(true);
        try {
            const client = await authedAxios();
            const { data } = await client.post<{ wallet: Wallet }>(`/api/v1/wallet/unlink-phantom`);
            setWallet(data.wallet);
            toast.success("Wallet disconnected");
        } catch (err) {
            console.error(err);
            toast.error("Couldn't unlink");
        } finally {
            setLinking(false);
        }
    }, [authedAxios]);

    const onTopup = useCallback(() => {
        if (processing) return;
        return currency === "INR" ? handleInrTopup() : handleSolTopup();
    }, [processing, currency, handleInrTopup, handleSolTopup]);

    return (
        <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0A0A0B]">
            <div className="mx-auto w-full max-w-6xl px-6 py-10 lg:px-10">
                <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                            Wallet
                        </h1>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                            Top up a balance once, then spend it on plans without re-entering payment details.
                        </p>
                    </div>
                </header>

                {/* Balance cards */}
                <div className="mb-8 grid gap-4 sm:grid-cols-2">
                    <BalanceCard
                        title="INR balance"
                        value={wallet ? formatInr(wallet.balanceInr) : "—"}
                        sub={
                            wallet?.linkedSolAddress
                                ? "Top up via UPI or card"
                                : "Authorize wallet to top up"
                        }
                        icon={<IndianRupee className="h-5 w-5" />}
                        accent="emerald"
                        loading={loading}
                    />
                    <BalanceCard
                        title="SOL balance"
                        value={wallet ? formatSol(wallet.balanceLamports) : "—"}
                        sub={
                            wallet?.linkedSolAddress
                                ? `Linked ${shortAddr(wallet.linkedSolAddress)}`
                                : "Authorize wallet to top up"
                        }
                        icon={<Coins className="h-5 w-5" />}
                        accent="violet"
                        loading={loading}
                    />
                </div>

                <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
                    {/* Top-up panel — gated behind wallet authorization */}
                    <section>
                        {!loading && !wallet?.linkedSolAddress ? (
                            <AuthorizeHero onAuthorize={handleLinkPhantom} linking={linking} />
                        ) : (
                        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#17171C]">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                    Add funds
                                </h2>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    Wallet authorized
                                </span>
                            </div>

                            {/* Currency toggle */}
                            <div className="mb-5 grid grid-cols-2 gap-2">
                                <CurrencyTab
                                    active={currency === "INR"}
                                    onClick={() => {
                                        setCurrency("INR");
                                        setAmountInput("500");
                                    }}
                                    icon={<IndianRupee className="h-4 w-4" />}
                                    label="INR"
                                    sub="UPI / Card"
                                />
                                <CurrencyTab
                                    active={currency === "SOL"}
                                    onClick={() => {
                                        setCurrency("SOL");
                                        setAmountInput("0.05");
                                    }}
                                    icon={<Coins className="h-4 w-4" />}
                                    label="SOL"
                                    sub="Solana devnet"
                                />
                            </div>

                            {/* Method picker (INR only) */}
                            {currency === "INR" && (
                                <div className="mb-5 grid grid-cols-2 gap-2">
                                    <MethodTab
                                        active={inrMethod === "upi"}
                                        onClick={() => setInrMethod("upi")}
                                        icon={<Smartphone className="h-4 w-4" />}
                                        label="UPI"
                                    />
                                    <MethodTab
                                        active={inrMethod === "card"}
                                        onClick={() => setInrMethod("card")}
                                        icon={<CreditCard className="h-4 w-4" />}
                                        label="Card"
                                    />
                                </div>
                            )}

                            {/* Amount field */}
                            <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                Amount
                            </label>
                            <div className="relative">
                                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-zinc-500 dark:text-zinc-500">
                                    {currency === "INR" ? "₹" : "◎"}
                                </span>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    value={amountInput}
                                    onChange={(e) => setAmountInput(e.target.value)}
                                    step={currency === "INR" ? "1" : "0.001"}
                                    min={currency === "INR" ? "1" : "0.00001"}
                                    className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-8 pr-3 text-base font-semibold tabular-nums text-zinc-900 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-700 dark:bg-[#0E0E11] dark:text-zinc-100"
                                    placeholder={currency === "INR" ? "500" : "0.05"}
                                />
                            </div>

                            {/* Presets */}
                            <div className="mt-3 flex flex-wrap gap-2">
                                {(currency === "INR" ? INR_PRESETS : SOL_PRESETS).map((v) => {
                                    const label =
                                        currency === "INR"
                                            ? `₹${(v / 100).toLocaleString("en-IN")}`
                                            : `${v} SOL`;
                                    const display =
                                        currency === "INR" ? String(v / 100) : String(v);
                                    return (
                                        <button
                                            key={v}
                                            type="button"
                                            onClick={() => setAmountInput(display)}
                                            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#0E0E11] dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>

                            {currency === "SOL" && !wallet?.linkedSolAddress && (
                                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                    Authorizing your wallet isn&apos;t required to top up, but doing so
                                    proves ownership of the sending address for your records.
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={onTopup}
                                disabled={!parsedAmount || processing}
                                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                {currency === "INR"
                                    ? processing
                                        ? "Opening checkout…"
                                        : `Add ${parsedAmount ? formatInr(parsedAmount) : "funds"}`
                                    : processing
                                    ? "Sending on-chain…"
                                    : `Add ${parsedAmount ? formatSol(parsedAmount) : "funds"}`}
                            </button>

                            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-500">
                                Test mode — no real funds move. Crypto top-ups use Solana devnet.
                            </p>
                        </div>
                        )}
                    </section>

                    {/* Linked-wallet sidebar (only meaningful once authorized) */}
                    <aside>
                        {wallet?.linkedSolAddress ? (
                            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#17171C]">
                                <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                    Linked wallet
                                </h2>
                                <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-500">
                                    Signature-verified wallet address on file.
                                </p>
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-emerald-800 dark:text-emerald-100">
                                                {wallet.linkedSolAddress}
                                            </p>
                                            <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80">
                                                Signature verified
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <a
                                            href={`https://explorer.solana.com/address/${wallet.linkedSolAddress}?cluster=devnet`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#0E0E11] dark:text-zinc-300 dark:hover:bg-zinc-800"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            View on explorer
                                        </a>
                                        <button
                                            type="button"
                                            onClick={handleUnlinkPhantom}
                                            disabled={linking}
                                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#0E0E11] dark:text-rose-400 dark:hover:bg-rose-500/10"
                                        >
                                            <Link2Off className="h-3.5 w-3.5" />
                                            Unlink
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <AuthorizePerks />
                        )}
                    </aside>
                </div>

                {/* Transaction history */}
                <section className="mt-8">
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        Recent activity
                    </h2>
                    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#17171C]">
                        {loading ? (
                            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {[0, 1, 2].map((i) => (
                                    <div key={i} className="h-16 animate-pulse bg-transparent" />
                                ))}
                            </div>
                        ) : txs.length === 0 ? (
                            <div className="p-8 text-center">
                                <WalletIcon className="mx-auto mb-2 h-6 w-6 text-zinc-400 dark:text-zinc-600" />
                                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                    No activity yet
                                </p>
                                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">
                                    Top-ups and plan charges will appear here.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                {txs.map((t) => (
                                    <TxRow key={t.id} tx={t} />
                                ))}
                            </ul>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}

function BalanceCard({
    title,
    value,
    sub,
    icon,
    accent,
    loading,
}: {
    title: string;
    value: string;
    sub: string;
    icon: React.ReactNode;
    accent: "emerald" | "violet";
    loading?: boolean;
}) {
    const accentBg =
        accent === "emerald"
            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
            : "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300";

    return (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#17171C]">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${accentBg}`}>
                        {icon}
                    </span>
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{title}</p>
                </div>
            </div>
            <p
                className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-50 ${
                    loading ? "opacity-40" : ""
                }`}
            >
                {value}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">{sub}</p>
        </div>
    );
}

function CurrencyTab({
    active,
    onClick,
    icon,
    label,
    sub,
}: {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    label: string;
    sub: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex h-14 flex-col items-start justify-center rounded-lg border px-3 text-left transition ${
                active
                    ? "border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-400/70 dark:bg-violet-500/15 dark:text-violet-200"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E11] dark:text-zinc-300 dark:hover:border-zinc-700"
            }`}
        >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
                {icon}
                {label}
            </span>
            <span className="text-[11px] opacity-70">{sub}</span>
        </button>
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
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-200 dark:bg-zinc-200 dark:text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E11] dark:text-zinc-300 dark:hover:border-zinc-700"
            }`}
        >
            {icon}
            {label}
        </button>
    );
}

function TxRow({ tx }: { tx: WalletTx }) {
    const isCredit = tx.type === "topup" || tx.type === "refund";
    const sign = isCredit ? "+" : "−";
    const amount =
        tx.currency === "INR"
            ? formatInr(tx.amount)
            : formatSol(tx.amount);

    return (
        <li className="flex items-center gap-4 px-4 py-3">
            <span
                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${
                    isCredit
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"
                }`}
            >
                {isCredit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {tx.note ?? labelFor(tx)}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">
                    {new Date(tx.createdAt).toLocaleString()} · {tx.currency}
                    {tx.method ? ` · ${tx.method.toUpperCase()}` : ""}
                </p>
            </div>
            <p
                className={`flex-shrink-0 text-sm font-semibold tabular-nums ${
                    isCredit
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-zinc-900 dark:text-zinc-100"
                }`}
            >
                {sign} {amount}
            </p>
        </li>
    );
}

function labelFor(tx: WalletTx) {
    if (tx.type === "topup") return `Wallet top-up (${tx.currency})`;
    if (tx.type === "debit") return `Plan charge (${tx.currency})`;
    return `Refund (${tx.currency})`;
}

// Hero CTA shown instead of the top-up form when the wallet is not yet authorized.
// Clicking it triggers the wallet's sign-in prompt; on success the form takes its place.
function AuthorizeHero({
    onAuthorize,
    linking,
}: {
    onAuthorize: () => void;
    linking: boolean;
}) {
    return (
        <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-[#17171C]">
            {/* Subtle radial accent */}
            <div
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-violet-200/60 to-fuchsia-200/40 blur-3xl dark:from-violet-500/20 dark:to-fuchsia-500/10"
            />

            <div className="relative flex flex-col items-center text-center">
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 text-violet-600 shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_4px_16px_-8px_rgba(124,58,237,0.4)] dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                    <Lock className="h-6 w-6" />
                </span>

                <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                    Authorize your wallet to continue
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                    Sign a one-time message with your wallet to prove ownership.
                    Your keys never leave your wallet — we never see or store them.
                </p>

                <button
                    type="button"
                    onClick={onAuthorize}
                    disabled={linking}
                    className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-violet-600 px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_6px_20px_-8px_rgba(124,58,237,0.6)] transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {linking ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Waiting for wallet…
                        </>
                    ) : (
                        <>
                            <ShieldCheck className="h-4 w-4" />
                            Authorize wallet
                        </>
                    )}
                </button>

                {/* What authorization unlocks */}
                <ul className="mt-6 grid w-full max-w-md gap-2 text-left text-xs text-zinc-600 dark:text-zinc-400 sm:grid-cols-2">
                    <PerkLine text="Top up INR via UPI or card" />
                    <PerkLine text="Top up SOL on Solana devnet" />
                    <PerkLine text="Pay for plans from your balance" />
                    <PerkLine text="One ledger, one place to reconcile" />
                </ul>
            </div>
        </div>
    );
}

function PerkLine({ text }: { text: string }) {
    return (
        <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-500" />
            <span>{text}</span>
        </li>
    );
}

// Quiet sidebar card shown pre-authorization — complements the hero CTA on the left.
function AuthorizePerks() {
    return (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-5 dark:border-zinc-700 dark:bg-[#17171C]">
            <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Why authorize?
            </h2>
            <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-500">
                A signed message proves you control the wallet address. No transaction,
                no gas — just a signature.
            </p>
            <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                <PerkLine text="Private key never leaves your wallet" />
                <PerkLine text="Verified server-side with ed25519" />
                <PerkLine text="Expires in 10 minutes for safety" />
            </ul>
        </div>
    );
}
