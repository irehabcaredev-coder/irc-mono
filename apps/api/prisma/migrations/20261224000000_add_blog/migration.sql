-- CreateEnum
CREATE TYPE "BlogPostStatus" AS ENUM ('DRAFT', 'NEEDS_VERIFICATION', 'IN_REVIEW', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "BlogClaimStatus" AS ENUM ('PENDING', 'VERIFIED', 'REMOVED');

-- CreateEnum
CREATE TYPE "BlogRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "BlogRunTrigger" AS ENUM ('SCHEDULE', 'MANUAL');

-- CreateEnum
CREATE TYPE "BlogTopicStatus" AS ENUM ('QUEUED', 'USED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "BlogMode" AS ENUM ('REVIEW_FIRST', 'AUTO');

-- CreateTable
CREATE TABLE "BlogPost" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "excerpt" TEXT NOT NULL DEFAULT '',
    "answer" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "faq" JSONB NOT NULL DEFAULT '[]',
    "keywords" TEXT[],
    "category" TEXT,
    "sources" JSONB NOT NULL DEFAULT '[]',
    "status" "BlogPostStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledFor" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "heroImageKey" TEXT,
    "heroImageAlt" TEXT,
    "authorName" TEXT NOT NULL DEFAULT 'Bhanu Shukla',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "readingMinutes" INTEGER NOT NULL DEFAULT 1,
    "runId" TEXT,
    "topicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogRevision" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "editedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogClaim" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "currency" TEXT,
    "status" "BlogClaimStatus" NOT NULL DEFAULT 'PENDING',
    "sourceUrl" TEXT,
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogRun" (
    "id" TEXT NOT NULL,
    "trigger" "BlogRunTrigger" NOT NULL,
    "status" "BlogRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "topicsFound" INTEGER NOT NULL DEFAULT 0,
    "postsCreated" INTEGER NOT NULL DEFAULT 0,
    "log" JSONB NOT NULL DEFAULT '[]',
    "error" TEXT,
    "startedBy" TEXT,

    CONSTRAINT "BlogRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogTopic" (
    "id" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "pillar" TEXT,
    "intent" TEXT,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL,
    "notes" JSONB NOT NULL DEFAULT '{}',
    "status" "BlogTopicStatus" NOT NULL DEFAULT 'QUEUED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "mode" "BlogMode" NOT NULL DEFAULT 'REVIEW_FIRST',
    "postsPerRun" INTEGER NOT NULL DEFAULT 2,
    "pillars" TEXT[],
    "competitors" JSONB NOT NULL DEFAULT '[]',
    "author" JSONB NOT NULL DEFAULT '{}',
    "firstPublishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BlogPost_slug_key" ON "BlogPost"("slug");

-- CreateIndex
CREATE INDEX "BlogPost_status_publishedAt_idx" ON "BlogPost"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "BlogPost_runId_idx" ON "BlogPost"("runId");

-- CreateIndex
CREATE INDEX "BlogRevision_postId_createdAt_idx" ON "BlogRevision"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "BlogClaim_postId_status_idx" ON "BlogClaim"("postId", "status");

-- CreateIndex
CREATE INDEX "BlogRun_startedAt_idx" ON "BlogRun"("startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTopic_keyword_key" ON "BlogTopic"("keyword");

-- CreateIndex
CREATE INDEX "BlogTopic_status_score_idx" ON "BlogTopic"("status", "score");

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_runId_fkey" FOREIGN KEY ("runId") REFERENCES "BlogRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "BlogTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogRevision" ADD CONSTRAINT "BlogRevision_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogClaim" ADD CONSTRAINT "BlogClaim_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

