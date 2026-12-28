-- Phase 3: master catalogue
-- Additive migration: category/subcategory taxonomy, publication status,
-- supplier references, images, attributes, collections, SEO fields.
-- NOTE: written by hand (no Prisma engine available in the build sandbox);
-- verify with `prisma migrate dev` / `prisma migrate diff` against the
-- schema on a machine with network access before applying in production.
-- Run order: this migration assumes the Phase 2 initial schema exists
-- (Product, ProductVariant already created by the first migrate run).

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('UNKNOWN', 'IN_STOCK', 'OUT_OF_STOCK', 'PREORDER');

-- CreateTable: main categories (supplied names preserved verbatim)
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable: subcategories
CREATE TABLE "Subcategory" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Subcategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable: product images (product-level or variant-level)
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "url" TEXT NOT NULL,
    "altText" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable: generic attributes (capacity, dimensions, compatibility, ...)
CREATE TABLE "ProductAttribute" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    CONSTRAINT "ProductAttribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable: supplier reference per product (1:1)
CREATE TABLE "SupplierReference" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL DEFAULT 'Qikink',
    "supplierProductCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupplierReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable: supplier variant reference (1:1), only when actually supplied
CREATE TABLE "SupplierVariantReference" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL DEFAULT 'Qikink',
    "supplierVariantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupplierVariantReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable: collections + join
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductCollection" (
    "productId" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    CONSTRAINT "ProductCollection_pkey" PRIMARY KEY ("productId", "collectionId")
);

-- AlterTable: Product gains taxonomy, supplier, SEO and publication fields.
-- Existing rows default to PUBLISHED/active so the Phase 2 sample catalogue
-- stays visible; master imports explicitly write DRAFT + isActive=false.
ALTER TABLE "Product" ADD COLUMN "categoryRefId" TEXT;
ALTER TABLE "Product" ADD COLUMN "subcategoryRefId" TEXT;
ALTER TABLE "Product" ADD COLUMN "supplierName" TEXT NOT NULL DEFAULT 'Qikink';
ALTER TABLE "Product" ADD COLUMN "qikinkProductCode" TEXT;
ALTER TABLE "Product" ADD COLUMN "sourceRow" INTEGER;
ALTER TABLE "Product" ADD COLUMN "tags" TEXT[] DEFAULT '{}';
ALTER TABLE "Product" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Product" ADD COLUMN "seoDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN "status" "ProductStatus" NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable: variant price becomes nullable (never invent a price),
-- inventory/availability are nullable/unknown until supplied.
ALTER TABLE "ProductVariant" ALTER COLUMN "pricePaise" DROP NOT NULL;
ALTER TABLE "ProductVariant" ADD COLUMN "inventoryQty" INTEGER;
ALTER TABLE "ProductVariant" ADD COLUMN "availability" "AvailabilityStatus" NOT NULL DEFAULT 'UNKNOWN';

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");
CREATE UNIQUE INDEX "Subcategory_categoryId_slug_key" ON "Subcategory"("categoryId", "slug");
CREATE INDEX "Subcategory_categoryId_idx" ON "Subcategory"("categoryId");
CREATE INDEX "Product_categoryRefId_idx" ON "Product"("categoryRefId");
CREATE INDEX "Product_subcategoryRefId_idx" ON "Product"("subcategoryRefId");
CREATE INDEX "Product_status_idx" ON "Product"("status");
CREATE UNIQUE INDEX "Product_qikinkProductCode_key" ON "Product"("qikinkProductCode");
CREATE UNIQUE INDEX "Product_sourceRow_key" ON "Product"("sourceRow");
CREATE INDEX "ProductImage_productId_idx" ON "ProductImage"("productId");
CREATE INDEX "ProductImage_variantId_idx" ON "ProductImage"("variantId");
CREATE INDEX "ProductAttribute_productId_idx" ON "ProductAttribute"("productId");
CREATE INDEX "ProductAttribute_variantId_idx" ON "ProductAttribute"("variantId");
CREATE UNIQUE INDEX "SupplierReference_productId_key" ON "SupplierReference"("productId");
CREATE UNIQUE INDEX "SupplierVariantReference_variantId_key" ON "SupplierVariantReference"("variantId");
CREATE UNIQUE INDEX "Collection_slug_key" ON "Collection"("slug");
CREATE INDEX "ProductCollection_collectionId_idx" ON "ProductCollection"("collectionId");

-- AddForeignKey
ALTER TABLE "Subcategory" ADD CONSTRAINT "Subcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryRefId_fkey" FOREIGN KEY ("categoryRefId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_subcategoryRefId_fkey" FOREIGN KEY ("subcategoryRefId") REFERENCES "Subcategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductAttribute" ADD CONSTRAINT "ProductAttribute_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupplierReference" ADD CONSTRAINT "SupplierReference_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupplierVariantReference" ADD CONSTRAINT "SupplierVariantReference_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductCollection" ADD CONSTRAINT "ProductCollection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductCollection" ADD CONSTRAINT "ProductCollection_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
