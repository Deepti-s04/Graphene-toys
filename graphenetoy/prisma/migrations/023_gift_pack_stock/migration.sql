-- Gift packing (ADR-051): order columns, admin-managed options with stock, per-order stock holds.
ALTER TABLE "Order" ADD COLUMN "giftPackPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "giftPackSnapshot" JSONB;
ALTER TABLE "Order" ADD CONSTRAINT "Order_giftPackPaise_check" CHECK ("giftPackPaise" >= 0);

CREATE TABLE "GiftOption" (
    "id" TEXT NOT NULL,
    "groupKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "emoji" TEXT NOT NULL DEFAULT '🎁',
    "pricePaise" INTEGER NOT NULL DEFAULT 0,
    "trackStock" BOOLEAN NOT NULL DEFAULT false,
    "onHand" INTEGER NOT NULL DEFAULT 0,
    "reserved" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GiftOption_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GiftOption_price_check" CHECK ("pricePaise" >= 0),
    CONSTRAINT "GiftOption_stock_check" CHECK ("reserved" >= 0 AND "onHand" >= 0 AND "reserved" <= "onHand")
);
CREATE INDEX "GiftOption_groupKey_sortOrder_idx" ON "GiftOption"("groupKey", "sortOrder");

CREATE TABLE "OrderGiftItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "giftOptionId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "tracked" BOOLEAN NOT NULL DEFAULT false,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "committedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderGiftItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OrderGiftItem_quantity_check" CHECK ("quantity" > 0)
);
CREATE UNIQUE INDEX "OrderGiftItem_orderId_giftOptionId_key" ON "OrderGiftItem"("orderId", "giftOptionId");
CREATE INDEX "OrderGiftItem_status_expiresAt_idx" ON "OrderGiftItem"("status", "expiresAt");
ALTER TABLE "OrderGiftItem" ADD CONSTRAINT "OrderGiftItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderGiftItem" ADD CONSTRAINT "OrderGiftItem_giftOptionId_fkey" FOREIGN KEY ("giftOptionId") REFERENCES "GiftOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Starting list (from ADR-038). Stock is not counted until the admin turns it on per option.
INSERT INTO "GiftOption" ("id","groupKey","label","detail","emoji","pricePaise","sortOrder","updatedAt") VALUES
  ('box-kraft','box','Classic kraft box','Brown kraft box, satin ribbon and bow','📦',9900,1,CURRENT_TIMESTAMP),
  ('box-festive','box','Festive red & gold box','Glossy red box, gold ribbon, gift tag','🎁',14900,2,CURRENT_TIMESTAMP),
  ('box-keepsake','box','Keepsake toy chest','Sturdy reusable box with a lid, for toys later','🧰',24900,3,CURRENT_TIMESTAMP),
  ('bag-paper','bag','Printed paper bag','Strong handles, festive print','🛍️',4900,4,CURRENT_TIMESTAMP),
  ('bag-jute','bag','Reusable jute bag','Eco-friendly, carries the box easily','👜',9900,5,CURRENT_TIMESTAMP),
  ('bag-fabric','bag','Premium fabric tote','Soft cotton tote the child can keep','🎒',14900,6,CURRENT_TIMESTAMP),
  ('shred-rainbow','shred','Rainbow crinkle','Bright mixed colours','🌈',0,7,CURRENT_TIMESTAMP),
  ('shred-redgold','shred','Red & gold','Festive and sparkly','✨',0,8,CURRENT_TIMESTAMP),
  ('shred-pastel','shred','Pastel','Soft pinks, blues and mint','🍬',0,9,CURRENT_TIMESTAMP),
  ('shred-kraft','shred','Eco kraft','Recycled brown paper','🍂',0,10,CURRENT_TIMESTAMP),
  ('choc-mini','chocolates','Mini chocolates','5 milk chocolate bites','🍫',9900,11,CURRENT_TIMESTAMP),
  ('choc-assorted','chocolates','Assorted box','12 milk, dark and fruit-nut pieces','🎂',24900,12,CURRENT_TIMESTAMP),
  ('choc-sugarfree','chocolates','Sugar-free pack','6 sugar-free pieces','🥜',14900,13,CURRENT_TIMESTAMP),
  ('stk-sheet','stickers','Sticker sheet','One sheet of 30 fun stickers','⭐',2900,14,CURRENT_TIMESTAMP),
  ('stk-book','stickers','Sticker book','100+ stickers with a scene to fill','📒',7900,15,CURRENT_TIMESTAMP),
  ('stk-puffy','stickers','Puffy 3D stickers','Squishy stickers kids love','💫',4900,16,CURRENT_TIMESTAMP),
  ('x-card','extras','Greeting card','Your message, handwritten by our team','💌',0,17,CURRENT_TIMESTAMP),
  ('x-nametag','extras','Name tag','The child''s name on a gift tag','🏷️',2900,18,CURRENT_TIMESTAMP),
  ('x-balloons','extras','Balloons','5 colourful balloons (flat)','🎈',4900,19,CURRENT_TIMESTAMP),
  ('x-confetti','extras','Confetti pouch','Paper confetti for the big reveal','🎊',2900,20,CURRENT_TIMESTAMP),
  ('x-bubbles','extras','Bubble wand','Mini bubble wand','🫧',3900,21,CURRENT_TIMESTAMP),
  ('x-crayons','extras','Mini crayon set','8 crayons and a colouring sheet','🖍️',5900,22,CURRENT_TIMESTAMP),
  ('x-tattoos','extras','Temporary tattoos','Skin-safe, washable','🦄',3900,23,CURRENT_TIMESTAMP);
