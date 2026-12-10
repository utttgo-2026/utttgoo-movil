import { useLocalSearchParams } from 'expo-router';
import { AppHeader, AppText, Screen } from '@/components/ui';
import { SellerReputation } from '@/components/reviews/SellerReputation';
import { reviewsAvailable } from '@/config/reviews';
import { validReviewId } from '@/services/api/reviewService';

export default function PublicSellerReputation() {
  const { sellerId } = useLocalSearchParams<{ sellerId?: string }>();
  return reviewsAvailable() && validReviewId(sellerId) ? <SellerReputation sellerId={sellerId} /> :
    <Screen header={<AppHeader title="Establecimiento" backFallback="/buyer" />}><AppText>Las reseñas no están disponibles.</AppText></Screen>;
}
