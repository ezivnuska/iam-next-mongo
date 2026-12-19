import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/eats/customer/vendors');
}
