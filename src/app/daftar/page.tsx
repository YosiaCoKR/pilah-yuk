import { FormDaftar } from "@/components/akun/form-daftar";
import { Kop } from "@/components/kop";
import { RangkaAkun } from "@/components/akun/rangka-akun";

export const metadata = { title: "Daftar akun — Pilah Yuk" };

export default function DaftarPage() {
  return (
    <RangkaAkun>
      <Kop
        judul="Daftar akun"
        keterangan="Tiga isian, selesai dalam semenit"
        kembali="/"
      />
      <main>
        <FormDaftar />
      </main>
    </RangkaAkun>
  );
}
