
import { prismaClient } from "../src";

const USER_ID = "4";

async function seed() {
    // Use upsert so re-running `prisma db seed` doesn't crash on the fixed User id.
    await prismaClient.user.upsert({
        where: { id: USER_ID },
        update: {},
        create: {
            id: USER_ID,
            email: "test@test.com",
        }
    })

    const website = await prismaClient.website.create({
        data: {
            url: "https://test.com",
            userId: USER_ID
        }
    })

    const validator = await prismaClient.validator.create({
        data: {
            publicKey: "0x12341223123",
            location: "Delhi",
            ip: "127.0.0.1",
        }
    })

    await prismaClient.websiteTick.create({
        data: {
            websiteId: website.id,
            status: "Good",
            createdAt: new Date(),
            latency: 100,
            validatorId: validator.id
        }
    })

    await prismaClient.websiteTick.create({
        data: {
            websiteId: website.id,
            status: "Good",
            createdAt: new Date(Date.now() - 1000 * 60 *10),
            latency: 100,
            validatorId: validator.id
        }
    })

    await prismaClient.websiteTick.create({
        data: {
            websiteId: website.id,
            status: "Bad",
            createdAt: new Date(Date.now() - 1000 * 60 * 20),
            latency: 100,
            validatorId: validator.id
        }
    })

    // Billing plans. Prices are in smallest units (paise / lamports).
    // `update` is populated too so editing this file and re-running the seed
    // refreshes prices, features, and limits in place.
    const planSeeds = [
        {
            slug: "free",
            name: "Free",
            priceInr: 0,
            priceLamports: BigInt(0),
            maxMonitors: 3,
            features: ["3 monitors", "60s checks", "Email alerts"],
        },
        {
            slug: "starter",
            name: "Starter",
            // ₹199/mo, ~0.02 SOL on devnet.
            priceInr: 19900,
            priceLamports: BigInt(20_000_000),
            maxMonitors: 10,
            features: [
                "10 monitors",
                "1-minute checks",
                "Email notifications",
                "5 team members",
                "24h data retention",
            ],
        },
        {
            slug: "pro",
            name: "Professional",
            // ₹499/mo, ~0.05 SOL on devnet.
            priceInr: 49900,
            priceLamports: BigInt(50_000_000),
            maxMonitors: 50,
            features: [
                "50 monitors",
                "30-second checks",
                "All notification channels",
                "Unlimited team members",
                "30-day data retention",
                "API access",
            ],
        },
        {
            slug: "business",
            name: "Enterprise",
            // ₹1,499/mo, ~0.15 SOL on devnet.
            priceInr: 149900,
            priceLamports: BigInt(150_000_000),
            maxMonitors: 1000,
            features: [
                "Unlimited monitors",
                "15-second checks",
                "Priority support",
                "Custom solutions",
                "90-day data retention",
                "SLA guarantee",
            ],
        },
    ];

    for (const p of planSeeds) {
        await prismaClient.plan.upsert({
            where: { slug: p.slug },
            update: {
                name: p.name,
                priceInr: p.priceInr,
                priceLamports: p.priceLamports,
                maxMonitors: p.maxMonitors,
                features: p.features,
            },
            create: p,
        });
    }
}

seed();