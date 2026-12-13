import { CartProvider } from '@/app/ui/shop/cart-context';
import CartBar from '@/app/ui/shop/cart-bar';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <CartBar />
    </CartProvider>
  );
}
