import { AppHeader, AppText, Screen } from '@/components/ui';
import { SellerReputation } from '@/components/reviews/SellerReputation';
import { reviewsAvailable } from '@/config/reviews';
import { useAuth } from '@/context/AuthContext';

export default function MyReviews() {
  const auth = useAuth();
  return reviewsAvailable() && auth.isAuthenticated && auth.role === 'seller' && auth.user ? <SellerReputation /> :
    <Screen header={<AppHeader title="Mis reseñas" backFallback="/seller" />}><AppText>Las reseñas requieren una sesión de vendedor activa.</AppText></Screen>;
}
