import type { ProductDTO } from '$lib/server/repositories/products.repository';
import { calculateDocumentTotals, calculateLineTotal } from '$lib/utils/billing';
import { formatSpecSummary } from '$lib/utils/specs';

export interface CartItem {
  uid: string;
  product_id: number | null;
  description: string;
  spec_text: string;
  qty: number;
  unit_price: number; // paise
  discount: number; // paise
  availableStock: number | null;
}

class CartStore {
  items = $state<CartItem[]>([]);
  quotationId = $state<number | null>(null);
  gstEnabled = $state(true);
  gstRateBp = $state(1800);
  overallDiscount = $state(0);

  customerPhone = $state('');
  customerName = $state('');
  customerFirm = $state('');
  customerAddress = $state('');

  private uidCounter = 1;

  get itemCount(): number {
    return this.items.reduce((s, i) => s + i.qty, 0);
  }

  get totals() {
    return calculateDocumentTotals({
      items: this.items.map((i) => ({
        qty: i.qty,
        unitPrice: i.unit_price,
        discount: i.discount
      })),
      overallDiscountPaise: this.overallDiscount,
      gstEnabled: this.gstEnabled,
      gstRateBp: this.gstRateBp
    });
  }

  addProduct(p: ProductDTO) {
    const existing = this.items.find((i) => i.product_id === p.id);
    if (existing) {
      existing.qty += 1;
      existing.availableStock = p.stock_qty;
      return;
    }
    this.items = [
      ...this.items,
      {
        uid: `p-${p.id}-${this.uidCounter++}`,
        product_id: p.id,
        description: p.name,
        spec_text: formatSpecSummary(p.specs),
        qty: 1,
        unit_price: p.base_price,
        discount: 0,
        availableStock: p.stock_qty
      }
    ];
  }

  addCustomItem(item: {
    description: string;
    spec_text: string;
    qty: number;
    unit_price: number;
  }) {
    this.items = [
      ...this.items,
      {
        uid: `c-${this.uidCounter++}`,
        product_id: null,
        description: item.description,
        spec_text: item.spec_text,
        qty: Math.max(1, item.qty),
        unit_price: Math.max(0, item.unit_price),
        discount: 0,
        availableStock: null
      }
    ];
  }

  removeItem(uid: string) {
    this.items = this.items.filter((i) => i.uid !== uid);
  }

  lineTotal(item: CartItem): number {
    return calculateLineTotal(item.qty, item.unit_price, item.discount);
  }

  clear() {
    this.items = [];
    this.quotationId = null;
    this.overallDiscount = 0;
    this.customerPhone = '';
    this.customerName = '';
    this.customerFirm = '';
    this.customerAddress = '';
  }

  loadFromQuotation(params: {
    quotationId: number;
    gstEnabled: boolean;
    gstRateBp: number;
    overallDiscount: number;
    customer: {
      phone: string;
      name: string;
      firm_name?: string | null;
      address?: string | null;
    };
    items: {
      product_id: number | null;
      description: string;
      spec_text: string;
      qty: number;
      unit_price: number;
      discount: number;
      availableStock: number | null;
    }[];
  }) {
    this.quotationId = params.quotationId;
    this.gstEnabled = params.gstEnabled;
    this.gstRateBp = params.gstRateBp;
    this.overallDiscount = params.overallDiscount;
    this.customerPhone = params.customer.phone;
    this.customerName = params.customer.name;
    this.customerFirm = params.customer.firm_name ?? '';
    this.customerAddress = params.customer.address ?? '';
    this.items = params.items.map((i) => ({
      uid: `q-${this.uidCounter++}`,
      product_id: i.product_id,
      description: i.description,
      spec_text: i.spec_text,
      qty: i.qty,
      unit_price: i.unit_price,
      discount: i.discount,
      availableStock: i.availableStock
    }));
  }
}

export const cart = new CartStore();
