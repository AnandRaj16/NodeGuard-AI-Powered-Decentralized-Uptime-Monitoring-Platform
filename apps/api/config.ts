// Razorpay test/live keys. Required for UPI + Card payments.
// Get test keys at https://dashboard.razorpay.com/ → Settings → API Keys.
export const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID ?? "";
export const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET ?? "";

// Solana RPC used to verify crypto payments. Devnet by default.
export const SOLANA_RPC_URL =
    process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

// Base58 public key of the wallet that receives crypto payments.
// Override with TREASURY_PUBLIC_KEY in apps/api/.env for a real wallet.
export const TREASURY_PUBLIC_KEY =
    process.env.TREASURY_PUBLIC_KEY ?? "11111111111111111111111111111111";

export const JWT_PUBLIC_KEY = process.env.JWT_PUBLIC_KEY || `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtoApJ+l+p+H8jl0G3Jhc
+/idWyZQJGj/M/mJ+ecUJMgHKlfJR7UjG2qMXDXFnqRNby6euTtV+iKZQXkaFv5v
9peg+Ryk7fEC0gHkIxjGdiofTTWDAWdm/6Vpefr4NUKTyJI9aWey0Q9LvD7/TONO
wFkLaZl3prJgSpqAUo+bpvuouuJChBwQqli2bwMmrOr+iWlJQh6seG/3Csz8pcys
t6MEYHc8T/33yR5QxyEpHu5qSi0a0AIK9WtmFlYkZ5edqI06dC/mezduyHTNx1Wh
8jFHgvjNBWUcIZdEq2QPVYEhzk2c3BuZNusADxnOmMPJH80ipR+90TgeNq4MyVt4
cwIDAQAB
-----END PUBLIC KEY-----
`;