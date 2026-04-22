// Minimal Razorpay Checkout helper. Loads the hosted checkout.js script on demand
// and opens the modal. The only secret here is the `order_id` that must come
// from our own backend — the key id is public and returned with the order.

type RazorpaySuccess = {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
};

// Subset of the `payment.failed` event payload we surface to callers.
export type RazorpayFailure = {
    code?: string;
    description?: string;
    reason?: string;
    source?: string;
    step?: string;
};

type OpenOptions = {
    keyId: string;
    orderId: string;
    amount: number; // in paise
    currency: string;
    name: string;
    description: string;
    method: "upi" | "card";
    prefillEmail?: string;
    onSuccess: (r: RazorpaySuccess) => void;
    onDismiss?: () => void;
    onFailure?: (f: RazorpayFailure) => void;
};

type RazorpayCtor = new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, cb: (payload: { error?: RazorpayFailure }) => void) => void;
};

declare global {
    interface Window {
        Razorpay?: RazorpayCtor;
    }
}

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
    if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
    if (window.Razorpay) return Promise.resolve();
    if (scriptPromise) return scriptPromise;

    scriptPromise = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
        if (existing) {
            existing.addEventListener("load", () => resolve());
            existing.addEventListener("error", () => reject(new Error("Razorpay script failed to load")));
            return;
        }
        const s = document.createElement("script");
        s.src = SCRIPT_SRC;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("Razorpay script failed to load"));
        document.body.appendChild(s);
    });
    return scriptPromise;
}

export async function openRazorpayCheckout(opts: OpenOptions): Promise<void> {
    await loadScript();
    if (!window.Razorpay) throw new Error("Razorpay not available");

    const rzp = new window.Razorpay({
        key: opts.keyId,
        order_id: opts.orderId,
        amount: opts.amount,
        currency: opts.currency,
        name: opts.name,
        description: opts.description,
        // Restrict the visible methods to what the user picked in our UI.
        // Razorpay will still fall back if the chosen one fails.
        method: opts.method === "upi" ? { upi: true } : { card: true },
        prefill: opts.prefillEmail ? { email: opts.prefillEmail } : undefined,
        theme: { color: "#7C3AED" },
        handler: (response: RazorpaySuccess) => opts.onSuccess(response),
        modal: {
            ondismiss: () => opts.onDismiss?.(),
        },
    });

    // Surface hard failures (declined card, failed OTP, bank downtime, etc.)
    // separately from the dismiss event so callers can show a useful error.
    rzp.on("payment.failed", (payload) => {
        opts.onFailure?.(payload.error ?? { description: "Payment failed" });
    });

    rzp.open();
}
