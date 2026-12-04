import { NextResponse } from "next/server";
import { getPasienIdentity } from "@/lib/pasien-identitas";
import { getSkriningSession } from "@/lib/skrining-pasien-rajal";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSkriningSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const noRm = String(new URL(request.url).searchParams.get("no_rm") || "").trim();
    if (!noRm || noRm.length > 80) {
      return NextResponse.json({ error: "No. RM tidak valid." }, { status: 400 });
    }

    const data = await getPasienIdentity(session.ruangan, noRm);
    if (!data) return NextResponse.json({ success: true, data: null });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Gagal memuat identitas pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat identitas pasien." }, { status: 500 });
  }
}
