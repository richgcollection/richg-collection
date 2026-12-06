-- Editing and deleting stock entries in the admin, kept in step with the Google Sheet.
ALTER TABLE "StockMovement" ADD COLUMN "sheetDirtyAt" TIMESTAMP(3);

CREATE TABLE "SheetRowDeletion" (
    "id" TEXT NOT NULL,
    "sheet" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SheetRowDeletion_pkey" PRIMARY KEY ("id")
);
