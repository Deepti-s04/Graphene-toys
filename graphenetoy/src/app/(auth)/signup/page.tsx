import type { Metadata } from "next";
import { AuthPanel } from "@/components/auth/auth-panel";

export const metadata: Metadata = { title: "Create account · Graphene Toys" };

export default function SignupPage() {
  return <AuthPanel mode="signup" />;
}
