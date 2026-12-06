CREATE TABLE "AiDailyUsage" (
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "blocked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AiDailyUsage_pkey" PRIMARY KEY ("day")
);