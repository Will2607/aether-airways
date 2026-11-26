import {
  HeroSection,
  FlightSearchSection,
  PopularDestinationsSection,
  FeaturedOffersSection,
  WhyChooseSection,
  LoyaltySection,
  TestimonialsSection,
  FaqSection,
  NewsletterSection,
} from "@/features/marketing";

export default function HomePage() {
  return (
    <main id="main-content">
      <HeroSection />
      <FlightSearchSection />
      <PopularDestinationsSection />
      <FeaturedOffersSection />
      <WhyChooseSection />
      <LoyaltySection />
      <TestimonialsSection />
      <FaqSection />
      <NewsletterSection />
    </main>
  );
}
