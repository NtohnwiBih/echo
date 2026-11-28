-- AlterTable
ALTER TABLE "ModelCall" ADD COLUMN     "characterVersion" INTEGER,
ADD COLUMN     "promptHash" TEXT,
ADD COLUMN     "stoppedEarly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "temperature" DOUBLE PRECISION;
