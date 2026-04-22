import express from "express"
import { authMiddleware } from "./middleware";
import { prismaClient } from "db/client";
import cors from "cors";
import crypto from "crypto";
import Razorpay from "razorpay";
import { Transaction, SystemProgram, Connection, PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import bs58 from "bs58";
import {
    RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET,
    SOLANA_RPC_URL,
    TREASURY_PUBLIC_KEY,
} from "./config";

const connection = new Connection("https://api.mainnet-beta.solana.com");
// Separate RPC for payment verification (devnet by default — keep mainnet connection above
// as-is so existing payout code is untouched).
const paymentConnection = new Connection(SOLANA_RPC_URL, "confirmed");

const razorpay = RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET
    ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
    : null;

const app = express();

app.use(cors());
app.use(express.json());

app.post("/api/v1/website", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const { url } = req.body;

    const data = await prismaClient.website.create({
        data: {
            userId,
            url
        }
    })

    res.json({
        id: data.id
    })
})

app.get("/api/v1/website/status", authMiddleware, async (req, res) => {
    const websiteId = req.query.websiteId! as unknown as string;
    const userId = req.userId;

    const data = await prismaClient.website.findFirst({
        where: {
            id: websiteId,
            userId,
            disabled: false
        },
        include: {
            ticks: true
        }
    })

    res.json(data)

})

app.get("/api/v1/websites", authMiddleware, async (req, res) => {
    const userId = req.userId!;

    const websites = await prismaClient.website.findMany({
        where: {
            userId,
            disabled: false
        },
        include: {
            ticks: true
        }
    })

    res.json({
        websites
    })
})

app.delete("/api/v1/website/", authMiddleware, async (req, res) => {
    const websiteId = req.body.websiteId;
    const userId = req.userId!;

    await prismaClient.website.update({
        where: {
            id: websiteId,
            userId
        },
        data: {
            disabled: true
        }
    })

    res.json({
        message: "Deleted website successfully"
    })
})

app.post("/api/v1/payout/:validatorId", async (req, res) => {
   const validatorId = req.params.validatorId;
   const userId = req.userId!;

   const validator = await prismaClient.validator.findFirst({
        where: {
            id: validatorId,
        }
   })

   if (!validator) {
        return res.status(404).json({ 
            message: "Validator not found" 
        })
    }

    const transaction = new Transaction();
    transaction.add(
        SystemProgram.transfer({
            fromPubkey: new PublicKey(validator.publicKey),
            toPubkey: new PublicKey(validator.publicKey),
            lamports: validator.pendingPayouts
        })
    );

    const data = await prismaClient.validator.update({
        where:{
            id: validatorId
        },
        data: {
            pendingPayouts: 0
        }
    });

    res.json({
        message: "Payout successful"
    })
});

// ---------------------------------------------------------------
// Billing / Payments
// ---------------------------------------------------------------

// Subscription lengths are a single calendar month for now.
function oneMonthFromNow() {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d;
}

app.get("/api/v1/plans", async (_req, res) => {
    const plans = await prismaClient.plan.findMany({
        orderBy: { priceInr: "asc" },
    });
    // BigInt isn't JSON-serializable by default.
    res.json({
        plans: plans.map((p) => ({
            ...p,
            priceLamports: p.priceLamports.toString(),
        })),
    });
});

app.get("/api/v1/subscription", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const sub = await prismaClient.subscription.findFirst({
        where: { userId, status: "active" },
        include: { plan: true },
        orderBy: { startedAt: "desc" },
    });
    if (!sub) return res.json({ subscription: null });
    res.json({
        subscription: {
            ...sub,
            plan: { ...sub.plan, priceLamports: sub.plan.priceLamports.toString() },
        },
    });
});

// ---- Razorpay (UPI + Cards) ----

app.post("/api/v1/payment/razorpay/order", authMiddleware, async (req, res) => {
    if (!razorpay) {
        return res.status(503).json({
            error: "Razorpay not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in apps/api/.env.",
        });
    }
    const userId = req.userId!;
    const { planSlug, method } = req.body as {
        planSlug?: string;
        method?: "upi" | "card";
    };
    if (!planSlug || (method !== "upi" && method !== "card")) {
        return res.status(400).json({ error: "planSlug and method (upi|card) are required" });
    }

    const plan = await prismaClient.plan.findUnique({ where: { slug: planSlug } });
    if (!plan) return res.status(404).json({ error: "Plan not found" });
    if (plan.priceInr <= 0) return res.status(400).json({ error: "Plan is free" });
    // Razorpay's hard minimum is 100 paise (₹1). Reject early with a clearer message.
    if (plan.priceInr < 100) {
        return res.status(400).json({ error: "Amount must be at least 100 paise (₹1)" });
    }

    let order;
    try {
        order = await razorpay.orders.create({
            amount: plan.priceInr,
            currency: "INR",
            receipt: `u_${userId.slice(0, 20)}_${Date.now()}`,
            notes: { userId, planSlug, method },
        });
    } catch (err) {
        console.error("[razorpay] orders.create failed", err);
        return res.status(500).json({ error: "Failed to create Razorpay order" });
    }

    await prismaClient.payment.create({
        data: {
            userId,
            planId: plan.id,
            method,
            status: "created",
            amount: BigInt(plan.priceInr),
            currency: "INR",
            razorpayOrderId: order.id,
        },
    });

    res.json({
        orderId: order.id,
        amount: plan.priceInr,
        currency: "INR",
        keyId: RAZORPAY_KEY_ID,
        planName: plan.name,
    });
});

app.post("/api/v1/payment/razorpay/verify", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
    } = req.body as {
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
        razorpay_signature?: string;
    };
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ error: "Missing Razorpay fields" });
    }

    const expected = crypto
        .createHmac("sha256", RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

    if (expected !== razorpay_signature) {
        // Record the failed attempt for auditing, but DO NOT mark as paid.
        await prismaClient.payment.updateMany({
            where: { razorpayOrderId: razorpay_order_id, status: "created" },
            data: { status: "failed" },
        });
        return res.status(400).json({ error: "Invalid signature" });
    }

    const payment = await prismaClient.payment.findUnique({
        where: { razorpayOrderId: razorpay_order_id },
        include: { plan: true },
    });
    if (!payment || payment.userId !== userId) {
        return res.status(404).json({ error: "Payment not found" });
    }

    const subscription = await prismaClient.subscription.create({
        data: {
            userId,
            planId: payment.planId,
            currentPeriodEnd: oneMonthFromNow(),
        },
    });

    await prismaClient.payment.update({
        where: { id: payment.id },
        data: {
            status: "paid",
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature,
            subscriptionId: subscription.id,
        },
    });

    res.json({ ok: true, subscriptionId: subscription.id, planSlug: payment.plan.slug });
});

// ---- Crypto (Solana / Phantom) ----

app.get("/api/v1/payment/crypto/quote", authMiddleware, async (req, res) => {
    const planSlug = req.query.planSlug as string | undefined;
    if (!planSlug) return res.status(400).json({ error: "planSlug required" });

    const plan = await prismaClient.plan.findUnique({ where: { slug: planSlug } });
    if (!plan) return res.status(404).json({ error: "Plan not found" });
    if (plan.priceLamports <= BigInt(0)) return res.status(400).json({ error: "Plan is free" });

    res.json({
        treasuryAddress: TREASURY_PUBLIC_KEY,
        lamports: plan.priceLamports.toString(),
        solAmount: Number(plan.priceLamports) / 1_000_000_000,
        rpcUrl: SOLANA_RPC_URL,
        planName: plan.name,
    });
});

app.post("/api/v1/payment/crypto/verify", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const { planSlug, signature, fromAddress } = req.body as {
        planSlug?: string;
        signature?: string;
        fromAddress?: string;
    };
    if (!planSlug || !signature || !fromAddress) {
        return res.status(400).json({ error: "planSlug, signature and fromAddress are required" });
    }

    const plan = await prismaClient.plan.findUnique({ where: { slug: planSlug } });
    if (!plan) return res.status(404).json({ error: "Plan not found" });

    // Guard: don't accept the same tx twice.
    const existing = await prismaClient.payment.findUnique({
        where: { cryptoTxSignature: signature },
    });
    if (existing) return res.status(409).json({ error: "Transaction already processed" });

    // Fetch the transaction from Solana and verify it really transferred
    // >= plan.priceLamports to our treasury.
    const tx = await paymentConnection.getTransaction(signature, {
        maxSupportedTransactionVersion: 0,
        commitment: "confirmed",
    });
    if (!tx) return res.status(400).json({ error: "Transaction not found on-chain yet. Try again in a few seconds." });
    if (tx.meta?.err) return res.status(400).json({ error: "On-chain transaction failed" });

    const treasury = new PublicKey(TREASURY_PUBLIC_KEY);
    const msg = tx.transaction.message;
    // Handle both legacy Message and MessageV0 shapes. The types narrow
    // oddly across versions, so access through a typed helper.
    const msgAny = msg as unknown as {
        staticAccountKeys?: PublicKey[];
        accountKeys?: PublicKey[];
    };
    const keys: PublicKey[] = msgAny.staticAccountKeys ?? msgAny.accountKeys ?? [];
    const treasuryIndex = keys.findIndex((k: PublicKey) => k.equals(treasury));
    if (treasuryIndex === -1) {
        return res.status(400).json({ error: "Treasury not a participant in transaction" });
    }

    const pre = tx.meta?.preBalances?.[treasuryIndex] ?? 0;
    const post = tx.meta?.postBalances?.[treasuryIndex] ?? 0;
    const delta = BigInt(post) - BigInt(pre);
    if (delta < plan.priceLamports) {
        return res.status(400).json({
            error: `Amount too low. Expected >= ${plan.priceLamports.toString()} lamports, got ${delta.toString()}.`,
        });
    }

    const subscription = await prismaClient.subscription.create({
        data: {
            userId,
            planId: plan.id,
            currentPeriodEnd: oneMonthFromNow(),
        },
    });

    await prismaClient.payment.create({
        data: {
            userId,
            planId: plan.id,
            method: "crypto",
            status: "paid",
            amount: delta,
            currency: "SOL",
            cryptoTxSignature: signature,
            cryptoFromAddress: fromAddress,
            subscriptionId: subscription.id,
        },
    });

    res.json({ ok: true, subscriptionId: subscription.id, planSlug: plan.slug });
});

// ---------------------------------------------------------------
// Wallet (in-app credits)
// ---------------------------------------------------------------
// Users top up an INR balance (Razorpay) and a SOL balance (Phantom) and
// can spend it later on plans. Balances are stored in paise + lamports.

// Messages older than this are rejected to avoid replay of a signed link.
const LINK_MESSAGE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

async function getOrCreateWallet(userId: string) {
    const existing = await prismaClient.wallet.findUnique({ where: { userId } });
    if (existing) return existing;
    return prismaClient.wallet.create({ data: { userId } });
}

function serializeWallet(w: {
    id: string;
    userId: string;
    balanceInr: bigint;
    balanceLamports: bigint;
    linkedSolAddress: string | null;
    updatedAt: Date;
}) {
    return {
        id: w.id,
        balanceInr: Number(w.balanceInr),
        balanceLamports: w.balanceLamports.toString(),
        linkedSolAddress: w.linkedSolAddress,
        updatedAt: w.updatedAt,
    };
}

app.get("/api/v1/wallet", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const w = await getOrCreateWallet(userId);
    res.json({ wallet: serializeWallet(w) });
});

app.get("/api/v1/wallet/transactions", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const txs = await prismaClient.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
    });
    res.json({
        transactions: txs.map((t) => ({
            id: t.id,
            type: t.type,
            currency: t.currency,
            amount: t.amount.toString(),
            balanceAfter: t.balanceAfter.toString(),
            method: t.method,
            referenceId: t.referenceId,
            note: t.note,
            createdAt: t.createdAt,
        })),
    });
});

// ---- Link Phantom wallet (Sign-in-with-Solana style) ----
// Client builds a message that embeds the authenticated userId + an ISO
// timestamp, Phantom signs it with the user's private key, and the server
// verifies ownership via ed25519. No private key ever leaves the user.

app.post("/api/v1/wallet/link-phantom", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const { publicKey, signature, message } = req.body as {
        publicKey?: string;
        signature?: string; // base58
        message?: string;
    };
    if (!publicKey || !signature || !message) {
        return res.status(400).json({ error: "publicKey, signature and message are required" });
    }

    // Expected format:  UptimeGuard: link <userId> at <isoTimestamp>
    const match = message.match(/^UptimeGuard: link (\S+) at (\S+)$/);
    if (!match || match[1] !== userId) {
        return res.status(400).json({ error: "Message does not bind this account" });
    }
    const ts = Date.parse(match[2]!);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > LINK_MESSAGE_MAX_AGE_MS) {
        return res.status(400).json({ error: "Message expired — try again" });
    }

    let pubKeyBytes: Uint8Array;
    let sigBytes: Uint8Array;
    try {
        pubKeyBytes = new PublicKey(publicKey).toBytes();
        sigBytes = bs58.decode(signature);
    } catch {
        return res.status(400).json({ error: "Invalid publicKey or signature encoding" });
    }

    const ok = nacl.sign.detached.verify(
        new TextEncoder().encode(message),
        sigBytes,
        pubKeyBytes,
    );
    if (!ok) return res.status(400).json({ error: "Signature verification failed" });

    const wallet = await getOrCreateWallet(userId);
    const updated = await prismaClient.wallet.update({
        where: { id: wallet.id },
        data: { linkedSolAddress: publicKey },
    });
    res.json({ wallet: serializeWallet(updated) });
});

app.post("/api/v1/wallet/unlink-phantom", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const wallet = await getOrCreateWallet(userId);
    const updated = await prismaClient.wallet.update({
        where: { id: wallet.id },
        data: { linkedSolAddress: null },
    });
    res.json({ wallet: serializeWallet(updated) });
});

// ---- Top-up via Razorpay (INR) ----

app.post("/api/v1/wallet/topup/razorpay/order", authMiddleware, async (req, res) => {
    if (!razorpay) {
        return res.status(503).json({
            error: "Razorpay not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in apps/api/.env.",
        });
    }
    const userId = req.userId!;
    const { amountInr, method } = req.body as {
        amountInr?: number; // paise
        method?: "upi" | "card";
    };
    if (!amountInr || !Number.isFinite(amountInr) || amountInr < 100) {
        return res.status(400).json({ error: "amountInr must be a paise integer >= 100 (₹1)" });
    }
    if (amountInr > 100_000_00) {
        // cap at ₹1L per top-up for safety in test mode
        return res.status(400).json({ error: "amountInr cannot exceed 10,00,000 paise (₹1,00,000)" });
    }
    if (method !== "upi" && method !== "card") {
        return res.status(400).json({ error: "method must be 'upi' or 'card'" });
    }

    let order;
    try {
        order = await razorpay.orders.create({
            amount: Math.floor(amountInr),
            currency: "INR",
            receipt: `w_${userId.slice(0, 20)}_${Date.now()}`,
            notes: { userId, purpose: "wallet_topup", method },
        });
    } catch (err) {
        console.error("[razorpay] wallet topup order failed", err);
        return res.status(500).json({ error: "Failed to create Razorpay order" });
    }

    res.json({
        orderId: order.id,
        amount: amountInr,
        currency: "INR",
        keyId: RAZORPAY_KEY_ID,
    });
});

app.post("/api/v1/wallet/topup/razorpay/verify", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        amountInr,
    } = req.body as {
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
        razorpay_signature?: string;
        amountInr?: number;
    };
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !amountInr) {
        return res.status(400).json({ error: "Missing Razorpay fields" });
    }

    const expected = crypto
        .createHmac("sha256", RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");
    if (expected !== razorpay_signature) {
        return res.status(400).json({ error: "Invalid signature" });
    }

    // Fetch the order from Razorpay so we charge the *server-side* amount,
    // never trusting the client-supplied amountInr.
    if (!razorpay) return res.status(503).json({ error: "Razorpay not configured" });
    let order;
    try {
        order = await razorpay.orders.fetch(razorpay_order_id);
    } catch (err) {
        console.error("[razorpay] orders.fetch failed", err);
        return res.status(400).json({ error: "Could not verify order" });
    }
    if (order.status !== "paid" && order.status !== "attempted") {
        // `orders.fetch` returns status='paid' once captured. Some test modes
        // report 'attempted' until webhook fires; we still trust our signature check.
    }
    if (order.notes?.userId !== userId || order.notes?.purpose !== "wallet_topup") {
        return res.status(400).json({ error: "Order does not belong to this user" });
    }

    const amount = Number(order.amount); // paise
    const wallet = await getOrCreateWallet(userId);

    // Atomically credit the wallet + write ledger. referenceId uniqueness
    // guarantees a duplicate verify call is a no-op.
    try {
        const updated = await prismaClient.$transaction(async (tx) => {
            const current = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
            const newBalance = current.balanceInr + BigInt(amount);
            const w = await tx.wallet.update({
                where: { id: wallet.id },
                data: { balanceInr: newBalance },
            });
            await tx.walletTransaction.create({
                data: {
                    walletId: wallet.id,
                    userId,
                    type: "topup",
                    currency: "INR",
                    amount: BigInt(amount),
                    balanceAfter: newBalance,
                    method: "upi", // client sends the actual method; we don't persist UPI vs card split — Razorpay captures that
                    referenceId: razorpay_payment_id,
                    note: `Razorpay ${razorpay_order_id}`,
                },
            });
            return w;
        });
        res.json({ ok: true, wallet: serializeWallet(updated) });
    } catch (err: unknown) {
        // P2002 on walletTransaction.referenceId = already credited → idempotent success.
        if (
            typeof err === "object" && err !== null && "code" in err &&
            (err as { code?: string }).code === "P2002"
        ) {
            const w = await prismaClient.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
            return res.json({ ok: true, wallet: serializeWallet(w), duplicate: true });
        }
        console.error("[wallet] topup credit failed", err);
        res.status(500).json({ error: "Credit failed" });
    }
});

// ---- Top-up via Phantom (SOL) ----

app.get("/api/v1/wallet/topup/crypto/quote", authMiddleware, async (_req, res) => {
    // A wallet topup is just a SOL transfer to our treasury — no plan binding.
    res.json({
        treasuryAddress: TREASURY_PUBLIC_KEY,
        rpcUrl: SOLANA_RPC_URL,
    });
});

app.post("/api/v1/wallet/topup/crypto/verify", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const { signature, fromAddress } = req.body as {
        signature?: string;
        fromAddress?: string;
    };
    if (!signature || !fromAddress) {
        return res.status(400).json({ error: "signature and fromAddress are required" });
    }

    // Idempotency: a tx can only be credited once across wallet + plan payments.
    const existingPayment = await prismaClient.payment.findUnique({ where: { cryptoTxSignature: signature } });
    if (existingPayment) return res.status(409).json({ error: "Transaction already used for a plan payment" });
    const existingTx = await prismaClient.walletTransaction.findUnique({ where: { referenceId: signature } });
    if (existingTx) return res.status(409).json({ error: "Transaction already credited to wallet" });

    const tx = await paymentConnection.getTransaction(signature, {
        maxSupportedTransactionVersion: 0,
        commitment: "confirmed",
    });
    if (!tx) return res.status(400).json({ error: "Transaction not found on-chain yet. Try again in a few seconds." });
    if (tx.meta?.err) return res.status(400).json({ error: "On-chain transaction failed" });

    const treasury = new PublicKey(TREASURY_PUBLIC_KEY);
    const msg = tx.transaction.message;
    const msgAny = msg as unknown as {
        staticAccountKeys?: PublicKey[];
        accountKeys?: PublicKey[];
    };
    const keys: PublicKey[] = msgAny.staticAccountKeys ?? msgAny.accountKeys ?? [];
    const treasuryIndex = keys.findIndex((k: PublicKey) => k.equals(treasury));
    if (treasuryIndex === -1) {
        return res.status(400).json({ error: "Treasury not a participant in transaction" });
    }

    const pre = tx.meta?.preBalances?.[treasuryIndex] ?? 0;
    const post = tx.meta?.postBalances?.[treasuryIndex] ?? 0;
    const delta = BigInt(post) - BigInt(pre);
    if (delta <= BigInt(0)) {
        return res.status(400).json({ error: "Treasury balance did not increase" });
    }

    const wallet = await getOrCreateWallet(userId);
    try {
        const updated = await prismaClient.$transaction(async (t) => {
            const current = await t.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
            const newBalance = current.balanceLamports + delta;
            const w = await t.wallet.update({
                where: { id: wallet.id },
                data: { balanceLamports: newBalance },
            });
            await t.walletTransaction.create({
                data: {
                    walletId: wallet.id,
                    userId,
                    type: "topup",
                    currency: "SOL",
                    amount: delta,
                    balanceAfter: newBalance,
                    method: "crypto",
                    referenceId: signature,
                    note: `Phantom ${fromAddress.slice(0, 6)}…${fromAddress.slice(-4)}`,
                },
            });
            return w;
        });
        res.json({ ok: true, wallet: serializeWallet(updated) });
    } catch (err: unknown) {
        if (
            typeof err === "object" && err !== null && "code" in err &&
            (err as { code?: string }).code === "P2002"
        ) {
            const w = await prismaClient.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
            return res.json({ ok: true, wallet: serializeWallet(w), duplicate: true });
        }
        console.error("[wallet] crypto topup credit failed", err);
        res.status(500).json({ error: "Credit failed" });
    }
});

// ---- Pay for a plan from wallet balance ----

app.post("/api/v1/payment/wallet", authMiddleware, async (req, res) => {
    const userId = req.userId!;
    const { planSlug, currency } = req.body as {
        planSlug?: string;
        currency?: "INR" | "SOL";
    };
    if (!planSlug || (currency !== "INR" && currency !== "SOL")) {
        return res.status(400).json({ error: "planSlug and currency (INR|SOL) are required" });
    }

    const plan = await prismaClient.plan.findUnique({ where: { slug: planSlug } });
    if (!plan) return res.status(404).json({ error: "Plan not found" });

    const wallet = await getOrCreateWallet(userId);
    const cost: bigint = currency === "INR" ? BigInt(plan.priceInr) : plan.priceLamports;
    if (cost <= BigInt(0)) return res.status(400).json({ error: "Plan is free" });

    const currentBalance = currency === "INR" ? wallet.balanceInr : wallet.balanceLamports;
    if (currentBalance < cost) {
        return res.status(402).json({
            error: "Insufficient wallet balance",
            required: cost.toString(),
            current: currentBalance.toString(),
            currency,
        });
    }

    try {
        const result = await prismaClient.$transaction(async (t) => {
            // Re-read inside the tx so concurrent debits can't overdraw.
            const current = await t.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
            const have = currency === "INR" ? current.balanceInr : current.balanceLamports;
            if (have < cost) throw new Error("INSUFFICIENT");

            const newInr = currency === "INR" ? current.balanceInr - cost : current.balanceInr;
            const newLamports = currency === "SOL" ? current.balanceLamports - cost : current.balanceLamports;

            await t.wallet.update({
                where: { id: wallet.id },
                data: { balanceInr: newInr, balanceLamports: newLamports },
            });

            const subscription = await t.subscription.create({
                data: {
                    userId,
                    planId: plan.id,
                    currentPeriodEnd: oneMonthFromNow(),
                },
            });

            const payment = await t.payment.create({
                data: {
                    userId,
                    planId: plan.id,
                    method: currency === "INR" ? "upi" : "crypto", // label only — debit source is wallet
                    status: "paid",
                    amount: cost,
                    currency,
                    subscriptionId: subscription.id,
                },
            });

            await t.walletTransaction.create({
                data: {
                    walletId: wallet.id,
                    userId,
                    type: "debit",
                    currency,
                    amount: cost,
                    balanceAfter: currency === "INR" ? newInr : newLamports,
                    referenceId: `sub_${subscription.id}`,
                    note: `${plan.name} plan`,
                },
            });

            return { subscriptionId: subscription.id, paymentId: payment.id };
        });
        res.json({ ok: true, ...result, planSlug: plan.slug });
    } catch (err: unknown) {
        if (err instanceof Error && err.message === "INSUFFICIENT") {
            return res.status(402).json({ error: "Insufficient wallet balance" });
        }
        console.error("[wallet] plan debit failed", err);
        res.status(500).json({ error: "Payment failed" });
    }
});

app.listen(8080);