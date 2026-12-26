export type UnitFamily = "weight" | "volume" | "count" | "custom";

export interface PricePoint {
  ts: number; // unix seconds
  price: number; // promo/group price in CNY
  linePrice?: number; // original/oldGroupPrice in CNY
  promoLabel?: string; // e.g. "万人团价", "百亿补贴"
  source: "visit" | "refresh" | "sample";
}

export interface TrackedSku {
  key: string; // `${goodsId}:${skuId}`
  groupId: string;
  goodsId: number;
  skuId: number;
  goodsName: string;
  brand: string;
  seller: string;
  isFlagship?: boolean;
  skuSpec: string;
  thumbUrl?: string;
  soldTip?: string;
  catId?: number;
  quantity: number; // normalized in group base unit (e.g. kg, L, pcs)
  unit: string; // e.g. "kg", "L", "pcs"
  promoLabel?: string;
  multiBuyLabel?: string;
  freeShipping?: boolean;
  isOfficial?: boolean;
  isBrand?: boolean;
  isMegaSave?: boolean;
  ship24h?: boolean;
  services?: string[];
  url: string;
  currentPrice: number;
  linePrice: number;
  lowestPrice: number;
  lowestAt: number;
  highestPrice: number;
  lastScrapedAt: number;
  history: PricePoint[];
}

export interface CompareGroup {
  id: string;
  name: string;
  category?: string;
  icon?: string;
  unitFamily: UnitFamily;
  unit: string; // display unit: "kg", "L", "100pcs", etc.
  catIds: number[];
  createdAt: number;
}

export interface ScrapedGoodsSku {
  skuId: number;
  spec: string;
  groupPrice: number;
  normalPrice: number;
  oldGroupPrice: number;
  thumbUrl?: string;
  multiBuyLabel?: string;
  hotSale?: boolean;
}

export interface ScrapedGoodsPayload {
  goodsId: number;
  goodsName: string;
  catId?: number;
  brand?: string;
  seller: string;
  isFlagship?: boolean;
  soldTip?: string;
  netContent?: string;
  promoLabel?: string;
  freeShipping?: boolean;
  isOfficial?: boolean;
  isBrand?: boolean;
  isMegaSave?: boolean;
  ship24h?: boolean;
  services?: string[];
  url: string;
  scrapedAt: number;
  skus: ScrapedGoodsSku[];
}
