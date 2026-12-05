"use client";

import { useRouter } from "next/navigation";
import SerahTerimaPasienModal from "@/components/SerahTerimaPasienModal";

export default function ArsipSerahTerimaPasienPage() {
  const router = useRouter();

  return <SerahTerimaPasienModal onClose={() => router.push("/")} />;
}
