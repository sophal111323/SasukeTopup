import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {
      siteName: "PrengChaTopup",
      logoUrl: "/prengchatopup-logo.png",
      logoText: "PrengChaTopup",
      logoTagline: "Top Up · Instant · 24/7",
      supportTelegram: "@prengchatopup",
      supportTikTok: "@prengchatopup",
      supportEmail: "support@prengchatopup.com",
    },
    create: {
      id: 1,
      siteName: "PrengChaTopup",
      logoUrl: "/prengchatopup-logo.png",
      logoText: "PrengChaTopup",
      logoTagline: "Top Up · Instant · 24/7",
      exchangeRate: 4100,
      supportTelegram: "@prengchatopup",
      supportTikTok: "@prengchatopup",
      supportEmail: "support@prengchatopup.com",
    },
  });
  console.log("✅ Database siteName, logoUrl, email, and social handles updated to PrengChaTopup!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
