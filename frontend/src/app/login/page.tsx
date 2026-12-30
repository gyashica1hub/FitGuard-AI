import { AuthForm } from "@/components/auth-form";
import { PublicNavbar } from "@/components/public-navbar";

export default function LoginPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-16">
        <AuthForm mode="login" />
      </main>
    </div>
  );
}
