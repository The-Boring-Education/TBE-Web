import { isCatalogProductType } from "@tbe/constants";

import type { ProductType } from "./database";

/** Product rules live in PRODUCT_CATALOG (@tbe/constants); this guards API input. */
const isValidProductType = (productType: string): productType is ProductType =>
  isCatalogProductType(productType);

export { isValidProductType };
