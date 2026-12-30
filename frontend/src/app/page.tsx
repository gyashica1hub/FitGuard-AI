import { LandingHero } from "@/components/landing-hero";
import { LandingSections } from "@/components/landing-sections";
import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";

export default function HomePage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <LandingHero />
        <LandingSections />
      </main>
      <PublicFooter />
    </div>
  );
}
