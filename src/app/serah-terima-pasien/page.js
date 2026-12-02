"use client";

import { useRouter } from "next/navigation";
import SerahTerimaPasienModal from "@/components/SerahTerimaPasienModal";

export default function SerahTerimaPasienPage() {
  const router = useRouter();

  return (
    <SerahTerimaPasienModal
      publicMode
      onClose={() => router.push("/view-jadwal")}
    />
  );
}
