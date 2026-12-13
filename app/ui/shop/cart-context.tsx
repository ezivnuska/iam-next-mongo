'use client';

import { createContext, useContext, useReducer, useMemo } from 'react';
import type { ApiProduct } from '@iam/shared-types';

export interface CartItem {
  product: ApiProduct;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  vendor: { id: string; username: string } | null;
}

type CartAction =
  | { type: 'ADD'; product: ApiProduct; quantity: number }
  | { type: 'REMOVE_ONE'; productId: string }
  | { type: 'REMOVE_ALL'; productId: string }
  | { type: 'CLEAR' };

function reducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD': {
      const idx = state.items.findIndex(i => i.product.id === action.product.id);
      const items = idx > -1
        ? state.items.map((i, n) => n === idx ? { ...i, quantity: i.quantity + action.quantity } : i)
        : [...state.items, { product: action.product, quantity: action.quantity }];
      return { items, vendor: action.product.vendor };
    }
    case 'REMOVE_ONE': {
      const items = state.items
        .map(i => i.product.id === action.productId ? { ...i, quantity: i.quantity - 1 } : i)
        .filter(i => i.quantity > 0);
      return { ...state, items, vendor: items.length ? state.vendor : null };
    }
    case 'REMOVE_ALL': {
      const items = state.items.filter(i => i.product.id !== action.productId);
      return { ...state, items, vendor: items.length ? state.vendor : null };
    }
    case 'CLEAR':
      return { items: [], vendor: null };
  }
}

interface CartContextValue extends CartState {
  addToCart: (product: ApiProduct, quantity?: number) => void;
  removeOne: (productId: string) => void;
  removeAll: (productId: string) => void;
  clearCart: () => void;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { items: [], vendor: null });

  const total = useMemo(
    () => state.items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0),
    [state.items]
  );

  const itemCount = useMemo(
    () => state.items.reduce((sum, { quantity }) => sum + quantity, 0),
    [state.items]
  );

  const value: CartContextValue = {
    ...state,
    total,
    itemCount,
    addToCart: (product, quantity = 1) => dispatch({ type: 'ADD', product, quantity }),
    removeOne: (productId) => dispatch({ type: 'REMOVE_ONE', productId }),
    removeAll: (productId) => dispatch({ type: 'REMOVE_ALL', productId }),
    clearCart: () => dispatch({ type: 'CLEAR' }),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
