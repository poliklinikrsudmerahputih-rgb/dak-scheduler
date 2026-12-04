import { NextResponse } from "next/server";
import { getPasienIdentity, getRegisteredRuangan } from "@/lib/pasien-identitas";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const requestedRoom = String(searchParams.get("ruangan") || "").trim();
    const noRm = String(searchParams.get("no_rm") || "").trim();
    if (!requestedRoom || !noRm || noRm.length > 80) {
      return NextResponse.json({ error: "Ruangan dan No. RM wajib diisi dengan benar." }, { status: 400 });
    }

    const ruangan = await getRegisteredRuangan(requestedRoom);
    if (!ruangan) return NextResponse.json({ error: "Ruangan tidak terdaftar." }, { status: 400 });

    const data = await getPasienIdentity(ruangan, noRm);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Gagal mencari identitas pasien dari form publik:", error);
    return NextResponse.json({ success: false, error: "Gagal mencari identitas pasien." }, { status: 500 });
  }
}
