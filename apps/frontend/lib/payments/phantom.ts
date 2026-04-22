import {
    Connection,
    PublicKey,
    SystemProgram,
    Transaction,
} from "@solana/web3.js";

// Phantom injects `window.solana`. We only read the minimal surface we need.
type PhantomProvider = {
    isPhantom?: boolean;
    publicKey?: { toString: () => string };
    connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString: () => string } }>;
    signAndSendTransaction: (tx: Transaction) => Promise<{ signature: string }>;
    // Phantom returns the signature as a Uint8Array.
    signMessage: (message: Uint8Array, encoding?: "utf8") => Promise<{ signature: Uint8Array }>;
};

declare global {
    interface Window {
        solana?: PhantomProvider;
    }
}

export function getPhantom(): PhantomProvider | null {
    if (typeof window === "undefined") return null;
    const p = window.solana;
    return p && p.isPhantom ? p : null;
}

export async function connectPhantom(): Promise<string> {
    const phantom = getPhantom();
    if (!phantom) {
        throw new Error("Phantom not detected. Install it from https://phantom.app then refresh.");
    }
    const res = await phantom.connect();
    return res.publicKey.toString();
}

export async function payWithPhantom(args: {
    rpcUrl: string;
    treasuryAddress: string;
    lamports: bigint;
}): Promise<{ signature: string; fromAddress: string }> {
    const phantom = getPhantom();
    if (!phantom) throw new Error("Phantom not detected");
    if (!phantom.publicKey) {
        await phantom.connect();
    }
    if (!phantom.publicKey) throw new Error("Phantom connection failed");

    const from = new PublicKey(phantom.publicKey.toString());
    const to = new PublicKey(args.treasuryAddress);

    const connection = new Connection(args.rpcUrl, "confirmed");
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");

    const tx = new Transaction({
        feePayer: from,
        blockhash,
        lastValidBlockHeight,
    });
    tx.add(
        SystemProgram.transfer({
            fromPubkey: from,
            toPubkey: to,
            // SystemProgram.transfer expects a number/bigint — pass bigint directly.
            lamports: args.lamports,
        }),
    );

    const { signature } = await phantom.signAndSendTransaction(tx);
    // Confirm so the backend can fetch it immediately after.
    await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed",
    );

    return { signature, fromAddress: from.toString() };
}

// Base58 encoder kept inline so we don't pull bs58 into the client bundle.
// Handles Uint8Array → base58 string. Good for Solana signatures/public keys.
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58Encode(bytes: Uint8Array): string {
    if (bytes.length === 0) return "";
    // Count leading zero bytes — they become leading '1's.
    let zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;

    const digits: number[] = [];
    for (let i = zeros; i < bytes.length; i++) {
        let carry = bytes[i]!;
        for (let j = 0; j < digits.length; j++) {
            const x = (digits[j]! << 8) + carry;
            digits[j] = x % 58;
            carry = (x / 58) | 0;
        }
        while (carry > 0) {
            digits.push(carry % 58);
            carry = (carry / 58) | 0;
        }
    }
    let out = "";
    for (let i = 0; i < zeros; i++) out += "1";
    for (let i = digits.length - 1; i >= 0; i--) out += BASE58_ALPHABET[digits[i]!];
    return out;
}

// Sign-in-with-Solana style message binding: the user signs a message that
// embeds their authenticated app userId + a timestamp. Server re-derives
// the expected message from the JWT and verifies the signature.
export async function signPhantomLinkMessage(userId: string): Promise<{
    publicKey: string;
    signature: string; // base58
    message: string;
}> {
    const phantom = getPhantom();
    if (!phantom) throw new Error("Phantom not detected. Install it from https://phantom.app.");
    if (!phantom.publicKey) await phantom.connect();
    if (!phantom.publicKey) throw new Error("Phantom connection failed");

    const publicKey = phantom.publicKey.toString();
    const message = `UptimeGuard: link ${userId} at ${new Date().toISOString()}`;
    const encoded = new TextEncoder().encode(message);
    const { signature } = await phantom.signMessage(encoded, "utf8");

    return { publicKey, signature: base58Encode(signature), message };
}
