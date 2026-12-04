"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import SerahTerimaPasienModal from "@/components/SerahTerimaPasienModal";
import SkriningPasienRajalModal from "@/components/SkriningPasienRajalModal";
import { createSerahTerimaPrefill } from "@/lib/skrining-handover";

export default function SkriningPasienRajalPage() {
  const router = useRouter();
  const [handover, setHandover] = useState(null);

  return handover ? (
    <SerahTerimaPasienModal
      publicMode
      initialData={handover.data}
      initialArchiveRoom={handover.room}
      attachedScreening={handover.screening}
      onClose={() => router.push("/view-jadwal")}
    />
  ) : (
    <SkriningPasienRajalModal
      publicMode
      onClose={() => router.push("/view-jadwal")}
      onOpenSerahTerima={(screening, room) => setHandover({
        data: createSerahTerimaPrefill(screening),
        room,
        screening,
      })}
    />
  );
}
