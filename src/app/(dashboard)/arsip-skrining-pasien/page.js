"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import SerahTerimaPasienModal from "@/components/SerahTerimaPasienModal";
import SkriningPasienRajalModal from "@/components/SkriningPasienRajalModal";
import { createSerahTerimaPrefill } from "@/lib/skrining-handover";

export default function ArsipSkriningPasienPage() {
  const router = useRouter();
  const [handover, setHandover] = useState(null);

  return handover ? (
    <SerahTerimaPasienModal
      initialData={handover.data}
      initialArchiveRoom={handover.room}
      attachedScreening={handover.screening}
      onClose={() => setHandover(null)}
    />
  ) : (
    <SkriningPasienRajalModal
      onClose={() => router.push("/")}
      onOpenSerahTerima={(screening, room) => setHandover({
        data: createSerahTerimaPrefill(screening),
        room,
        screening,
      })}
    />
  );
}
